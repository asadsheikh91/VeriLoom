import type { UserRole } from '@prisma/client';
import { ApiError } from '../../errors/ApiError';
import { submissionsRepository } from '../submissions/submissions.repository';
import { tasksRepository } from '../tasks/tasks.repository';
import { aiService } from '../ai/ai.service';
import { evaluationsRepository } from './evaluations.repository';
import type { EvaluationDto, EvaluationQuestionDto } from './evaluations.types';
import type {
  GenerateQuestionsBody,
  ScoreAnswersBody,
  StartEvaluationBody,
  SubmitAnswersBody
} from './evaluations.validation';

type EvaluationLike = {
  id: string;
  submissionId: string;
  evaluatorId: string | null;
  status: EvaluationDto['status'];
  windowStart?: Date | null;
  windowEnd?: Date | null;
  finalizedAt?: Date | null;
  submissionScore?: number | null;
  answersScore?: number | null;
  finalScore?: number | null;
  feedbackSummary?: string | null;
  createdAt: Date;
  updatedAt: Date;
};

type QuestionLike = {
  id: string;
  evaluationId: string;
  order: number;
  prompt: string;
  createdAt: Date;
  updatedAt: Date;
};

const toEvaluationDto = (row: EvaluationLike): EvaluationDto => ({
  id: row.id,
  submissionId: row.submissionId,
  evaluatorId: row.evaluatorId ?? null,
  status: row.status,
  windowStart: row.windowStart ?? null,
  windowEnd: row.windowEnd ?? null,
  finalizedAt: row.finalizedAt ?? null,
  submissionScore: row.submissionScore ?? null,
  answersScore: row.answersScore ?? null,
  finalScore: row.finalScore ?? null,
  feedbackSummary: row.feedbackSummary ?? null,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt
});

const toQuestionDto = (q: QuestionLike): EvaluationQuestionDto => ({
  id: q.id,
  evaluationId: q.evaluationId,
  order: q.order,
  prompt: q.prompt,
  createdAt: q.createdAt,
  updatedAt: q.updatedAt
});

const nowInWindow = (windowStart: Date | null, windowEnd: Date | null) => {
  if (!windowStart || !windowEnd) return false;
  const now = Date.now();
  return now >= windowStart.getTime() && now <= windowEnd.getTime();
};

