import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { validateRequest } from '../../src/middleware/validate-request.middleware';
import { errorMiddleware } from '../../src/middleware/error.middleware';

describe('validateRequest middleware', () => {
  it('attaches parsed body/params/query to req.validated', async () => {
    const app = express();

    app.use(express.json());

    const bodySchema = z.object({
      name: z.string().min(1),
      age: z.coerce.number().int().positive()
    });
    const paramsSchema = z.object({
      id: z.string().uuid()
    });
    const querySchema = z.object({
      limit: z.coerce.number().int().positive().max(100)
    });

    app.post(
      '/test/:id',
      validateRequest({ body: bodySchema, params: paramsSchema, query: querySchema }),
      (req, res) => {
        res.status(200).json({ validated: req.validated });
      }
    );
    app.use(errorMiddleware);

    const res = await request(app)
      .post('/test/550e8400-e29b-41d4-a716-446655440000')
      .query({ limit: '10' })
      .send({ name: 'Alice', age: '30' });

    expect(res.status).toBe(200);
    expect(res.body.validated).toMatchObject({
      body: { name: 'Alice', age: 30 },
      params: { id: '550e8400-e29b-41d4-a716-446655440000' },
      query: { limit: 10 }
    });
  });

  it('returns 400 with VALIDATION_ERROR for invalid body', async () => {
    const app = express();
    app.use(express.json());

    const bodySchema = z.object({
      name: z.string().min(1)
    });

    app.post(
      '/test',
      validateRequest({ body: bodySchema }),
      (req, res) => res.status(200).json({ validated: req.validated })
    );
    app.use(errorMiddleware);

    const res = await request(app).post('/test').send({ name: '' });
    expect(res.status).toBe(400);
    expect(res.body.error?.code).toBe('VALIDATION_ERROR');
    expect(res.body.error?.details).toEqual(expect.any(Array));
  });
});

