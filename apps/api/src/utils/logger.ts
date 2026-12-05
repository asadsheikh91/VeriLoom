type LogMeta = Record<string, unknown>;
type Level = 'info' | 'warn' | 'error' | 'debug';

const REDACTED_KEYS = ['password', 'passwordHash', 'accessToken', 'refreshToken', 'authorization'];

const redactMeta = (meta?: LogMeta) => {
  if (!meta) return undefined;
  const clone: LogMeta = { ...meta };
  for (const key of REDACTED_KEYS) {
    if (key in clone) clone[key] = '[REDACTED]';
  }
  return clone;
};

/** Error objects stringify to `{}` by default — keep name, message and stack. */
const jsonReplacer = (_key: string, value: unknown) => {
  if (value instanceof Error) return { name: value.name, message: value.message, stack: value.stack };
  if (typeof value === 'bigint') return value.toString();
  return value;
};

const write = (level: Level, message: string, meta?: LogMeta) => {
  const ts = new Date().toISOString();
  const safeMeta = redactMeta(meta);
  const line = safeMeta
    ? `${ts} ${level.toUpperCase()} ${message} ${JSON.stringify(safeMeta, jsonReplacer)}`
    : `${ts} ${level.toUpperCase()} ${message}`;

  // eslint-disable-next-line no-console
  console[level === 'debug' ? 'log' : level](line);
};

/** Accepts both `(message, meta?)` and the structured `(meta, message)` call style. */
export interface Logger {
  info(message: string, meta?: LogMeta): void;
  info(meta: LogMeta, message: string): void;
  warn(message: string, meta?: LogMeta): void;
  warn(meta: LogMeta, message: string): void;
  error(message: string, meta?: LogMeta): void;
  error(meta: LogMeta, message: string): void;
  debug(message: string, meta?: LogMeta): void;
  debug(meta: LogMeta, message: string): void;
  /** Returns a logger that adds `bindings` to every line. */
  child(bindings: LogMeta): Logger;
}

const createLogger = (bindings: LogMeta = {}): Logger => {
  const emit =
    (level: Level) =>
    (a: string | LogMeta, b?: string | LogMeta): void => {
      if (level === 'debug' && process.env.NODE_ENV === 'production') return;
      const message = typeof a === 'string' ? a : typeof b === 'string' ? b : '';
      const meta = typeof a === 'string' ? (typeof b === 'object' ? b : undefined) : a;
      const merged = { ...bindings, ...(meta ?? {}) };
      write(level, message, Object.keys(merged).length ? merged : undefined);
    };

  return {
    info: emit('info'),
    warn: emit('warn'),
    error: emit('error'),
    debug: emit('debug'),
    child: (extra) => createLogger({ ...bindings, ...extra })
  };
};

export const logger = createLogger();