export const evaluationsService = {
  startEvaluation: async (
    evaluatorUserId: string,
    role: UserRole,
    input: StartEvaluationBody
  ): Promise<{ evaluation: EvaluationDto; questions: EvaluationQuestionDto[] }> => {
    if (role !== 'ADMIN') {
      throw new ApiError('Forbidden', 403, { code: 'FORBIDDEN' });
    }

    const submission = await submissionsRepository.findById(input.submissionId);
    if (!submission) throw new ApiError('Submission not found', 404, { code: 'NOT_FOUND' });
    if (submission.status !== 'SUBMITTED') {
      throw new ApiError('Evaluation can only start after submission is submitted', 400, {
        code: 'SUBMISSION_NOT_SUBMITTED'
      });
    }

    const existing = await evaluationsRepository.findBySubmissionId(input.submissionId);
    if (existing) {
      throw new ApiError('Evaluation already exists for this submission', 409, {
        code: 'EVALUATION_ALREADY_EXISTS'
      });
    }

    const windowStart = new Date();
    const windowEnd = new Date(windowStart.getTime() + input.windowMinutes * 60_000);

    const created = await evaluationsRepository.createEvaluationWithQuestions({
      submissionId: input.submissionId,
      evaluatorId: evaluatorUserId,
      windowStart,
      windowEnd,
      questions: input.questions?.map((q) => ({ order: q.order, prompt: q.prompt }))
    });

    return {
      evaluation: toEvaluationDto(created),
      questions: created.questions.map(toQuestionDto)
    };
  },

  getEvaluationBySubmissionId: async (
    submissionId: string,
    requester: { userId: string; role: UserRole }
  ): Promise<{ evaluation: EvaluationDto; questions: EvaluationQuestionDto[] }> => {
    const evalRow = await evaluationsRepository.findBySubmissionId(submissionId);
    if (!evalRow) throw new ApiError('Evaluation not found', 404, { code: 'NOT_FOUND' });

    const submission = await submissionsRepository.findById(submissionId);
    if (!submission) throw new ApiError('Submission not found', 404, { code: 'NOT_FOUND' });

    if (requester.role !== 'ADMIN' && submission.userId !== requester.userId) {
      throw new ApiError('Evaluation not found', 404, { code: 'NOT_FOUND' });
    }

    return {
      evaluation: toEvaluationDto(evalRow),
      questions: evalRow.questions.map(toQuestionDto)
    };
  },

  listQuestions: async (
    evaluationId: string,
    requester: { userId: string; role: UserRole }
  ): Promise<EvaluationQuestionDto[]> => {
    const evalRow = await evaluationsRepository.findById(evaluationId);
    if (!evalRow) throw new ApiError('Evaluation not found', 404, { code: 'NOT_FOUND' });

    if (requester.role !== 'ADMIN') {
      const submission = await submissionsRepository.findById(evalRow.submissionId);
      if (!submission) throw new ApiError('Evaluation not found', 404, { code: 'NOT_FOUND' });
      if (submission.userId !== requester.userId) {
        throw new ApiError('Evaluation not found', 404, { code: 'NOT_FOUND' });
      }
    }

    return evalRow.questions.map(toQuestionDto);
  },

  submitAnswers: async (
    evaluationId: string,
    requester: { userId: string; role: UserRole },
    input: SubmitAnswersBody
  ) => {
    if (requester.role !== 'INDIVIDUAL') {
      throw new ApiError('Only INDIVIDUAL candidates can submit answers', 403, { code: 'FORBIDDEN' });
    }
    const evalRow = await evaluationsRepository.findById(evaluationId);
    if (!evalRow) throw new ApiError('Evaluation not found', 404, { code: 'NOT_FOUND' });
    if (evalRow.finalizedAt) {
      throw new ApiError('Evaluation is finalized', 400, { code: 'EVALUATION_FINALIZED' });
    }
    if (!nowInWindow(evalRow.windowStart, evalRow.windowEnd)) {
      throw new ApiError('Evaluation window is closed', 400, { code: 'WINDOW_CLOSED' });
    }

    const submission = await submissionsRepository.findById(evalRow.submissionId);
    if (!submission) throw new ApiError('Evaluation not found', 404, { code: 'NOT_FOUND' });
    if (submission.userId !== requester.userId) throw new ApiError('Forbidden', 403, { code: 'FORBIDDEN' });

    try {
      await evaluationsRepository.upsertAnswers({
        evaluationId,
        userId: requester.userId,
        answers: input.answers
      });
    } catch (e) {
      const msg = (e as Error).message;
      if (msg === 'ANSWER_FOR_INVALID_QUESTION') {
        throw new ApiError('Answer references invalid question', 400, { code: 'INVALID_QUESTION' });
      }
      if (msg === 'ANSWER_ALREADY_EXISTS') {
        throw new ApiError('Answers already exist for one or more questions', 409, { code: 'ALREADY_ANSWERED' });
      }
      throw e;
    }

    return { success: true };
  },

  generateQuestions: async (
    evaluationId: string,
    requester: { userId: string; role: UserRole },
    input: GenerateQuestionsBody
  ): Promise<EvaluationQuestionDto[]> => {
    if (requester.role !== 'ADMIN') throw new ApiError('Forbidden', 403, { code: 'FORBIDDEN' });
    const evalRow = await evaluationsRepository.findById(evaluationId);
    if (!evalRow) throw new ApiError('Evaluation not found', 404, { code: 'NOT_FOUND' });
    if (evalRow.finalizedAt) throw new ApiError('Evaluation is finalized', 400, { code: 'EVALUATION_FINALIZED' });

    const submission = await submissionsRepository.findById(evalRow.submissionId);
    if (!submission) throw new ApiError('Submission not found', 404, { code: 'NOT_FOUND' });
    const task = await tasksRepository.findById(submission.taskId, false);
    if (!task) throw new ApiError('Task not found', 404, { code: 'NOT_FOUND' });

    if (evalRow.questions.length && !input.overwrite) {
      throw new ApiError('Questions already exist for this evaluation', 409, { code: 'QUESTIONS_ALREADY_EXIST' });
    }

    const provider = aiService.getProvider();
    const generated = await provider.generateFollowUpQuestions({
      questionCount: input.questionCount,
      task: {
        title: task.title,
        description: task.description,
        instructions: task.instructions,
        expectedOutput: task.expectedOutput
      },
      submission: {
        repoUrl: submission.repoUrl,
        explanation: submission.explanation,
        assets: submission.assets.map((a) => ({
          kind: a.kind,
          url: a.url,
          filename: a.filename
        }))
      }
    });

    const questions = await evaluationsRepository.replaceQuestions(evaluationId, generated);
    return questions.map(toQuestionDto);
  },

  scoreAnswers: async (
    evaluationId: string,
    requester: { userId: string; role: UserRole },
    input: ScoreAnswersBody
  ): Promise<EvaluationDto> => {
    if (requester.role !== 'ADMIN') throw new ApiError('Forbidden', 403, { code: 'FORBIDDEN' });
    const evalRow = await evaluationsRepository.findById(evaluationId);
    if (!evalRow) throw new ApiError('Evaluation not found', 404, { code: 'NOT_FOUND' });

    const submission = await submissionsRepository.findById(evalRow.submissionId);
    if (!submission) throw new ApiError('Submission not found', 404, { code: 'NOT_FOUND' });
    const task = await tasksRepository.findById(submission.taskId, false);
    if (!task) throw new ApiError('Task not found', 404, { code: 'NOT_FOUND' });

    const qa = await evaluationsRepository.listQuestionsWithCandidateAnswers(evaluationId, submission.userId);
    const questionsAndAnswers = qa
      .map((q) => {
        const a = q.answers[0];
        return a ? { questionId: q.id, prompt: q.prompt, answer: a.answer } : null;
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    if (!questionsAndAnswers.length) {
      throw new ApiError('No candidate answers found to score', 400, { code: 'NO_ANSWERS' });
    }

    const provider = aiService.getProvider();
    const scoring = await provider.scoreFollowUpAnswers({
      task: { title: task.title, instructions: task.instructions },
      submission: { repoUrl: submission.repoUrl, explanation: submission.explanation },
      questionsAndAnswers
    });

    const submissionWeight = input.submissionWeight;
    const answersWeight = input.answersWeight;
    const weightSum = submissionWeight + answersWeight;
    if (weightSum <= 0) throw new ApiError('Invalid weights', 400, { code: 'BAD_REQUEST' });

    const finalScore = Math.round(
      (scoring.submissionScore * submissionWeight + scoring.answersScore * answersWeight) / weightSum
    );

    await evaluationsRepository.updateAnswerScores({
      userId: submission.userId,
      scores: scoring.answerScores
    });

    const updated = await evaluationsRepository.updateEvaluationScoring(evaluationId, {
      submissionScore: scoring.submissionScore,
      answersScore: scoring.answersScore,
      finalScore,
      feedbackSummary: scoring.feedbackSummary
    });

    return toEvaluationDto(updated);
  },

  finalize: async (
    evaluationId: string,
    requester: { userId: string; role: UserRole }
  ): Promise<EvaluationDto> => {
    if (requester.role !== 'ADMIN') {
      throw new ApiError('Forbidden', 403, { code: 'FORBIDDEN' });
    }
    const evalRow = await evaluationsRepository.findById(evaluationId);
    if (!evalRow) throw new ApiError('Evaluation not found', 404, { code: 'NOT_FOUND' });
    if (evalRow.finalizedAt) {
      return toEvaluationDto(evalRow);
    }
    if (evalRow.finalScore === null || evalRow.finalScore === undefined) {
      throw new ApiError('Evaluation must be scored before finalization', 400, { code: 'NOT_SCORED' });
    }
    const updated = await evaluationsRepository.finalize(evaluationId, new Date());
    return toEvaluationDto(updated);
  }
};

