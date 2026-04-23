import { prisma } from '../../db/prisma';

export const jobAssessmentsRepository = {
  listForJob: (jobPostingId: string) =>
    prisma.jobAssessmentQuestion.findMany({
      where: { jobPostingId },
      orderBy: { order: 'asc' }
    }),

  findById: (id: string) =>
    prisma.jobAssessmentQuestion.findUnique({ where: { id } }),

  createQuestion: (data: {
    jobPostingId: string;
    order: number;
    questionText: string;
    maxMarks: number;
    scoringCriteria: string;
  }) => prisma.jobAssessmentQuestion.create({ data }),

  /** Bulk-replace all questions for a job posting in a single transaction. */
  replaceQuestionsForJob: (
    jobPostingId: string,
    questions: Array<{
      order: number;
      questionText: string;
      maxMarks: number;
      scoringCriteria: string;
    }>
  ) =>
    prisma.$transaction([
      prisma.jobAssessmentQuestion.deleteMany({ where: { jobPostingId } }),
      ...questions.map((q) =>
        prisma.jobAssessmentQuestion.create({
          data: { jobPostingId, ...q }
        })
      )
    ]),

  updateQuestion: (
    id: string,
    data: Partial<{
      order: number;
      questionText: string;
      maxMarks: number;
      scoringCriteria: string;
    }>
  ) =>
    prisma.jobAssessmentQuestion.update({ where: { id }, data }),

  deleteQuestion: (id: string) =>
    prisma.jobAssessmentQuestion.delete({ where: { id } }),

  /** Sum of maxMarks for all questions on a job posting. */
  sumMaxMarks: async (jobPostingId: string): Promise<number> => {
    const result = await prisma.jobAssessmentQuestion.aggregate({
      where: { jobPostingId },
      _sum: { maxMarks: true }
    });
    return result._sum.maxMarks ?? 0;
  },

  countForJob: (jobPostingId: string) =>
    prisma.jobAssessmentQuestion.count({ where: { jobPostingId } })
};
