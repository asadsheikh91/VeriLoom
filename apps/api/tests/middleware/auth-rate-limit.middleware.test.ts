import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { createAuthRateLimit } from '../../src/middleware/auth-rate-limit.middleware';
import { errorMiddleware } from '../../src/middleware/error.middleware';

describe('authRateLimit middleware', () => {
  it('allows requests until max is reached', async () => {
    const limiter = createAuthRateLimit({ max: 2, windowMs: 60_000, skipInVitest: false });

    const app = express();
    app.post('/login', limiter, (_req, res) => res.status(200).json({ ok: true }));
    app.use(errorMiddleware);

    const agent = request(app);

    const res1 = await agent.post('/login');
    expect(res1.status).toBe(200);
    expect(res1.body.ok).toBe(true);

    const res2 = await agent.post('/login');
    expect(res2.status).toBe(200);
    expect(res2.body.ok).toBe(true);
  });

  it('blocks requests after max is exceeded', async () => {
    const limiter = createAuthRateLimit({ max: 2, windowMs: 60_000, skipInVitest: false });

    const app = express();
    app.post('/login', limiter, (_req, res) => res.status(200).json({ ok: true }));
    app.use(errorMiddleware);

    const agent = request(app);

    await agent.post('/login');
    await agent.post('/login');

    const res3 = await agent.post('/login');
    expect(res3.status).toBe(429);
    expect(res3.body.success).toBe(false);
    expect(res3.body.error?.code).toBe('RATE_LIMIT_EXCEEDED');
  });
});

