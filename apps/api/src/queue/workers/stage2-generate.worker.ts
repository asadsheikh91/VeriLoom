import type PgBoss from 'pg-boss';
import { prisma } from '../../db/prisma';
import { config } from '../../config';
import { aiService } from '../../modules/ai/ai.service';
import { jobEvaluationsRepository } from '../../modules/job-evaluations/job-evaluations.repository';
import { logger } from '../../utils/logger';
import {
  JOB_NAMES,
  deadLetterQueue,
  type Stage2GeneratePayload
} from '../queue';

const STAGE2_QUESTIONS_COUNT = 5;
const MAX_AUTO_APPROVE_THRESHOLD = 3; // manually review first 3 per job posting, then auto-approve

export const registerStage2GenerateWorker = (boss: PgBoss): void => {
  void boss.work<Stage2GeneratePayload>(
    JOB_NAMES.STAGE2_GENERATE,
    { pollingIntervalSeconds: 2 },
    async ([job]) => {
      if (!job) return;
      const { jobEvaluationId } = job.data;
      const log = logger.child({ jobEvaluationId, pgBossJobId: job.id });

      log.info('Stage 2 question generation started');

      // ── 1. Load evaluation ─────────────────────────────────
      const evaluation = await jobEvaluationsRepository.findById(jobEvaluationId);

      if (!evaluation) {
        log.error('Evaluation not found — cannot generate Stage 2 questions');
        return;
      }

      if (evaluation.stage2Status !== 'PENDING') {
        log.info({ stage2Status: evaluation.stage2Status }, 'Stage 2 already past PENDING — skipping');
        return;
      }

      if (evaluation.stage1Status !== 'COMPLETED') {
        log.warn('Stage 1 not complete — cannot generate Stage 2 questions');
        return;
      }

      // ── 2. Gather input data ───────────────────────────────
      const { jobApplication } = evaluation;
      const { jobPosting } = jobApplication;

      const stage1Scores = evaluation.questionScores.map((qs) => ({
        questionText: qs.question.questionText,
        awardedMarks: Number(qs.awardedMarks),
        maxMarks: qs.maxMarks,
        remark: qs.remark
      }));

      const assessmentQuestions = jobPosting.assessmentQuestions.map((q) => ({
        questionText: q.questionText,
        maxMarks: q.maxMarks
      }));

      // ── 3. Call AI ─────────────────────────────────────────
      try {
        const provider = aiService.getJobEvalProvider();

        const result = await provider.generateStage2Questions({
          jobTitle: jobPosting.title,
          jobDescription: jobPosting.description,
          assessmentQuestions,
          candidateSubmission: {
            responseText: jobApplication.responseText,
            repoUrl: jobApplication.repoUrl
          },
          stage1Scores,
          questionCount: STAGE2_QUESTIONS_COUNT
        });

        // ── 4. Persist questions ───────────────────────────
        const questions = result.questions.map((q) => ({
          order: q.order,
          questionText: q.questionText,
          timeAllottedSecs: 300 // 5 minutes per question
        }));

        await jobEvaluationsRepository.setStage2AwaitingAdmin(jobEvaluationId, questions);

        log.info({ questionCount: questions.length }, 'Stage 2 questions generated — awaiting admin');

        // ── 5. Auto-approve if threshold exceeded ──────────
        const manuallyReviewedCount = await jobEvaluationsRepository.countManuallyReviewedForJob(
          jobPosting.id
        );

        if (config.stage2AutoApprove || manuallyReviewedCount >= MAX_AUTO_APPROVE_THRESHOLD) {
          // Find a system admin to use as the approver (or use null for auto-approve)
          const adminUser = await prisma.user.findFirst({ where: { role: 'ADMIN' } });
          const adminId = adminUser?.id ?? 'auto';

          await jobEvaluationsRepository.approveStage2Questions(
            jobEvaluationId,
            adminId,
            true // isAutoApprove
          );

          log.info(
            { manuallyReviewedCount, MAX_AUTO_APPROVE_THRESHOLD },
            'Stage 2 questions auto-approved — threshold exceeded'
          );
        }
      } catch (err) {
        log.error({ err }, 'Stage 2 question generation AI call failed');
        throw err; // re-throw so pg-boss handles retry with backoff
      }
    }
  );

  // Jobs that exhausted every retry arrive on the dead-letter queue.
  void boss.work<Stage2GeneratePayload>(
    deadLetterQueue(JOB_NAMES.STAGE2_GENERATE),
    { pollingIntervalSeconds: 5 },
    async ([job]) => {
      if (!job?.data.jobEvaluationId) return;
      logger.warn(
        { jobEvaluationId: job.data.jobEvaluationId },
        'Stage 2 question generation failed after all retries — evaluation stuck at PENDING'
      );
    }
  );
};
