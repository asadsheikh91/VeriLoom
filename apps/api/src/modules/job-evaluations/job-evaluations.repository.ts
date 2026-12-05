import { prisma } from '../../db/prisma';
import type {
  Prisma
} from '@prisma/client';

// ─────────────────────────────────────────────────────────────
// Read helpers
// ─────────────────────────────────────────────────────────────

export const jobEvaluationsRepository = {
  findByApplicationId: (jobApplicationId: string) =>
    prisma.jobEvaluation.findUnique({
      where: { jobApplicationId },
      include: {
        questionScores: { include: { question: true } },
        stage2Questions: { include: { answer: true, approvedBy: true } },
        rescheduleRequests: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { id: true, status: true, reason: true, createdAt: true }
        },
        reEvaluationRequests: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { id: true, status: true, reason: true, createdAt: true }
        }
      }
    }),

  findById: (id: string) =>
    prisma.jobEvaluation.findUnique({
      where: { id },
      include: {
        questionScores: { include: { question: true } },
        stage2Questions: {
          orderBy: { order: 'asc' },
          include: { answer: true }
        },
        jobApplication: {
          include: {
            jobPosting: {
              include: { assessmentQuestions: { orderBy: { order: 'asc' } } }
            },
            candidate: { include: { individualProfile: true } },
            responseFiles: true
          }
        }
      }
    }),

  /** List all evaluations for a job posting (company view). */
  listByJobPostingId: (jobPostingId: string) =>
    prisma.jobEvaluation.findMany({
      where: { jobApplication: { jobPostingId } },
      include: {
        jobApplication: {
          include: {
            candidate: { include: { individualProfile: true } }
          }
        }
      },
      orderBy: [
        // Completed first, then by final score descending
        { finalScore: 'desc' }
      ]
    }),

  // ─── Stage 1 ───────────────────────────────────────────────

  createForApplication: (jobApplicationId: string) =>
    prisma.jobEvaluation.create({
      data: { jobApplicationId }
    }),

  setStage1Processing: (id: string) =>
    prisma.jobEvaluation.update({
      where: { id },
      data: { stage1Status: 'PROCESSING' }
    }),

  setRepoEvidence: (id: string, evidence: Prisma.InputJsonValue) =>
    prisma.jobEvaluation.update({ where: { id }, data: { repoEvidence: evidence } }),

  setStage1Completed: (
    id: string,
    data: {
      questionScores: Array<{
        questionId: string;
        awardedMarks: number;
        maxMarks: number;
        remark: string;
      }>;
      stage1Score: number;
      stage1MaxScore: number;
    }
  ) =>
    prisma.$transaction([
      // Upsert per-question scores
      ...data.questionScores.map((qs) =>
        prisma.jobQuestionScore.upsert({
          where: { jobEvaluationId_questionId: { jobEvaluationId: id, questionId: qs.questionId } },
          create: {
            jobEvaluationId: id,
            questionId: qs.questionId,
            awardedMarks: qs.awardedMarks,
            maxMarks: qs.maxMarks,
            remark: qs.remark
          },
          update: {
            awardedMarks: qs.awardedMarks,
            maxMarks: qs.maxMarks,
            remark: qs.remark
          }
        })
      ),
      // Update evaluation record
      prisma.jobEvaluation.update({
        where: { id },
        data: {
          stage1Status: 'COMPLETED',
          stage1Score: data.stage1Score,
          stage1MaxScore: data.stage1MaxScore,
          stage1ProcessedAt: new Date()
        }
      })
    ]),

  incrementStage1Retry: (id: string) =>
    prisma.jobEvaluation.update({
      where: { id },
      data: {
        stage1RetryCount: { increment: 1 }
      }
    }),

  setStage1Failed: (id: string) =>
    prisma.jobEvaluation.update({
      where: { id },
      data: {
        stage1Status: 'FAILED',
        stage1FailedAt: new Date()
      }
    }),

  setStage1Pending: (id: string) =>
    prisma.jobEvaluation.update({
      where: { id },
      data: {
        stage1Status: 'PENDING',
        stage1RetryCount: 0,
        stage1FailedAt: null
      }
    }),

  // ─── Stage 2 questions ────────────────────────────────────

  setStage2AwaitingAdmin: (
    id: string,
    questions: Array<{ order: number; questionText: string; timeAllottedSecs: number }>
  ) =>
    prisma.$transaction([
      // Replace any existing questions
      prisma.jobStage2Question.deleteMany({ where: { jobEvaluationId: id } }),
      ...questions.map((q) =>
        prisma.jobStage2Question.create({
          data: {
            jobEvaluationId: id,
            order: q.order,
            questionText: q.questionText,
            timeAllottedSecs: q.timeAllottedSecs
          }
        })
      ),
      prisma.jobEvaluation.update({
        where: { id },
        data: { stage2Status: 'AWAITING_ADMIN' }
      })
    ]),

  approveStage2Questions: (
    jobEvaluationId: string,
    adminUserId: string,
    isAutoApprove: boolean
  ) =>
    prisma.$transaction([
      prisma.jobStage2Question.updateMany({
        where: { jobEvaluationId },
        data: {
          adminApproved: true,
          autoApproved: isAutoApprove,
          approvedAt: new Date(),
          approvedByAdminId: isAutoApprove ? null : adminUserId
        }
      }),
      prisma.jobEvaluation.update({
        where: { id: jobEvaluationId },
        data: {
          stage2Status: 'ACTIVE',
          stage2WindowStart: new Date(),
          stage2WindowEnd: new Date(Date.now() + 24 * 60 * 60 * 1000) // +24h
        }
      })
    ]),

  // ─── Stage 2 session ──────────────────────────────────────

  setStage2InProgress: (id: string) =>
    prisma.jobEvaluation.update({
      where: { id },
      data: {
        stage2Status: 'IN_PROGRESS',
        stage2EnteredAt: new Date()
      }
    }),

  setStage2Forfeited: (id: string) =>
    prisma.jobEvaluation.update({
      where: { id },
      data: { stage2Status: 'FORFEITED' }
    }),

  setStage2Incomplete: (id: string) =>
    prisma.jobEvaluation.update({
      where: { id },
      data: { stage2Status: 'INCOMPLETE' }
    }),

  lockStage2Answer: (
    questionId: string,
    data: { answerText: string | null; skipped: boolean; timeSpentSeconds: number }
  ) =>
    prisma.jobStage2Answer.upsert({
      where: { questionId },
      create: {
        questionId,
        answerText: data.answerText,
        skipped: data.skipped,
        timeSpentSeconds: data.timeSpentSeconds,
        lockedAt: new Date()
      },
      update: {
        // Once locked, answers cannot be changed — update is a no-op
      }
    }),

  completeStage2Session: (id: string) =>
    prisma.jobEvaluation.update({
      where: { id },
      data: {
        stage2Status: 'COMPLETED',
        stage2CompletedAt: new Date()
      }
    }),

  appendProctoringEvent: async (
    id: string,
    event: { type: string; occurredAt: string }
  ): Promise<void> => {
    await prisma.$executeRaw`
      UPDATE "JobEvaluation"
      SET    "proctoringLog" = "proctoringLog" || ${JSON.stringify([event])}::jsonb,
             "updatedAt"     = now()
      WHERE  "id" = ${id}::uuid
    `;
  },

  // ─── Stage 2 scoring ──────────────────────────────────────

  setStage2Scores: (
    id: string,
    scores: Array<{
      questionId: string;
      awardedMarks: number;
      maxMarks: number;
      remark: string;
    }>
  ) =>
    prisma.$transaction(
      scores.map((s) =>
        prisma.jobStage2Answer.update({
          where: { questionId: s.questionId },
          data: {
            awardedMarks: s.awardedMarks,
            maxMarks: s.maxMarks,
            remark: s.remark
          }
        })
      )
    ),

  setFinalScore: (id: string, finalScore: number) =>
    prisma.jobEvaluation.update({
      where: { id },
      data: {
        finalScore,
        stage2Score: undefined // set separately via setStage2Scores
      }
    }),

  updateStage2ScoreTotals: (
    id: string,
    data: { stage2Score: number; stage2MaxScore: number; finalScore: number }
  ) =>
    prisma.jobEvaluation.update({
      where: { id },
      data: {
        stage2Score: data.stage2Score,
        stage2MaxScore: data.stage2MaxScore,
        finalScore: data.finalScore
      }
    }),

  // ─── Reschedule ───────────────────────────────────────────

  grantReschedule: (id: string, newWindowEnd: Date) =>
    prisma.jobEvaluation.update({
      where: { id },
      data: {
        stage2Status: 'RESCHEDULED',
        stage2WindowEnd: newWindowEnd,
        // Reset enteredAt so the candidate gets a fresh session
        stage2EnteredAt: null
      }
    }),

  // ─── Pending evaluations (for admin failure monitoring) ───

  findFailedStage1Evaluations: () =>
    prisma.jobEvaluation.findMany({
      where: { stage1Status: 'FAILED' },
      include: {
        jobApplication: {
          include: {
            candidate: { include: { individualProfile: true } },
            jobPosting: true
          }
        }
      }
    }),

  findPendingAdminReview: () =>
    prisma.jobEvaluation.findMany({
      where: { stage2Status: 'AWAITING_ADMIN' },
      include: {
        stage2Questions: { orderBy: { order: 'asc' } },
        jobApplication: {
          include: {
            candidate: { include: { individualProfile: true } },
            jobPosting: {
              include: {
                companyUser: { select: { companyProfile: { select: { companyName: true } } } }
              }
            }
          }
        }
      }
    }),

  // ─── Stage 2 questions (admin review) ────────────────────

  getStage2Questions: (jobEvaluationId: string) =>
    prisma.jobStage2Question.findMany({
      where: { jobEvaluationId },
      orderBy: { order: 'asc' },
      include: { answer: true }
    }),

  // ─── Auto-approve tracking (per job posting) ─────────────

  /** Count how many candidate sets have already been manually reviewed for a job posting. */
  countManuallyReviewedForJob: async (jobPostingId: string): Promise<number> => {
    const result = await prisma.jobEvaluation.count({
      where: {
        jobApplication: { jobPostingId },
        stage2Status: { in: ['ACTIVE', 'IN_PROGRESS', 'COMPLETED', 'FORFEITED', 'INCOMPLETE', 'RESCHEDULED'] },
        stage2Questions: { some: { autoApproved: false, adminApproved: true } }
      }
    });
    return result;
  }
};
