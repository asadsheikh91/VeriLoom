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
  process.env.INTEGRATION_RUN_ID = 'tracks-tasks-submissions';
  process.env.INTEGRATION_MODULES = 'M3,M4';

  await import('./backend-modules.test');
} finally {
  try {
    if (lockFd) await lockFd.close();
  } finally {
    await fs.unlink(lockPath).catch(() => undefined);
  }
}

