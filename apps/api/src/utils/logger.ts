type LogMeta = Record<string, unknown>;

const redactMeta = (meta?: LogMeta) => {
  if (!meta) return undefined;
  const clone: LogMeta = { ...meta };
  for (const key of ['password', 'passwordHash', 'accessToken', 'refreshToken', 'authorization']) {
    if (key in clone) clone[key] = '[REDACTED]';
  }
  return clone;
};

const write = (level: 'info' | 'warn' | 'error' | 'debug', message: string, meta?: LogMeta) => {
  const ts = new Date().toISOString();
  const safeMeta = redactMeta(meta);
  const line = safeMeta ? `${ts} ${level.toUpperCase()} ${message} ${JSON.stringify(safeMeta)}` : `${ts} ${level.toUpperCase()} ${message}`;

  // eslint-disable-next-line no-console
  console[level === 'debug' ? 'log' : level](line);
};

export const logger = {
  info: (message: string, meta?: LogMeta) => write('info', message, meta),
  warn: (message: string, meta?: LogMeta) => write('warn', message, meta),
  error: (message: string, meta?: LogMeta) => write('error', message, meta),
  debug: (message: string, meta?: LogMeta) => {
    if (process.env.NODE_ENV !== 'production') write('debug', message, meta);
  }
};

