import { createApp } from './app';
import { config } from './config';
import { logger } from './utils/logger';
import { getSafeDbTarget } from './utils/db-target';
import { initQueue, stopQueue } from './queue/queue';
import { registerStage1Worker } from './queue/workers/stage1-evaluation.worker';
import { registerStage2GenerateWorker } from './queue/workers/stage2-generate.worker';
import { registerStage2ScoreWorker } from './queue/workers/stage2-score.worker';

const port = config.port;

const app = createApp();

async function start() {
  // ── 1. Boot HTTP server ──────────────────────────────────────
  const server = app.listen(port, () => {
    logger.info('VeriLoom API listening', {
      port,
      env: config.env,
      dbTarget: getSafeDbTarget(config.databaseUrl)
    });
  });

  server.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      logger.error(`Port ${port} is in use. Kill the process and retry.`);
      process.exit(1);
    }
    logger.error('Server listen error', { err });
    process.exit(1);
  });

  // ── 2. Initialise job queue ──────────────────────────────────
  try {
    const boss = await initQueue(config.databaseUrl);

    // Register workers
    registerStage1Worker(boss);
    registerStage2GenerateWorker(boss);
    registerStage2ScoreWorker(boss);

    logger.info('Job queue workers registered');
  } catch (err) {
    logger.error({ err }, 'Failed to initialise job queue — evaluation pipeline will not run');
    // Don't exit — the API is still useful without the queue (read-only ops work fine).
  }

  // ── 3. Graceful shutdown ─────────────────────────────────────
  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Shutdown signal received');

    server.close(async () => {
      logger.info('HTTP server closed');

      try {
        await stopQueue();
        logger.info('Job queue stopped');
      } catch (err) {
        logger.error({ err }, 'Error stopping job queue');
      }

      process.exit(0);
    });

    // Force exit if graceful shutdown takes too long
    setTimeout(() => {
      logger.warn('Forced shutdown after timeout');
      process.exit(1);
    }, 30_000);
  };

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
}

void start();
