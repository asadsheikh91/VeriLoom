import fs from 'fs';
import path from 'path';

type DebugPayload = {
  sessionId: 'e93278';
  runId: string;
  hypothesisId: string;
  location: string;
  message: string;
  data?: Record<string, unknown>;
  timestamp: number;
};

const endpoint = 'http://127.0.0.1:7489/ingest/afd9fabb-c487-4774-998a-6653fefe97df';

function tryAppendToFile(payload: DebugPayload) {
  const line = `${JSON.stringify(payload)}\n`;
  const candidates = [
    path.resolve(process.cwd(), 'debug-e93278.log'),
    path.resolve(process.cwd(), '..', '..', 'debug-e93278.log')
  ];
  for (const p of candidates) {
    try {
      fs.appendFileSync(p, line, { encoding: 'utf8' });
      return;
    } catch {
      // keep trying
    }
  }
}

export function debugLog(payload: Omit<DebugPayload, 'sessionId'>) {
  const full: DebugPayload = { sessionId: 'e93278', ...payload };

  try {
    // Prefer HTTP ingest when available.
    fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Debug-Session-Id': 'e93278' },
      body: JSON.stringify(full)
    }).catch(() => {
      tryAppendToFile(full);
    });
  } catch {
    tryAppendToFile(full);
  }
}

