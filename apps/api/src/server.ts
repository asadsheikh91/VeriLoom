import { createApp } from './app';
import { config } from './config';
import { logger } from './utils/logger';
import { getSafeDbTarget } from './utils/db-target';

const port = config.port;

const app = createApp();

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

