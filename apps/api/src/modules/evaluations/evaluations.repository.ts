import { prisma } from '../../db/prisma';

export const evaluationsRepository = {
  findById: (evaluationId: string) => {
    return prisma.evaluation.findUnique({
      where: { id: evaluationId },
      include: {
        questions: { orderBy: { order: 'asc' } }
      }
    });
  },

  findBySubmissionId: (submissionId: string) => {
    return prisma.evaluation.findUnique({
      where: { submissionId },
      include: {
        questions: { orderBy: { order: 'asc' } }
      }
    });
  },

  createEvaluationWithQuestions: (input: {
    submissionId: string;
    evaluatorId: string;
    windowStart: Date;
    windowEnd: Date;
    questions?: Array<{ order: number; prompt: string }>;
  }) => {
    return prisma.evaluation.create({
      data: {
        submissionId: input.submissionId,
        evaluatorId: input.evaluatorId,
        windowStart: input.windowStart,
        windowEnd: input.windowEnd,
        ...(input.questions?.length
          ? {
              questions: {
                create: input.questions.map((q) => ({
                  order: q.order,
                  prompt: q.prompt
                }))
              }
            }
          : {})
      },
      include: { questions: { orderBy: { order: 'asc' } } }
    });
  },

  replaceQuestions: async (evaluationId: string, questions: Array<{ order: number; prompt: string }>) => {
    return prisma.$transaction(async (tx) => {
      // deleting questions cascades answers
      await tx.evaluationQuestion.deleteMany({ where: { evaluationId } });
      await tx.evaluationQuestion.createMany({
        data: questions.map((q) => ({ evaluationId, order: q.order, prompt: q.prompt }))
      });
      return tx.evaluationQuestion.findMany({ where: { evaluationId }, orderBy: { order: 'asc' } });
    });
  },

  listQuestions: (evaluationId: string) => {
    return prisma.evaluationQuestion.findMany({
      where: { evaluationId },
      orderBy: { order: 'asc' }
    });
  },

  listQuestionsWithCandidateAnswers: (evaluationId: string, userId: string) => {
    return prisma.evaluationQuestion.findMany({
      where: { evaluationId },
      orderBy: { order: 'asc' },
      include: {
        answers: {
          where: { userId }
        }
      }
    });
  },

  listQuestionsWithAllAnswers: (evaluationId: string) => {
    return prisma.evaluationQuestion.findMany({
      where: { evaluationId },
      orderBy: { order: 'asc' },
      include: { answers: true }
    });
  },

  upsertAnswers: async (input: {
    evaluationId: string;
    userId: string;
    answers: Array<{ questionId: string; answer: string }>;
  }) => {
    // We intentionally do "create many" guarded by unique constraint (questionId,userId).
    // If a duplicate exists, we will treat it as not allowed (no editing in this phase).
    return prisma.$transaction(async (tx) => {
      const questions = await tx.evaluationQuestion.findMany({
        where: { evaluationId: input.evaluationId },
        select: { id: true }
      });
      const allowed = new Set(questions.map((q) => q.id));
      const invalid = input.answers.find((a) => !allowed.has(a.questionId));
      if (invalid) {
        throw new Error('ANSWER_FOR_INVALID_QUESTION');
      }

      // Ensure none already answered by this user.
      const existing = await tx.evaluationAnswer.findMany({
        where: {
          userId: input.userId,
          questionId: { in: input.answers.map((a) => a.questionId) }
        },
        select: { questionId: true }
      });
      if (existing.length) {
        throw new Error('ANSWER_ALREADY_EXISTS');
      }

      await tx.evaluationAnswer.createMany({
        data: input.answers.map((a) => ({
          questionId: a.questionId,
          userId: input.userId,
          answer: a.answer
        }))
      });

      return tx.evaluationAnswer.findMany({
        where: {
          userId: input.userId,
          questionId: { in: input.answers.map((a) => a.questionId) }
        }
      });
    });
  },

  updateAnswerScores: async (input: {
    userId: string;
    scores: Array<{ questionId: string; score: number; feedback: string }>;
  }) => {
    return prisma.$transaction(async (tx) => {
      for (const s of input.scores) {
        await tx.evaluationAnswer.update({
          where: { questionId_userId: { questionId: s.questionId, userId: input.userId } },
          data: { score: s.score, feedback: s.feedback }
        });
      }
      return true;
    });
  },

  updateEvaluationScoring: (evaluationId: string, input: {
    submissionScore: number;
    answersScore: number;
    finalScore: number;
    feedbackSummary: string;
  }) => {
    return prisma.evaluation.update({
      where: { id: evaluationId },
      data: {
        submissionScore: input.submissionScore,
        answersScore: input.answersScore,
        finalScore: input.finalScore,
        feedbackSummary: input.feedbackSummary
      }
    });
  },

  /** Atomically update answer scores and evaluation scoring to avoid partial state on failure. */
  updateScoringAndAnswerScores: async (input: {
    evaluationId: string;
    userId: string;
    answerScores: Array<{ questionId: string; score: number; feedback: string }>;
    submissionScore: number;
    answersScore: number;
    finalScore: number;
    feedbackSummary: string;
  }) => {
    return prisma.$transaction(async (tx) => {
      for (const s of input.answerScores) {
        await tx.evaluationAnswer.update({
          where: { questionId_userId: { questionId: s.questionId, userId: input.userId } },
          data: { score: s.score, feedback: s.feedback }
        });
      }
      const updated = await tx.evaluation.update({
        where: { id: input.evaluationId },
        data: {
          submissionScore: input.submissionScore,
          answersScore: input.answersScore,
          finalScore: input.finalScore,
          feedbackSummary: input.feedbackSummary,
          // Skill profiles & company metrics filter on `score` + COMPLETED status.
          score: input.finalScore
        }
      });
      return updated;
    });
  },

  finalize: (evaluationId: string, finalizedAt: Date) => {
    return prisma.evaluation.update({
      where: { id: evaluationId },
      data: {
        status: 'COMPLETED',
        finalizedAt
      }
    });
  }
};

