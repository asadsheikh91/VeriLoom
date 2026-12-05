import PgBoss from 'pg-boss';
import { logger } from '../utils/logger';

let boss: PgBoss | null = null;

// pg-boss v10 queue names allow letters, digits, `_`, `-`, `.` (no colons).
export const JOB_NAMES = {
  STAGE1_EVALUATE: 'job-evaluation-stage1',
  STAGE2_GENERATE: 'job-evaluation-stage2-generate',
  STAGE2_SCORE:    'job-evaluation-stage2-score'
} as const;

/** Jobs land here once every retry is exhausted (pg-boss v10 replaced `onComplete` with dead-letter queues). */
export const deadLetterQueue = (name: string): string => `${name}-dead`;

export type Stage1EvaluatePayload  = { jobApplicationId: string };
export type Stage2GeneratePayload  = { jobEvaluationId: string };
export type Stage2ScorePayload     = { jobEvaluationId: string };

/** Returns the pg-boss instance. Throws if not yet initialised. */
export const getQueue = (): PgBoss => {
  if (!boss) throw new Error('Queue not initialised — call initQueue() first');
  return boss;
};

/**
 * Initialise pg-boss and return the instance.
 * Call once from server.ts on startup.
 */
export const initQueue = async (connectionString: string): Promise<PgBoss> => {
  boss = new PgBoss({
    connectionString,
    // Retain completed jobs for 7 days for audit purposes
    deleteAfterDays: 7,
    // Keep failed jobs indefinitely until manually purged
    archiveFailedAfterSeconds: 60 * 60 * 24 * 30 // 30 days
  });

  boss.on('error', (err: unknown) => {
    logger.error({ err }, 'pg-boss error');
  });

  await boss.start();

  // v10 requires queues to exist before send()/work(). createQueue is a no-op if it already exists.
  for (const name of Object.values(JOB_NAMES)) {
    await boss.createQueue(deadLetterQueue(name));
    await boss.createQueue(name, {
      name,
      deadLetter: deadLetterQueue(name),
      retryLimit: 5,
      retryDelay: 10,
      retryBackoff: true
    });
  }

  logger.info('Queue (pg-boss) started');
  return boss;
};

/**
 * Gracefully stop the queue. Call from SIGTERM/SIGINT handlers.
 */
export const stopQueue = async (): Promise<void> => {
  if (!boss) return;
  await boss.stop();
  boss = null;
  logger.info('Queue (pg-boss) stopped');
};

/**
 * Enqueue a Stage 1 evaluation job.
 * Runs immediately after a candidate submits their task.
 */
export const enqueueStage1Evaluation = async (
  jobApplicationId: string
): Promise<void> => {
  const q = getQueue();
  await q.send(JOB_NAMES.STAGE1_EVALUATE, { jobApplicationId } satisfies Stage1EvaluatePayload, {
    retryLimit: 5,
    retryDelay: 10,  // seconds between retries (exponential backoff applied by pg-boss)
    retryBackoff: true,
    expireInHours: 2
  });
};

/**
 * Enqueue Stage 2 question generation.
 * Runs after Stage 1 scoring completes successfully.
 */
export const enqueueStage2Generate = async (
  jobEvaluationId: string
): Promise<void> => {
  const q = getQueue();
  await q.send(JOB_NAMES.STAGE2_GENERATE, { jobEvaluationId } satisfies Stage2GeneratePayload, {
    retryLimit: 5,
    retryDelay: 30,
    retryBackoff: true,
    expireInHours: 2
  });
};

/**
 * Enqueue Stage 2 answer scoring.
 * Runs after the candidate completes the proctored window.
 */
export const enqueueStage2Score = async (
  jobEvaluationId: string
): Promise<void> => {
  const q = getQueue();
  await q.send(JOB_NAMES.STAGE2_SCORE, { jobEvaluationId } satisfies Stage2ScorePayload, {
    retryLimit: 5,
    retryDelay: 30,
    retryBackoff: true,
    expireInHours: 4
  });
};
