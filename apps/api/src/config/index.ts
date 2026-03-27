import { env } from './env';

export const config = {
  env: env.NODE_ENV,
  port: env.PORT,
  corsOrigin: env.CORS_ORIGIN ?? '*',
  databaseUrl: env.DATABASE_URL,
  clerk: {
    secretKey: env.CLERK_SECRET_KEY,
    publishableKey: env.CLERK_PUBLISHABLE_KEY ?? ''
  },
  ai: {
    provider: env.AI_PROVIDER,
    openai: {
      apiKey: env.OPENAI_API_KEY,
      model: env.OPENAI_MODEL ?? 'gpt-4.1-mini'
    }
  },
  api: {
    basePath: '/api',
    v1Path: '/api/v1'
  },
  bodyLimit: env.BODY_LIMIT ?? '256kb',
  rateLimit: {
    auth: {
      windowMs: 15 * 60 * 1000,
      max: 20,
      message: 'Too many attempts'
    }
  }
} as const;

