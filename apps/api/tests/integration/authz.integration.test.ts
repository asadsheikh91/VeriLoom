import fs from 'fs/promises';
import os from 'os';
import path from 'path';

const lockPath = path.join(os.tmpdir(), 'skillproof-integration-import.lock');
let lockFd: fs.FileHandle | undefined;

while (true) {
  try {
    lockFd = await fs.open(lockPath, 'wx');
    break;
  } catch (e: any) {
    if (e?.code !== 'EEXIST') throw e;
    await new Promise((r) => setTimeout(r, 50));
  }
}

try {
  process.env.INTEGRATION_RUN_ID = 'authz';
  // M9 assertions depend on evaluationId/submissionId produced in M5.
  // M5 depends on submissions from M4, which depends on tasks/tracks from M3.
  process.env.INTEGRATION_MODULES = 'M3,M4,M5,M6,M7,M8,M9';

  await import('./backend-modules.test');
} finally {
  try {
    if (lockFd) await lockFd.close();
  } finally {
    await fs.unlink(lockPath).catch(() => undefined);
  }
}

