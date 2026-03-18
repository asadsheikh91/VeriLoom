import { config as loadDotEnv } from 'dotenv';
import { z } from 'zod';

loadDotEnv();

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().optional(),
    PORT_API: z.coerce.number().int().positive().optional(),
    DATABASE_URL: z.string().min(1),
    JWT_SECRET: z.string().min(1),
    JWT_EXPIRES_IN: z.string().min(1).default('1d'),
    CORS_ORIGIN: z.string().min(1).optional(),

    // AI provider configuration (Phase 1.8B)
    AI_PROVIDER: z.enum(['openai']).optional(),
    OPENAI_API_KEY: z.string().min(1).optional(),
    OPENAI_MODEL: z.string().min(1).optional()
  })
  .transform((raw) => ({
    ...raw,
    PORT: raw.PORT ?? raw.PORT_API ?? 4000
  }));

export type Env = z.infer<typeof envSchema>;

export const env: Env = envSchema.parse(process.env);

