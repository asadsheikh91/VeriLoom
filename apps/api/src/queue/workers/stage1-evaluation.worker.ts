import type PgBoss from 'pg-boss';
import { prisma } from '../../db/prisma';
import { aiService } from '../../modules/ai/ai.service';
import { jobEvaluationsRepository } from '../../modules/job-evaluations/job-evaluations.repository';
import { logger } from '../../utils/logger';
import {
  JOB_NAMES,
  type Stage1EvaluatePayload,
  enqueueStage2Generate
} from '../queue';

const MAX_AUTO_APPROVE_THRESHOLD = 3; // review first 3 candidates manually per job posting

export const registerStage1Worker = (boss: PgBoss): void => {
  void boss.work<Stage1EvaluatePayload>(
    JOB_NAMES.STAGE1_EVALUATE,
    { teamSize: 5, teamConcurrency: 5 },
    async (job) => {
      const { jobApplicationId } = job.data;
      const log = logger.child({ jobApplicationId, pgBossJobId: job.id });

      log.info('Stage 1 evaluation started');

      // ── 1. Load evaluation record ──────────────────────────
      let evaluation = await jobEvaluationsRepository.findByApplicationId(jobApplicationId);

      if (!evaluation) {
        // Create one if it doesn't exist yet (defensive)
        evaluation = await jobEvaluationsRepository.createForApplication(jobApplicationId);
      }

      if (evaluation.stage1Status === 'COMPLETED') {
        log.info('Stage 1 already completed — skipping');
        return;
      }

      // ── 2. Mark as processing ──────────────────────────────
      await jobEvaluationsRepository.setStage1Processing(evaluation.id);

      // ── 3. Load all required data ──────────────────────────
      const application = await prisma.jobApplication.findUnique({
        where: { id: jobApplicationId },
        include: {
          jobPosting: {
            include: { assessmentQuestions: { orderBy: { order: 'asc' } } }
          },
          responseFiles: true
        }
      });

      if (!application) {
        log.error('Application not found — cannot evaluate');
        await jobEvaluationsRepository.setStage1Failed(evaluation.id);
        return;
      }

      const { jobPosting } = application;

      if (!jobPosting.assessmentQuestions.length) {
        log.error('Job has no assessment questions — cannot evaluate');
        await jobEvaluationsRepository.setStage1Failed(evaluation.id);
        return;
      }

      // ── 4. Call AI for Stage 1 scoring ────────────────────
      try {
        const provider = aiService.getJobEvalProvider();

        const result = await provider.scoreStage1({
          jobTitle: jobPosting.title,
          jobDescription: jobPosting.description,
          questions: jobPosting.assessmentQuestions.map((q) => ({
            questionId: q.id,
            order: q.order,
            questionText: q.questionText,
            maxMarks: q.maxMarks,
            scoringCriteria: q.scoringCriteria
          })),
          submission: {
            responseText: application.responseText,
            repoUrl: application.repoUrl,
            fileNames: application.responseFiles.map((f) => f.fileName)
          }
        });

        // ── 5. Persist scores ──────────────────────────────
        const stage1MaxScore = jobPosting.assessmentQuestions.reduce(
          (sum, q) => sum + q.maxMarks,
          0
        );
        const stage1Score = result.questionScores.reduce(
          (sum, qs) => sum + Number(qs.awardedMarks),
          0
        );

        await jobEvaluationsRepository.setStage1Completed(evaluation.id, {
          questionScores: result.questionScores.map((qs) => ({
            questionId: qs.questionId,
            awardedMarks: Number(qs.awardedMarks),
            maxMarks: qs.maxMarks,
            remark: qs.remark
          })),
          stage1Score,
          stage1MaxScore
        });

        log.info({ stage1Score, stage1MaxScore }, 'Stage 1 scoring complete');

        // ── 6. Enqueue Stage 2 question generation ─────────
        await enqueueStage2Generate(evaluation.id);
      } catch (err) {
        log.error({ err }, 'Stage 1 AI call failed');
        await jobEvaluationsRepository.incrementStage1Retry(evaluation.id);

        // Re-throw so pg-boss handles retry with backoff
        throw err;
      }
    }
  );

  // Handle exhausted jobs (all retries failed)
  void boss.onComplete(JOB_NAMES.STAGE1_EVALUATE, async (job) => {
    if (job.data.state === 'failed') {
      const payload = job.data.request?.data as Stage1EvaluatePayload | undefined;
      if (!payload?.jobApplicationId) return;

      const evaluation = await jobEvaluationsRepository.findByApplicationId(
        payload.jobApplicationId
      );
      if (evaluation && evaluation.stage1Status !== 'COMPLETED') {
        await jobEvaluationsRepository.setStage1Failed(evaluation.id);
        logger.warn(
          { jobApplicationId: payload.jobApplicationId },
          'Stage 1 evaluation failed after all retries — admin action required'
        );
      }
    }
  });
};
