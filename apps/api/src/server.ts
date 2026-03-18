import { createApp } from './app';
import { config } from './config';
import { logger } from './utils/logger';
import { debugLog } from './utils/debug-log';

const port = config.port;

const app = createApp();

app.listen(port, () => {
  logger.info(`SkillProof API listening on port ${port}`, { env: config.env });
  // #region agent log
  debugLog({
    runId: 'pre-fix',
    hypothesisId: 'H_STARTUP',
    location: 'src/server.ts:13',
    message: 'API server started listening',
    data: { port, env: config.env },
    timestamp: Date.now()
  });
  // #endregion agent log
});

