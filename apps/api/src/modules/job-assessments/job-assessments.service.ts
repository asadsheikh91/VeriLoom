import { prisma } from '../../db/prisma';
import { ApiError } from '../../errors/ApiError';
import { jobAssessmentsRepository } from './job-assessments.repository';
import type { AssessmentQuestionBody, UpdateAssessmentQuestionBody } from './job-assessments.validation';

const MAX_MARKS_SUM = 100;
const MAX_QUESTIONS = 20;

/** Verify the company owns this job posting. */
async function assertJobOwner(jobId: string, companyUserId: string) {
  const job = await prisma.jobPosting.findFirst({
    where: { id: jobId, companyUserId },
    select: { id: true, status: true }
  });
  if (!job) throw new ApiError('Job posting not found', 404, { code: 'NOT_FOUND' });
  return job;
}

/** Verify marks total will stay at 100 after the operation. */
async function assertMarksSumAfterAdd(jobPostingId: string, additionalMarks: number) {
  const currentSum = await jobAssessmentsRepository.sumMaxMarks(jobPostingId);
  if (currentSum + additionalMarks > MAX_MARKS_SUM) {
    throw new ApiError(
      `Adding this question would bring the total marks to ${currentSum + additionalMarks}. ` +
        `All questions must sum to exactly ${MAX_MARKS_SUM}.`,
      400,
      { code: 'MARKS_EXCEED_100' }
    );
  }
}

export const jobAssessmentsService = {
  listQuestions: async (jobId: string, companyUserId: string) => {
    await assertJobOwner(jobId, companyUserId);
    const questions = await jobAssessmentsRepository.listForJob(jobId);
    return {
      questions: questions.map((q) => ({
        id: q.id,
        order: q.order,
        questionText: q.questionText,
        maxMarks: q.maxMarks,
        scoringCriteria: q.scoringCriteria,
        createdAt: q.createdAt.toISOString(),
        updatedAt: q.updatedAt.toISOString()
      })),
      totalMarks: questions.reduce((sum, q) => sum + q.maxMarks, 0)
    };
  },

  addQuestion: async (jobId: string, companyUserId: string, body: AssessmentQuestionBody) => {
    await assertJobOwner(jobId, companyUserId);

    const count = await jobAssessmentsRepository.countForJob(jobId);
    if (count >= MAX_QUESTIONS) {
      throw new ApiError(`Maximum ${MAX_QUESTIONS} assessment questions per job posting`, 400, {
        code: 'QUESTION_LIMIT'
      });
    }

    await assertMarksSumAfterAdd(jobId, body.maxMarks);

    const q = await jobAssessmentsRepository.createQuestion({
      jobPostingId: jobId,
      order: body.order,
      questionText: body.questionText.trim(),
      maxMarks: body.maxMarks,
      scoringCriteria: body.scoringCriteria.trim()
    });

    return {
      question: {
        id: q.id,
        order: q.order,
        questionText: q.questionText,
        maxMarks: q.maxMarks,
        scoringCriteria: q.scoringCriteria,
        createdAt: q.createdAt.toISOString(),
        updatedAt: q.updatedAt.toISOString()
      }
    };
  },

  updateQuestion: async (
    jobId: string,
    questionId: string,
    companyUserId: string,
    body: UpdateAssessmentQuestionBody
  ) => {
    await assertJobOwner(jobId, companyUserId);

    const existing = await jobAssessmentsRepository.findById(questionId);
    if (!existing || existing.jobPostingId !== jobId) {
      throw new ApiError('Assessment question not found', 404, { code: 'NOT_FOUND' });
    }

    // If maxMarks changed, check sum remains ≤ 100
    if (body.maxMarks !== undefined && body.maxMarks !== existing.maxMarks) {
      const currentSum = await jobAssessmentsRepository.sumMaxMarks(jobId);
      const newSum = currentSum - existing.maxMarks + body.maxMarks;
      if (newSum > MAX_MARKS_SUM) {
        throw new ApiError(
          `This change would bring total marks to ${newSum}. All questions must sum to exactly ${MAX_MARKS_SUM}.`,
          400,
          { code: 'MARKS_EXCEED_100' }
        );
      }
    }

    const updated = await jobAssessmentsRepository.updateQuestion(questionId, {
      ...(body.order !== undefined && { order: body.order }),
      ...(body.questionText !== undefined && { questionText: body.questionText.trim() }),
      ...(body.maxMarks !== undefined && { maxMarks: body.maxMarks }),
      ...(body.scoringCriteria !== undefined && { scoringCriteria: body.scoringCriteria.trim() })
    });

    return {
      question: {
        id: updated.id,
        order: updated.order,
        questionText: updated.questionText,
        maxMarks: updated.maxMarks,
        scoringCriteria: updated.scoringCriteria,
        updatedAt: updated.updatedAt.toISOString()
      }
    };
  },

  deleteQuestion: async (jobId: string, questionId: string, companyUserId: string) => {
    await assertJobOwner(jobId, companyUserId);

    const existing = await jobAssessmentsRepository.findById(questionId);
    if (!existing || existing.jobPostingId !== jobId) {
      throw new ApiError('Assessment question not found', 404, { code: 'NOT_FOUND' });
    }

    // Warn: deleting a question will void existing evaluations for this job posting.
    // That logic is handled in the job-editing flow — here we just delete.
    await jobAssessmentsRepository.deleteQuestion(questionId);
    return { ok: true };
  },

  /** Replace all questions atomically. Validates total = 100 first. */
  replaceAllQuestions: async (
    jobId: string,
    companyUserId: string,
    questions: Array<{
      order: number;
      questionText: string;
      maxMarks: number;
      scoringCriteria: string;
    }>
  ) => {
    await assertJobOwner(jobId, companyUserId);

    const totalMarks = questions.reduce((sum, q) => sum + q.maxMarks, 0);
    if (totalMarks !== MAX_MARKS_SUM) {
      throw new ApiError(
        `Question marks must sum to exactly ${MAX_MARKS_SUM}. Current total: ${totalMarks}.`,
        400,
        { code: 'MARKS_NOT_100' }
      );
    }

    await jobAssessmentsRepository.replaceQuestionsForJob(
      jobId,
      questions.map((q) => ({
        order: q.order,
        questionText: q.questionText.trim(),
        maxMarks: q.maxMarks,
        scoringCriteria: q.scoringCriteria.trim()
      }))
    );

    const result = await jobAssessmentsRepository.listForJob(jobId);
    return { questions: result, totalMarks };
  }
};
