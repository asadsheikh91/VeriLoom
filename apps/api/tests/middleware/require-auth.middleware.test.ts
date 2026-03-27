import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { signTestJwt } from '../helpers/test-jwt';

import { requireAuth } from '../../src/middleware/require-auth.middleware';
import { errorMiddleware } from '../../src/middleware/error.middleware';

describe('requireAuth middleware', () => {
  const makeApp = () => {
    const app = express();
    app.get('/protected', requireAuth, (req, res) => {
      res.status(200).json({ localAuth: req.localAuth });
    });
    app.use(errorMiddleware);
    return app;
  };

  it('returns 401 UNAUTHORIZED when missing Authorization header', async () => {
    const app = makeApp();

    const res = await request(app).get('/protected');
    expect(res.status).toBe(401);
    expect(res.body.error?.code).toBe('UNAUTHORIZED');
  });

  it('returns 401 UNAUTHORIZED for malformed Authorization header', async () => {
    const app = makeApp();

    const res = await request(app).get('/protected').set('Authorization', 'not-a-bearer-token');
    expect(res.status).toBe(401);
    expect(res.body.error?.code).toBe('UNAUTHORIZED');
  });

  it('returns 401 UNAUTHORIZED for invalid token signature', async () => {
    const app = makeApp();

    const token = signTestJwt({ sub: 'u1', role: 'INDIVIDUAL' }, 'wrong-secret');
    const res = await request(app).get('/protected').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(401);
    expect(res.body.error?.code).toBe('UNAUTHORIZED');
  });

  it('returns 401 UNAUTHORIZED for expired token', async () => {
    const app = makeApp();

    const token = signTestJwt(
      { sub: 'u1', role: 'INDIVIDUAL', exp: Math.floor(Date.now() / 1000) - 60 },
      process.env.JWT_SECRET!
    );

    const res = await request(app).get('/protected').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(401);
    expect(res.body.error?.code).toBe('UNAUTHORIZED');
  });

  it('sets req.localAuth and returns 200 for a valid token', async () => {
    const app = makeApp();

    const token = signTestJwt(
      { sub: 'u1', role: 'ADMIN', exp: Math.floor(Date.now() / 1000) + 3600 },
      process.env.JWT_SECRET!
    );

    const res = await request(app).get('/protected').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.localAuth).toMatchObject({
      userId: 'u1',
      clerkUserId: 'clerk:u1',
      role: 'ADMIN',
      roleResolved: true
    });
  });
});

