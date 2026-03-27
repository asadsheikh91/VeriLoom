import { config as loadDotEnv } from 'dotenv';
import { resolve } from 'node:path';
import { z } from 'zod';

const cwdEnvPath = resolve(process.cwd(), '.env');
const rootEnvPath = resolve(process.cwd(), '..', '..', '.env');
loadDotEnv({ path: cwdEnvPath });
loadDotEnv({ path: rootEnvPath });

const baseEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().optional(),
  PORT_API: z.coerce.number().int().positive().optional(),
  DATABASE_URL: z.string().min(1),
  CLERK_SECRET_KEY: z.string().min(1),
  CLERK_PUBLISHABLE_KEY: z.string().min(1).optional(),
  CORS_ORIGIN: z.string().min(1).optional(),
  AI_PROVIDER: z.enum(['openai']).optional(),
  OPENAI_API_KEY: z.string().min(1).optional(),
  OPENAI_MODEL: z.string().min(1).optional(),
  BODY_LIMIT: z.string().min(1).optional()
}).superRefine((raw, ctx) => {
  if (raw.AI_PROVIDER === 'openai' && !raw.OPENAI_API_KEY) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['OPENAI_API_KEY'],
      message: 'OPENAI_API_KEY is required when AI_PROVIDER=openai'
    });
  }
}).transform((raw) => ({
  ...raw,
  PORT: raw.PORT ?? raw.PORT_API ?? 4000
}));

export type Env = z.infer<typeof baseEnvSchema>;

export const parseEnv = (input: NodeJS.ProcessEnv): Env => {
  const parsed = baseEnvSchema.safeParse(input);
  if (!parsed.success) {
    throw parsed.error;
  }
  return parsed.data;
};

export const env = parseEnv(process.env);