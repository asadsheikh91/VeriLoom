import { rateLimit } from 'express-rate-limit';
import { config } from '../config';
import { fail } from '../utils/responses';
import type { Request, Response } from 'express';

type AuthRateLimitOverrides = {
  max?: number;
  windowMs?: number;
  /**
   * Default keeps the historical behavior: in Vitest, the limiter is skipped to
   * avoid flaky suites that issue many requests.
   *
   * Middleware unit tests can set this to `false` to exercise real rate limiting.
   */
  skipInVitest?: boolean;
};

export const createAuthRateLimit = (overrides: AuthRateLimitOverrides = {}) => {
  const { windowMs, max, message } = config.rateLimit.auth;

  return rateLimit({
    windowMs: overrides.windowMs ?? windowMs,
    max: overrides.max ?? max,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => process.env.VITEST === 'true' && overrides.skipInVitest !== false,
    handler: (_req: Request, res: Response) => {
      fail(res, 429, message, { code: 'RATE_LIMIT_EXCEEDED' });
    }
  });
};

export const authRateLimit = createAuthRateLimit();
