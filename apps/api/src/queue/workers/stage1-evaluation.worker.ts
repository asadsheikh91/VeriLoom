import type PgBoss from 'pg-boss';
import { prisma } from '../../db/prisma';
import { config } from '../../config';
import type { RepoInput } from '../../modules/ai/job-evaluation.types';
import {
  checkApiUsage,
  findApiHosts,
  readGithubRepo,
  toEvidence
} from '../../modules/repo/github-repo.reader';
import { aiService } from '../../modules/ai/ai.service';
import { jobEvaluationsRepository } from '../../modules/job-evaluations/job-evaluations.repository';
import { logger } from '../../utils/logger';
import {
  JOB_NAMES,
  deadLetterQueue,
  type Stage1EvaluatePayload,
  enqueueStage2Generate
} from '../queue';

export const registerStage1Worker = (boss: PgBoss): void => {
  void boss.work<Stage1EvaluatePayload>(
    JOB_NAMES.STAGE1_EVALUATE,
    { pollingIntervalSeconds: 2 },
    async ([job]) => {
      if (!job) return;
      const { jobApplicationId } = job.data;
      const log = logger.child({ jobApplicationId, pgBossJobId: job.id });

      log.info('Stage 1 evaluation started');

      // ── 1. Load evaluation record (create one defensively if missing) ──
      const evaluation =
        (await jobEvaluationsRepository.findByApplicationId(jobApplicationId)) ??
        (await jobEvaluationsRepository.createForApplication(jobApplicationId));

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

      // ── 3b. Read the candidate's repository (never fatal: an unreadable repo is scored from the write-up) ──
      let repo: RepoInput | undefined;
      if (application.repoUrl) {
        const hosts = findApiHosts(jobPosting.instructions);
        try {
          const snapshot = await readGithubRepo(application.repoUrl, { token: config.github.token });
          const apiChecks = checkApiUsage(snapshot.files, hosts);
          repo = { snapshot, apiChecks, error: null };
          await jobEvaluationsRepository.setRepoEvidence(
            evaluation.id,
            toEvidence(application.repoUrl, snapshot, apiChecks, null)
          );
          log.info({ files: snapshot.files.length, branch: snapshot.branch }, 'Repository read');
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Unknown error';
          repo = { snapshot: null, apiChecks: [], error: message };
          await jobEvaluationsRepository.setRepoEvidence(
            evaluation.id,
            toEvidence(application.repoUrl, null, [], message)
          );
          log.warn({ reason: message }, 'Repository could not be read');
        }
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
            fileNames: application.responseFiles.map((f) => f.fileName),
            repo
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

  // Jobs that exhausted every retry arrive on the dead-letter queue.
  void boss.work<Stage1EvaluatePayload>(
    deadLetterQueue(JOB_NAMES.STAGE1_EVALUATE),
    { pollingIntervalSeconds: 5 },
    async ([job]) => {
      const jobApplicationId = job?.data.jobApplicationId;
      if (!jobApplicationId) return;

      const evaluation = await jobEvaluationsRepository.findByApplicationId(jobApplicationId);
      if (evaluation && evaluation.stage1Status !== 'COMPLETED') {
        await jobEvaluationsRepository.setStage1Failed(evaluation.id);
        logger.warn(
          { jobApplicationId },
          'Stage 1 evaluation failed after all retries — admin action required'
        );
      }
    }
  );
};
