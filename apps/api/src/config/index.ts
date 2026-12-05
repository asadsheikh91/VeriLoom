import { env } from './env';

export const config = {
  env: env.NODE_ENV,
  port: env.PORT,
  corsOrigin: env.CORS_ORIGIN ?? '*',
  databaseUrl: env.DATABASE_URL,
  demoMode: env.DEMO_MODE,
  stage2AutoApprove: env.STAGE2_AUTO_APPROVE,
  github: { token: env.GITHUB_TOKEN },
  clerk: {
    secretKey: env.CLERK_SECRET_KEY ?? '',
    publishableKey: env.CLERK_PUBLISHABLE_KEY ?? ''
  },
  ai: {
    provider: env.AI_PROVIDER,
    openrouter: {
      apiKey: env.OPENROUTER_API_KEY,
      baseUrl: (env.OPENROUTER_BASE_URL ?? 'https://openrouter.ai/api/v1').replace(/\/$/, ''),
      model: env.OPENROUTER_MODEL ?? 'anthropic/claude-sonnet-4.5'
    },
    openai: {
      apiKey: env.OPENAI_API_KEY,
      model: env.OPENAI_MODEL ?? 'gpt-4.1-mini'
    },
    claude: {
      apiKey: env.ANTHROPIC_API_KEY,
      // claude-sonnet-4-5 is the best cost/performance for evaluation workloads.
      model: env.ANTHROPIC_MODEL ?? 'claude-sonnet-4-5'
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
  },
  storage: {
    /**
     * R2 config is non-null when all four R2_* vars are present (validated at startup).
     * When null, the app falls back to local disk storage under localUploadDir.
     */
    r2: env.R2_ACCOUNT_ID
      ? {
          accountId: env.R2_ACCOUNT_ID,
          accessKeyId: env.R2_ACCESS_KEY_ID!,
          secretAccessKey: env.R2_SECRET_ACCESS_KEY!,
          bucketName: env.R2_BUCKET_NAME!
        }
      : null,
    localUploadDir: env.LOCAL_UPLOAD_DIR ?? null
  }
} as const;

