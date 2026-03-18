import type { SkillVerificationLevel } from '@prisma/client';

export type SkillProfileTrackSummaryDto = {
  id: string;
  title: string;
  slug: string;
};

export type SkillProfileDto = {
  id: string;
  userId: string;
  track: SkillProfileTrackSummaryDto;
  verifiedLevel: SkillVerificationLevel;
  averageScore: number | null;
  completedTaskCount: number;
  lastEvaluatedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type SkillProfileComputedMetrics = {
  completedTaskCount: number;
  averageScore: number | null;
  lastEvaluatedAt: Date | null;
  verifiedLevel: SkillVerificationLevel;
};

