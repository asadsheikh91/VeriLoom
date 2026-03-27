import type { Request, RequestHandler } from 'express';
import type { z } from 'zod';

type AnyZodSchema = z.ZodTypeAny;

type InputSchemas = {
  body?: AnyZodSchema;
  params?: AnyZodSchema;
  query?: AnyZodSchema;
};

type ValidatedRequest<S extends InputSchemas> = Request<
  S['params'] extends AnyZodSchema ? z.output<S['params']> : Request['params'],
  Request['res'],
  S['body'] extends AnyZodSchema ? z.output<S['body']> : Request['body'],
  S['query'] extends AnyZodSchema ? z.output<S['query']> : Request['query']
> & {
  validated: {
    body?: S['body'] extends AnyZodSchema ? z.output<S['body']> : never;
    params?: S['params'] extends AnyZodSchema ? z.output<S['params']> : never;
    query?: S['query'] extends AnyZodSchema ? z.output<S['query']> : never;
  };
};

export const validateRequest = <S extends InputSchemas>(schemas: S): RequestHandler => {
  return (req, _res, next) => {
    try {
      const r = req as ValidatedRequest<S>;
      r.validated = r.validated ?? {};

      if (schemas.body) r.validated.body = schemas.body.parse(req.body) as never;
      if (schemas.params) r.validated.params = schemas.params.parse(req.params) as never;
      if (schemas.query) r.validated.query = schemas.query.parse(req.query) as never;

      next();
    } catch (err) {
      next(err);
    }
  };
};

export type { ValidatedRequest };

