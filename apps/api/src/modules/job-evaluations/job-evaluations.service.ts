import { prisma } from '../../db/prisma';
import { ApiError } from '../../errors/ApiError';
import {
  enqueueStage1Evaluation,
  enqueueStage2Generate,
  enqueueStage2Score
} from '../../queue/queue';
import { aiService } from '../ai/ai.service';
import { logger } from '../../utils/logger';
import { jobEvaluationsRepository } from './job-evaluations.repository';
import type { LockAnswerBody } from './job-evaluations.validation';

// ─────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────

function serializeEvaluation(
  ev: NonNullable<Awaited<ReturnType<typeof jobEvaluationsRepository.findByApplicationId>>>
) {
  const stage1Score = ev.stage1Score !== null ? Number(ev.stage1Score) : null;
  const stage1MaxScore = ev.stage1MaxScore ?? 0;
  const stage2Score = ev.stage2Score !== null ? Number(ev.stage2Score) : null;
  const finalScore = ev.finalScore !== null ? Number(ev.finalScore) : null;

  return {
    id: ev.id,
    stage1Status: ev.stage1Status,
    stage1Score,
    stage1MaxScore: ev.stage1MaxScore,
    stage1WeightedScore:
      stage1Score !== null && stage1MaxScore > 0
        ? Math.round((stage1Score / stage1MaxScore) * 50 * 10) / 10
        : null,
    stage1ProcessedAt: ev.stage1ProcessedAt?.toISOString() ?? null,
    stage2Status: ev.stage2Status,
    stage2WindowStart: ev.stage2WindowStart?.toISOString() ?? null,
    stage2WindowEnd: ev.stage2WindowEnd?.toISOString() ?? null,
    stage2EnteredAt: ev.stage2EnteredAt?.toISOString() ?? null,
    stage2CompletedAt: ev.stage2CompletedAt?.toISOString() ?? null,
    stage2Score,
    stage2MaxScore: ev.stage2MaxScore,
    stage2WeightedScore:
      stage2Score !== null ? Math.round((stage2Score / 100) * 50 * 10) / 10 : null,
    finalScore,
    questionScores: ev.questionScores.map((qs) => ({
      questionId: qs.question.id,
      questionText: qs.question.questionText,
      order: qs.question.order,
      awardedMarks: Number(qs.awardedMarks),
      maxMarks: qs.maxMarks,
      remark: qs.remark
    })),
    stage2Questions:
      ev.stage2Status === 'IN_PROGRESS' || ev.stage2Status === 'COMPLETED'
        ? ev.stage2Questions.map((q) => ({
            id: q.id,
            order: q.order,
            questionText: q.questionText,
            timeAllottedSecs: q.timeAllottedSecs,
            answeredAt: q.answer?.lockedAt?.toISOString() ?? null,
            skipped: q.answer?.skipped ?? false
          }))
        : [],
    rescheduleRequest:
      'rescheduleRequests' in ev && ev.rescheduleRequests?.length
        ? {
            id: ev.rescheduleRequests[0].id,
            status: ev.rescheduleRequests[0].status,
            reason: ev.rescheduleRequests[0].reason,
            createdAt: ev.rescheduleRequests[0].createdAt.toISOString()
          }
        : null,
    reEvaluationRequest:
      'reEvaluationRequests' in ev && ev.reEvaluationRequests?.length
        ? {
            id: ev.reEvaluationRequests[0].id,
            status: ev.reEvaluationRequests[0].status,
            reason: ev.reEvaluationRequests[0].reason,
            createdAt: ev.reEvaluationRequests[0].createdAt.toISOString()
          }
        : null
  };
}

// ─────────────────────────────────────────────────────────────
// Candidate-facing operations
// ─────────────────────────────────────────────────────────────

