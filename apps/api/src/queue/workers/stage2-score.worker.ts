import type PgBoss from 'pg-boss';
import { aiService } from '../../modules/ai/ai.service';
import { jobEvaluationsRepository } from '../../modules/job-evaluations/job-evaluations.repository';
import { logger } from '../../utils/logger';
import {
  JOB_NAMES,
  deadLetterQueue,
  type Stage2ScorePayload
} from '../queue';

export const registerStage2ScoreWorker = (boss: PgBoss): void => {
  void boss.work<Stage2ScorePayload>(
    JOB_NAMES.STAGE2_SCORE,
    { pollingIntervalSeconds: 2 },
    async ([job]) => {
      if (!job) return;
      const { jobEvaluationId } = job.data;
      const log = logger.child({ jobEvaluationId, pgBossJobId: job.id });

      log.info('Stage 2 scoring started');

      // ── 1. Load evaluation ─────────────────────────────────
      const evaluation = await jobEvaluationsRepository.findById(jobEvaluationId);

      if (!evaluation) {
        log.error('Evaluation not found — cannot score Stage 2');
        return;
      }

      if (evaluation.stage2Status !== 'COMPLETED') {
        log.warn({ stage2Status: evaluation.stage2Status }, 'Stage 2 not completed — cannot score');
        return;
      }

      // Check if already scored (finalScore set)
      if (evaluation.finalScore !== null) {
        log.info('Stage 2 already scored — skipping');
        return;
      }

      const { jobApplication } = evaluation;
      const { jobPosting } = jobApplication;

      // ── 2. Load questions + answers ────────────────────────
      const questionsAndAnswers = evaluation.stage2Questions.map((q) => ({
        questionId: q.id,
        questionText: q.questionText,
        answerText: q.answer?.answerText ?? null,
        skipped: q.answer?.skipped ?? true,
        timeSpentSeconds: q.answer?.timeSpentSeconds ?? 0,
        maxMarks: 100 / evaluation.stage2Questions.length // equal weight per question
      }));

      if (questionsAndAnswers.length === 0) {
        log.error('No Stage 2 questions found — cannot score');
        return;
      }

      // ── 3. Build context summary for AI ───────────────────
      const stage1Summary = evaluation.questionScores
        .map((qs) => `${qs.question.questionText}: ${Number(qs.awardedMarks)}/${qs.maxMarks} marks`)
        .join('; ');

      // ── 4. Call AI ─────────────────────────────────────────
      try {
        const provider = aiService.getJobEvalProvider();

        const result = await provider.scoreStage2Answers({
          jobTitle: jobPosting.title,
          candidateSubmissionSummary: `Stage 1 scores — ${stage1Summary}. Response text: ${
            jobApplication.responseText?.slice(0, 500) ?? '(none)'
          }`,
          questionsAndAnswers
        });

        // ── 5. Persist per-answer scores ────────────────────
        await jobEvaluationsRepository.setStage2Scores(
          jobEvaluationId,
          result.answerScores.map((s) => ({
            questionId: s.questionId,
            awardedMarks: Math.min(s.awardedMarks, s.maxMarks),
            maxMarks: s.maxMarks,
            remark: s.remark
          }))
        );

        // ── 6. Compute totals ──────────────────────────────
        const stage2MaxScore = 100; // stage 2 is always out of 100 points
        const stage2Score = result.answerScores.reduce(
          (sum, s) => sum + Math.min(s.awardedMarks, s.maxMarks),
          0
        );

        const stage1Score = Number(evaluation.stage1Score ?? 0);
        const stage1MaxScore = evaluation.stage1MaxScore ?? 1;

        // Each stage contributes 50% of the final score
        const stage1Pct = stage1MaxScore > 0 ? stage1Score / stage1MaxScore : 0;
        const stage2Pct = stage2MaxScore > 0 ? stage2Score / stage2MaxScore : 0;
        const finalScore = Math.round((stage1Pct * 50 + stage2Pct * 50) * 100) / 100;

        await jobEvaluationsRepository.updateStage2ScoreTotals(jobEvaluationId, {
          stage2Score,
          stage2MaxScore,
          finalScore
        });

        log.info(
          { stage2Score, stage2MaxScore, stage1Score, stage1MaxScore, finalScore },
          'Stage 2 scoring complete'
        );
      } catch (err) {
        log.error({ err }, 'Stage 2 AI scoring call failed');
        throw err; // re-throw so pg-boss handles retry with backoff
      }
    }
  );

  // Jobs that exhausted every retry arrive on the dead-letter queue.
  void boss.work<Stage2ScorePayload>(
    deadLetterQueue(JOB_NAMES.STAGE2_SCORE),
    { pollingIntervalSeconds: 5 },
    async ([job]) => {
      if (!job?.data.jobEvaluationId) return;
      logger.warn(
        { jobEvaluationId: job.data.jobEvaluationId },
        'Stage 2 scoring failed after all retries — admin action required'
      );
    }
  );
};
