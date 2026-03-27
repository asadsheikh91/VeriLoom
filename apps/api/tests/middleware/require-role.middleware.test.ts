import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { requireRole } from '../../src/middleware/require-role.middleware';
import { errorMiddleware } from '../../src/middleware/error.middleware';

describe('requireRole middleware', () => {
  it('denies when req.localAuth is missing', async () => {
    const app = express();

    app.get('/role', requireRole('ADMIN'), (_req, res) => {
      res.status(200).json({ ok: true });
    });
    app.use(errorMiddleware);

    const res = await request(app).get('/role');
    expect(res.status).toBe(403);
    expect(res.body.error?.code).toBe('FORBIDDEN');
  });

  it('allows when role is in allowed roles', async () => {
    const app = express();

    app.get(
      '/role',
      (req, _res, next) => {
        req.localAuth = { userId: 'u1', clerkUserId: 'c1', role: 'ADMIN', roleResolved: true };
        next();
      },
      requireRole('ADMIN'),
      (_req, res) => res.status(200).json({ ok: true })
    );
    app.use(errorMiddleware);

    const res = await request(app).get('/role');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });

  it('denies when role is not allowed', async () => {
    const app = express();

    app.get(
      '/role',
      (req, _res, next) => {
        req.localAuth = { userId: 'u1', clerkUserId: 'c1', role: 'INDIVIDUAL', roleResolved: true };
        next();
      },
      requireRole('ADMIN'),
      (_req, res) => res.status(200).json({ ok: true })
    );
    app.use(errorMiddleware);

    const res = await request(app).get('/role');
    expect(res.status).toBe(403);
    expect(res.body.error?.code).toBe('FORBIDDEN');
  });
});