export const jobEvaluationsService = {
  /**
   * Candidate views their evaluation status for a specific application.
   */
  getMyEvaluation: async (applicationId: string, candidateUserId: string) => {
    const app = await prisma.jobApplication.findUnique({
      where: { id: applicationId },
      select: { id: true, candidateUserId: true }
    });
    if (!app) throw new ApiError('Application not found', 404, { code: 'NOT_FOUND' });
    if (app.candidateUserId !== candidateUserId) {
      throw new ApiError('Forbidden', 403, { code: 'FORBIDDEN' });
    }
    const ev = await jobEvaluationsRepository.findByApplicationId(applicationId);
    if (!ev) throw new ApiError('Evaluation not found', 404, { code: 'NOT_FOUND' });
    return { evaluation: serializeEvaluation(ev) };
  },

  /** Candidate's own applications with the current state of each evaluation. */
  listMyApplications: async (candidateUserId: string) => {
    const apps = await prisma.jobApplication.findMany({
      where: { candidateUserId, responseStatus: { not: 'NOT_STARTED' } },
      orderBy: { updatedAt: 'desc' },
      include: {
        jobPosting: {
          select: {
            id: true,
            title: true,
            jobField: true,
            companyUser: {
              select: { username: true, companyProfile: { select: { companyName: true } } }
            }
          }
        },
        jobEvaluation: {
          select: {
            id: true,
            stage1Status: true,
            stage2Status: true,
            stage1Score: true,
            stage1MaxScore: true,
            stage2Score: true,
            stage2MaxScore: true,
            finalScore: true
          }
        }
      }
    });

    const num = (d: { toString(): string } | null) => (d === null ? null : Number(d));

    return {
      applications: apps.map((a) => ({
        applicationId: a.id,
        jobId: a.jobPosting.id,
        jobTitle: a.jobPosting.title,
        category: a.jobPosting.jobField,
        organizationName:
          a.jobPosting.companyUser.companyProfile?.companyName ??
          a.jobPosting.companyUser.username ??
          'Company',
        responseStatus: a.responseStatus,
        submittedAt: a.responseSubmittedAt?.toISOString() ?? null,
        evaluation: a.jobEvaluation
          ? {
              id: a.jobEvaluation.id,
              stage1Status: a.jobEvaluation.stage1Status,
              stage2Status: a.jobEvaluation.stage2Status,
              stage1Score: num(a.jobEvaluation.stage1Score),
              stage1MaxScore: a.jobEvaluation.stage1MaxScore,
              stage2Score: num(a.jobEvaluation.stage2Score),
              stage2MaxScore: a.jobEvaluation.stage2MaxScore,
              finalScore: num(a.jobEvaluation.finalScore)
            }
          : null
      }))
    };
  },

  /**
   * Candidate starts the proctored Stage 2 session.
   * This is the point of no return — once started, closing = forfeit.
   */
  startStage2: async (evaluationId: string, candidateUserId: string) => {
    const ev = await jobEvaluationsRepository.findById(evaluationId);
    if (!ev) throw new ApiError('Evaluation not found', 404, { code: 'NOT_FOUND' });

    // Verify ownership
    if (ev.jobApplication.candidate.id !== candidateUserId) {
      throw new ApiError('Forbidden', 403, { code: 'FORBIDDEN' });
    }

    if (ev.stage2Status !== 'ACTIVE' && ev.stage2Status !== 'RESCHEDULED') {
      throw new ApiError(
        'Stage 2 is not available to start right now',
        400,
        { code: 'STAGE2_NOT_AVAILABLE' }
      );
    }

    // Check window is still open
    const now = new Date();
    if (ev.stage2WindowEnd && ev.stage2WindowEnd < now) {
      // Auto-expire
      await jobEvaluationsRepository.setStage2Incomplete(evaluationId);
      throw new ApiError('The Stage 2 window has expired', 400, { code: 'STAGE2_EXPIRED' });
    }

    await jobEvaluationsRepository.setStage2InProgress(evaluationId);

    return {
      session: {
        evaluationId,
        startedAt: new Date().toISOString(),
        windowEnd: ev.stage2WindowEnd?.toISOString() ?? null,
        questions: ev.stage2Questions
          .sort((a, b) => a.order - b.order)
          .map((q) => ({
            id: q.id,
            order: q.order,
            questionText: q.questionText
          }))
      }
    };
  },

  /**
   * Live interview: ask the AI whether the candidate's spoken answer deserves one probing follow-up.
   * Never blocks the interview: any AI failure simply means "no follow-up".
   */
  suggestFollowUp: async (
    evaluationId: string,
    questionId: string,
    candidateUserId: string,
    answerText: string
  ): Promise<{ followUp: string | null }> => {
    const ev = await jobEvaluationsRepository.findById(evaluationId);
    if (!ev) throw new ApiError('Evaluation not found', 404, { code: 'NOT_FOUND' });
    if (ev.jobApplication.candidate.id !== candidateUserId) {
      throw new ApiError('Forbidden', 403, { code: 'FORBIDDEN' });
    }
    if (ev.stage2Status !== 'IN_PROGRESS') {
      throw new ApiError('Stage 2 session is not in progress', 400, { code: 'STAGE2_NOT_ACTIVE' });
    }
    const question = ev.stage2Questions.find((q) => q.id === questionId);
    if (!question) throw new ApiError('Question not found', 404, { code: 'NOT_FOUND' });
    if (question.answer) return { followUp: null }; // already locked

    try {
      const provider = aiService.getJobEvalProvider();
      const result = await provider.generateInterviewFollowUp({
        jobTitle: ev.jobApplication.jobPosting.title,
        questionText: question.questionText,
        answerText,
        submissionSummary: (ev.jobApplication.responseText ?? '').slice(0, 800)
      });
      return { followUp: result.followUp };
    } catch (err) {
      logger.warn({ err, evaluationId }, 'Follow-up generation failed; continuing without one');
      return { followUp: null };
    }
  },

  /**
   * Lock an answer for a Stage 2 question.
   * Answers cannot be changed once locked.
   */
  lockAnswer: async (
    evaluationId: string,
    questionId: string,
    candidateUserId: string,
    body: LockAnswerBody
  ) => {
    const ev = await jobEvaluationsRepository.findById(evaluationId);
    if (!ev) throw new ApiError('Evaluation not found', 404, { code: 'NOT_FOUND' });

    if (ev.jobApplication.candidate.id !== candidateUserId) {
      throw new ApiError('Forbidden', 403, { code: 'FORBIDDEN' });
    }

    if (ev.stage2Status !== 'IN_PROGRESS') {
      throw new ApiError('Stage 2 session is not in progress', 400, { code: 'STAGE2_NOT_ACTIVE' });
    }

    // Verify question belongs to this evaluation
    const question = ev.stage2Questions.find((q) => q.id === questionId);
    if (!question) throw new ApiError('Question not found', 404, { code: 'NOT_FOUND' });

    // Idempotent — if already answered, return success silently
    if (question.answer) {
      return { ok: true, alreadyLocked: true };
    }

    await jobEvaluationsRepository.lockStage2Answer(questionId, {
      answerText: body.skipped ? null : (body.answerText ?? null),
      skipped: body.skipped,
      timeSpentSeconds: body.timeSpentSeconds
    });

    return { ok: true, alreadyLocked: false };
  },

  /**
   * Candidate submits all Stage 2 answers and closes the session.
   */
  completeStage2: async (evaluationId: string, candidateUserId: string) => {
    const ev = await jobEvaluationsRepository.findById(evaluationId);
    if (!ev) throw new ApiError('Evaluation not found', 404, { code: 'NOT_FOUND' });

    if (ev.jobApplication.candidate.id !== candidateUserId) {
      throw new ApiError('Forbidden', 403, { code: 'FORBIDDEN' });
    }

    if (ev.stage2Status !== 'IN_PROGRESS') {
      throw new ApiError('No active Stage 2 session', 400, { code: 'STAGE2_NOT_ACTIVE' });
    }

    // Lock any unanswered questions as skipped
    await Promise.all(
      ev.stage2Questions
        .filter((q) => !q.answer)
        .map((q) =>
          jobEvaluationsRepository.lockStage2Answer(q.id, {
            answerText: null,
            skipped: true,
            timeSpentSeconds: 0
          })
        )
    );

    await jobEvaluationsRepository.completeStage2Session(evaluationId);

    // Trigger AI scoring
    await enqueueStage2Score(evaluationId);

    return { ok: true };
  },

  /**
   * Candidate closes the proctored window prematurely — permanent forfeit.
   */
  forfeitStage2: async (evaluationId: string, candidateUserId: string) => {
    const ev = await jobEvaluationsRepository.findById(evaluationId);
    if (!ev) throw new ApiError('Evaluation not found', 404, { code: 'NOT_FOUND' });

    if (ev.jobApplication.candidate.id !== candidateUserId) {
      throw new ApiError('Forbidden', 403, { code: 'FORBIDDEN' });
    }

    if (ev.stage2Status !== 'IN_PROGRESS') {
      throw new ApiError('No active Stage 2 session to forfeit', 400, { code: 'STAGE2_NOT_ACTIVE' });
    }

    await jobEvaluationsRepository.setStage2Forfeited(evaluationId);
    return { ok: true };
  },

  /**
   * Append a proctoring violation event to the evaluation log.
   */
  appendProctoringEvent: async (
    evaluationId: string,
    candidateUserId: string,
    event: { type: string; occurredAt: string }
  ) => {
    const ev = await prisma.jobEvaluation.findUnique({
      where: { id: evaluationId },
      include: { jobApplication: { select: { candidateUserId: true } } }
    });
    if (!ev) throw new ApiError('Evaluation not found', 404, { code: 'NOT_FOUND' });
    if (ev.jobApplication.candidateUserId !== candidateUserId) {
      throw new ApiError('Forbidden', 403, { code: 'FORBIDDEN' });
    }
    if (ev.stage2Status !== 'IN_PROGRESS') {
      throw new ApiError('No active Stage 2 session', 400, { code: 'STAGE2_NOT_ACTIVE' });
    }
    await jobEvaluationsRepository.appendProctoringEvent(evaluationId, event);
    return { ok: true };
  },

  /**
   * Candidate requests a rescheduled Stage 2 window.
   * Only allowed if Stage 2 was never started (INCOMPLETE or before ACTIVE).
   */
  submitRescheduleRequest: async (
    evaluationId: string,
    candidateUserId: string,
    reason: string
  ) => {
    const ev = await jobEvaluationsRepository.findById(evaluationId);
    if (!ev) throw new ApiError('Evaluation not found', 404, { code: 'NOT_FOUND' });

    if (ev.jobApplication.candidate.id !== candidateUserId) {
      throw new ApiError('Forbidden', 403, { code: 'FORBIDDEN' });
    }

    const allowedStatuses = ['ACTIVE', 'INCOMPLETE'];
    if (!allowedStatuses.includes(ev.stage2Status)) {
      throw new ApiError(
        'Reschedule requests can only be submitted when Stage 2 is active or missed',
        400,
        { code: 'RESCHEDULE_NOT_ALLOWED' }
      );
    }

    // Check for existing pending request
    const existing = await prisma.rescheduleRequest.findFirst({
      where: { jobEvaluationId: evaluationId, candidateUserId, status: 'PENDING' }
    });
    if (existing) {
      throw new ApiError('You already have a pending reschedule request', 400, {
        code: 'REQUEST_ALREADY_PENDING'
      });
    }

    const request = await prisma.rescheduleRequest.create({
      data: { jobEvaluationId: evaluationId, candidateUserId, reason }
    });

    return { request: { id: request.id, status: request.status, createdAt: request.createdAt.toISOString() } };
  },

  /**
   * Candidate requests re-evaluation after an AI failure.
   */
  submitReEvaluationRequest: async (
    evaluationId: string,
    candidateUserId: string,
    reason: string
  ) => {
    const ev = await jobEvaluationsRepository.findById(evaluationId);
    if (!ev) throw new ApiError('Evaluation not found', 404, { code: 'NOT_FOUND' });

    if (ev.jobApplication.candidate.id !== candidateUserId) {
      throw new ApiError('Forbidden', 403, { code: 'FORBIDDEN' });
    }

    if (ev.stage1Status !== 'FAILED') {
      throw new ApiError('Re-evaluation requests can only be submitted for failed Stage 1 evaluations', 400, {
        code: 'REEVALUATION_NOT_ALLOWED'
      });
    }

    const existing = await prisma.reEvaluationRequest.findFirst({
      where: { jobEvaluationId: evaluationId, candidateUserId, status: 'PENDING' }
    });
    if (existing) {
      throw new ApiError('You already have a pending re-evaluation request', 400, {
        code: 'REQUEST_ALREADY_PENDING'
      });
    }

    const request = await prisma.reEvaluationRequest.create({
      data: { jobEvaluationId: evaluationId, candidateUserId, reason }
    });

    return { request: { id: request.id, status: request.status, createdAt: request.createdAt.toISOString() } };
  },

  // ─────────────────────────────────────────────────────────────
  // Company-facing operations
  // ─────────────────────────────────────────────────────────────

  /**
   * Company views all evaluations for a job posting, ranked by final score.
   */
  getEvaluationsForJob: async (jobId: string, companyUserId: string) => {
    const job = await prisma.jobPosting.findFirst({
      where: { id: jobId, companyUserId },
      select: { id: true, title: true }
    });
    if (!job) throw new ApiError('Job posting not found', 404, { code: 'NOT_FOUND' });

    const evaluations = await jobEvaluationsRepository.listByJobPostingId(jobId);

    // Compute ranks for finalized evaluations
    const finalized = evaluations
      .filter((ev) => ev.finalScore !== null)
      .sort((a, b) => Number(b.finalScore) - Number(a.finalScore));
    const rankMap = new Map<string, number>();
    finalized.forEach((ev, i) => rankMap.set(ev.id, i + 1));

    return {
      job: { id: job.id, title: job.title },
      evaluations: evaluations.map((ev) => {
        const app = ev.jobApplication;
        const candidate = app.candidate;
        const isDeleted = !candidate.email;
        const candidateName = isDeleted
          ? `Candidate [${candidate.id.slice(0, 8)}] — account deleted`
          : (candidate.individualProfile?.fullName ?? candidate.username ?? candidate.id);

        const stage1Score = ev.stage1Score !== null ? Number(ev.stage1Score) : null;
        const stage1MaxScore = ev.stage1MaxScore ?? 0;
        const stage2Score = ev.stage2Score !== null ? Number(ev.stage2Score) : null;
        const finalScore = ev.finalScore !== null ? Number(ev.finalScore) : null;

        return {
          evaluationId: ev.id,
          applicationId: app.id,
          candidateName,
          candidateEmail: isDeleted ? '' : (candidate.email ?? ''),
          submittedAt: app.responseSubmittedAt?.toISOString() ?? app.createdAt.toISOString(),
          stage1Status: ev.stage1Status,
          stage2Status: ev.stage2Status,
          stage1Score,
          stage2Score,
          finalScore,
          stage1WeightedScore:
            stage1Score !== null && stage1MaxScore > 0
              ? Math.round((stage1Score / stage1MaxScore) * 50 * 10) / 10
              : null,
          stage2WeightedScore:
            stage2Score !== null ? Math.round((stage2Score / 100) * 50 * 10) / 10 : null,
          rank: rankMap.get(ev.id) ?? null,
          proctoringViolationCount: Array.isArray(ev.proctoringLog)
            ? (ev.proctoringLog as unknown[]).length
            : 0
        };
      })
    };
  },

  /**
   * Company gets full detail for a single evaluation (for reviewing Stage 1 scores, proctoring log, etc).
   */
  getEvaluationDetail: async (evaluationId: string, companyUserId: string) => {
    const ev = await jobEvaluationsRepository.findById(evaluationId);
    if (!ev) throw new ApiError('Evaluation not found', 404, { code: 'NOT_FOUND' });

    // Verify company owns the related job posting
    const jobOwner = ev.jobApplication.jobPosting.companyUserId === companyUserId;
    if (!jobOwner) throw new ApiError('Forbidden', 403, { code: 'FORBIDDEN' });

    const candidate = ev.jobApplication.candidate;
    const isDeleted = !candidate.email;
    const displayName = isDeleted
      ? `Candidate [${candidate.id.slice(0, 8)}] — account deleted`
      : (candidate.individualProfile?.fullName ?? candidate.username ?? candidate.id);

    const stage1Score = ev.stage1Score !== null ? Number(ev.stage1Score) : null;
    const stage1MaxScore = ev.stage1MaxScore ?? 0;
    const stage2Score = ev.stage2Score !== null ? Number(ev.stage2Score) : null;
    const finalScore = ev.finalScore !== null ? Number(ev.finalScore) : null;

    // Build proctoring events from proctoringLog JSONB
    const rawLog = Array.isArray(ev.proctoringLog) ? (ev.proctoringLog as Array<Record<string, unknown>>) : [];
    const proctoringEvents = rawLog.map((entry, idx) => ({
      id: String(idx),
      eventType: String(entry.eventType ?? entry.type ?? 'UNKNOWN'),
      occurredAt: String(entry.occurredAt ?? entry.timestamp ?? new Date().toISOString())
    }));

    return {
      evaluation: {
        id: ev.id,
        candidateName: displayName,
        candidateEmail: isDeleted ? '' : (candidate.email ?? ''),
        jobTitle: ev.jobApplication.jobPosting.title,
        jobId: ev.jobApplication.jobPosting.id,
        submittedAt: ev.jobApplication.responseSubmittedAt?.toISOString() ?? ev.jobApplication.createdAt.toISOString(),
        responseText: ev.jobApplication.responseText ?? null,
        repoUrl: ev.jobApplication.repoUrl ?? null,
        /** What the Stage 1 evaluator actually read from the repo (files, API checks, read errors). */
        repoEvidence: ev.repoEvidence ?? null,

        stage1Status: ev.stage1Status,
        stage1Score,
        stage1MaxScore: ev.stage1MaxScore,
        stage1WeightedScore:
          stage1Score !== null && stage1MaxScore > 0
            ? Math.round((stage1Score / stage1MaxScore) * 50 * 10) / 10
            : null,
        stage1QuestionScores: ev.questionScores.map((qs) => ({
          questionId: qs.question.id,
          questionText: qs.question.questionText,
          maxMarks: qs.maxMarks,
          score: Number(qs.awardedMarks),
          feedback: qs.remark ?? ''
        })),

        stage2Status: ev.stage2Status,
        stage2Score,
        stage2WeightedScore:
          stage2Score !== null ? Math.round((stage2Score / 100) * 50 * 10) / 10 : null,
        stage2StartedAt: ev.stage2EnteredAt?.toISOString() ?? null,
        stage2CompletedAt: ev.stage2CompletedAt?.toISOString() ?? null,
        stage2Questions: ev.stage2Questions.map((q) => ({
          questionId: q.id,
          order: q.order,
          questionText: q.questionText,
          answer: q.answer?.skipped ? null : (q.answer?.answerText ?? null),
          answerStatus: q.answer?.skipped ? 'SKIPPED' : q.answer ? 'ANSWERED' : 'NOT_ANSWERED',
          score: q.answer?.awardedMarks !== null && q.answer?.awardedMarks !== undefined
            ? Number(q.answer.awardedMarks)
            : null,
          maxMarks: q.answer?.maxMarks ?? 20,
          feedback: q.answer?.remark ?? null
        })),

        finalScore,
        rank: null, // not computed here; see list endpoint for ranking
        proctoringEvents,
        proctoringViolationCount: proctoringEvents.length
      }
    };
  },

  // ─────────────────────────────────────────────────────────────
  // Admin operations
  // ─────────────────────────────────────────────────────────────

  /**
   * Admin approves the AI-generated Stage 2 question set.
   */
  adminApproveStage2Questions: async (evaluationId: string, adminUserId: string) => {
    const ev = await prisma.jobEvaluation.findUnique({
      where: { id: evaluationId },
      select: { id: true, stage2Status: true }
    });
    if (!ev) throw new ApiError('Evaluation not found', 404, { code: 'NOT_FOUND' });
    if (ev.stage2Status !== 'AWAITING_ADMIN') {
      throw new ApiError('Evaluation is not awaiting admin review', 400, { code: 'NOT_AWAITING_ADMIN' });
    }
    await jobEvaluationsRepository.approveStage2Questions(evaluationId, adminUserId, false);
    return { ok: true };
  },

  /**
   * Admin denies Stage 2 question set and regenerates (re-enqueues Stage 2 generate job).
   */
  adminDenyAndRegenerateStage2Questions: async (evaluationId: string) => {
    const ev = await prisma.jobEvaluation.findUnique({
      where: { id: evaluationId },
      select: { id: true, stage2Status: true }
    });
    if (!ev) throw new ApiError('Evaluation not found', 404, { code: 'NOT_FOUND' });
    if (ev.stage2Status !== 'AWAITING_ADMIN') {
      throw new ApiError('Evaluation is not awaiting admin review', 400, { code: 'NOT_AWAITING_ADMIN' });
    }

    // Reset to PENDING so the generate worker runs again
    await prisma.$transaction([
      prisma.jobStage2Question.deleteMany({ where: { jobEvaluationId: evaluationId } }),
      prisma.jobEvaluation.update({
        where: { id: evaluationId },
        data: { stage2Status: 'PENDING' }
      })
    ]);

    // Re-enqueue
    await enqueueStage2Generate(evaluationId);

    return { ok: true };
  },

  /**
   * Admin views all evaluations awaiting Stage 2 question review.
   */
  adminListPendingReviews: async () => {
    const pending = await jobEvaluationsRepository.findPendingAdminReview();
    return {
      pendingReviews: pending.map((ev) => {
        const candidate = ev.jobApplication.candidate;
        const job = ev.jobApplication.jobPosting;
        return {
          evaluationId: ev.id,
          candidateName:
            candidate.individualProfile?.fullName ?? candidate.username ?? candidate.id,
          candidateEmail: candidate.email ?? '',
          jobTitle: job.title,
          organizationName: job.companyUser?.companyProfile?.companyName ?? '',
          stage2GeneratedAt: ev.updatedAt.toISOString(),
          questions: ev.stage2Questions.map((q) => ({
            id: q.id,
            order: q.order,
            questionText: q.questionText
          }))
        };
      })
    };
  },

  /**
   * Admin views the failed Stage 1 evaluations dashboard.
   */
  adminListFailedEvaluations: async () => {
    const failed = await jobEvaluationsRepository.findFailedStage1Evaluations();
    return {
      failedEvaluations: failed.map((ev) => ({
        evaluationId: ev.id,
        applicationId: ev.jobApplicationId,
        jobTitle: ev.jobApplication.jobPosting.title,
        candidateDisplayName:
          ev.jobApplication.candidate.individualProfile?.fullName ??
          ev.jobApplication.candidate.username ??
          ev.jobApplication.candidate.id,
        stage1RetryCount: ev.stage1RetryCount,
        stage1FailedAt: ev.stage1FailedAt?.toISOString() ?? null
      }))
    };
  },

  /**
   * Admin triggers a Stage 1 re-evaluation (resets status and re-enqueues).
   */
  adminRetryStage1: async (evaluationId: string) => {
    const ev = await prisma.jobEvaluation.findUnique({
      where: { id: evaluationId },
      select: { id: true, stage1Status: true, jobApplicationId: true }
    });
    if (!ev) throw new ApiError('Evaluation not found', 404, { code: 'NOT_FOUND' });
    if (ev.stage1Status !== 'FAILED') {
      throw new ApiError('Only failed Stage 1 evaluations can be retried', 400, { code: 'NOT_FAILED' });
    }

    await jobEvaluationsRepository.setStage1Pending(ev.id);
    await enqueueStage1Evaluation(ev.jobApplicationId);

    return { ok: true };
  },

  /**
   * Admin resolves a reschedule request.
   */
  adminResolveReschedule: async (
    requestId: string,
    adminUserId: string,
    approved: boolean,
    newWindowEnd?: string
  ) => {
    const request = await prisma.rescheduleRequest.findUnique({
      where: { id: requestId },
      include: { jobEvaluation: { select: { id: true, stage2Status: true } } }
    });
    if (!request) throw new ApiError('Request not found', 404, { code: 'NOT_FOUND' });
    if (request.status !== 'PENDING') {
      throw new ApiError('Request already resolved', 400, { code: 'ALREADY_RESOLVED' });
    }

    if (approved) {
      // Default to 24h from now if no explicit window end provided
      const windowEnd = newWindowEnd
        ? new Date(newWindowEnd)
        : new Date(Date.now() + 24 * 60 * 60 * 1000);
      if (Number.isNaN(windowEnd.getTime()) || windowEnd <= new Date()) {
        throw new ApiError('newWindowEnd must be a future date', 400, { code: 'INVALID_WINDOW_END' });
      }

      await prisma.$transaction([
        prisma.rescheduleRequest.update({
          where: { id: requestId },
          data: { status: 'APPROVED', adminId: adminUserId, resolvedAt: new Date(), newWindowEnd: windowEnd }
        }),
        prisma.jobEvaluation.update({
          where: { id: request.jobEvaluationId },
          data: {
            stage2Status: 'RESCHEDULED',
            stage2WindowEnd: windowEnd,
            stage2EnteredAt: null
          }
        })
      ]);
    } else {
      await prisma.rescheduleRequest.update({
        where: { id: requestId },
        data: { status: 'DENIED', adminId: adminUserId, resolvedAt: new Date() }
      });
    }

    return { ok: true, approved };
  },

  /**
   * Admin resolves a re-evaluation request.
   */
  adminResolveReEvaluation: async (requestId: string, adminUserId: string, approved: boolean) => {
    const request = await prisma.reEvaluationRequest.findUnique({
      where: { id: requestId },
      include: { jobEvaluation: { select: { id: true, stage1Status: true, jobApplicationId: true } } }
    });
    if (!request) throw new ApiError('Request not found', 404, { code: 'NOT_FOUND' });
    if (request.status !== 'PENDING') {
      throw new ApiError('Request already resolved', 400, { code: 'ALREADY_RESOLVED' });
    }

    if (approved) {
      await prisma.$transaction([
        prisma.reEvaluationRequest.update({
          where: { id: requestId },
          data: { status: 'APPROVED', adminId: adminUserId, resolvedAt: new Date() }
        })
      ]);

      // Reset and re-enqueue Stage 1
      await jobEvaluationsRepository.setStage1Pending(request.jobEvaluationId);
      await enqueueStage1Evaluation(request.jobEvaluation.jobApplicationId);
    } else {
      await prisma.reEvaluationRequest.update({
        where: { id: requestId },
        data: { status: 'DENIED', adminId: adminUserId, resolvedAt: new Date() }
      });
    }

    return { ok: true, approved };
  },

  /**
   * Admin gets all pending admin requests (reschedule + re-evaluation).
   */
  adminListAllRequests: async () => {
    const [reschedules, reEvaluations] = await Promise.all([
      prisma.rescheduleRequest.findMany({
        include: {
          candidate: { include: { individualProfile: true } },
          jobEvaluation: {
            include: {
              jobApplication: { include: { jobPosting: { select: { title: true } } } }
            }
          }
        },
        orderBy: { createdAt: 'desc' }
      }),
      prisma.reEvaluationRequest.findMany({
        include: {
          candidate: { include: { individualProfile: true } },
          jobEvaluation: {
            include: {
              jobApplication: { include: { jobPosting: { select: { title: true } } } }
            }
          }
        },
        orderBy: { createdAt: 'desc' }
      })
    ]);

    const toRequestItem = (
      r: (typeof reschedules[0]) | (typeof reEvaluations[0]),
      type: 'RESCHEDULE' | 'RE_EVALUATION'
    ) => {
      const candidate = r.candidate;
      return {
        id: r.id,
        type,
        status: r.status as 'PENDING' | 'APPROVED' | 'DENIED',
        reason: r.reason,
        createdAt: r.createdAt.toISOString(),
        evaluation: {
          id: r.jobEvaluationId,
          candidateName:
            candidate.individualProfile?.fullName ?? candidate.username ?? candidate.id,
          candidateEmail: candidate.email ?? '',
          jobTitle: r.jobEvaluation.jobApplication.jobPosting.title,
          organizationName: ''
        }
      };
    };

    const requests = [
      ...reschedules.map((r) => toRequestItem(r, 'RESCHEDULE')),
      ...reEvaluations.map((r) => toRequestItem(r, 'RE_EVALUATION'))
    ].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

    return { requests };
  }
};
