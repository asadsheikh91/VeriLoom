import { z } from 'zod';

const optionalString = (max: number) => z.string().max(max).optional();

export const createIndividualProfileBodySchema = z.object({
  fullName: z.string().min(1, 'fullName is required').max(500),
  headline: optionalString(500),
  bio: optionalString(5000),
  githubUrl: optionalString(2000),
  portfolioUrl: optionalString(2000),
  linkedinUrl: optionalString(2000)
});

/**
 * fullName is intentionally excluded — it is locked after onboarding to
 * prevent identity manipulation. Only supplementary fields are editable.
 */
export const updateIndividualProfileBodySchema = z.object({
  headline: optionalString(500),
  bio: optionalString(5000),
  githubUrl: optionalString(2000),
  portfolioUrl: optionalString(2000),
  linkedinUrl: optionalString(2000)
});

export const createCompanyProfileBodySchema = z.object({
  companyName: z.string().min(1, 'companyName is required').max(500),
  website: optionalString(2000),
  industry: optionalString(200),
  description: optionalString(5000)
});

/**
 * companyName is intentionally excluded — it is locked after onboarding to
 * prevent identity manipulation. Only supplementary fields are editable.
 */
export const updateCompanyProfileBodySchema = z.object({
  website: optionalString(2000),
  industry: optionalString(200),
  description: optionalString(5000)
});

export type CreateIndividualProfileBody = z.infer<typeof createIndividualProfileBodySchema>;
export type UpdateIndividualProfileBody = z.infer<typeof updateIndividualProfileBodySchema>;
export type CreateCompanyProfileBody = z.infer<typeof createCompanyProfileBodySchema>;
export type UpdateCompanyProfileBody = z.infer<typeof updateCompanyProfileBodySchema>;
