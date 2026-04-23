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
  AI_PROVIDER: z.enum(['openai', 'claude']).optional(),
  OPENAI_API_KEY: z.string().min(1).optional(),
  OPENAI_MODEL: z.string().min(1).optional(),
  ANTHROPIC_API_KEY: z.string().min(1).optional(),
  ANTHROPIC_MODEL: z.string().min(1).optional(),
  BODY_LIMIT: z.string().min(1).optional(),
  // Cloudflare R2 — all four must be set together or all omitted (all-or-nothing)
  R2_ACCOUNT_ID: z.string().min(1).optional(),
  R2_ACCESS_KEY_ID: z.string().min(1).optional(),
  R2_SECRET_ACCESS_KEY: z.string().min(1).optional(),
  R2_BUCKET_NAME: z.string().min(1).optional(),
  LOCAL_UPLOAD_DIR: z.string().min(1).optional()
}).superRefine((raw, ctx) => {
  if (raw.AI_PROVIDER === 'openai' && !raw.OPENAI_API_KEY) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['OPENAI_API_KEY'],
      message: 'OPENAI_API_KEY is required when AI_PROVIDER=openai'
    });
  }
  if (raw.AI_PROVIDER === 'claude' && !raw.ANTHROPIC_API_KEY) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['ANTHROPIC_API_KEY'],
      message: 'ANTHROPIC_API_KEY is required when AI_PROVIDER=claude'
    });
  }
  // R2: all-or-nothing — partial config is always a misconfiguration
  const r2Keys = ['R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET_NAME'] as const;
  const r2Provided = r2Keys.filter((k) => Boolean(raw[k]));
  if (r2Provided.length > 0 && r2Provided.length < r2Keys.length) {
    const missing = r2Keys.filter((k) => !raw[k]);
    for (const key of missing) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [key],
        message: `${key} is required when any R2_* variable is set`
      });
    }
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