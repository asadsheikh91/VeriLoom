import { createApp } from './app';
import { config } from './config';
import { logger } from './utils/logger';
import { getSafeDbTarget } from './utils/db-target';

const port = config.port;

const app = createApp();

app.listen(port, () => {
  logger.info('SkillProof API listening', {
    port,
    env: config.env,
    dbTarget: getSafeDbTarget(config.databaseUrl)
  });
});

