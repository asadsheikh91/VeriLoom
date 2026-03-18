import type { SkillVerificationLevel } from '@prisma/client';

export const deriveSkillVerifiedLevel = (metrics: {
  completedTaskCount: number;
  averageScore: number | null;
}): SkillVerificationLevel => {
  const count = metrics.completedTaskCount;
  const avg = metrics.averageScore;

  if (count <= 0 || avg === null) return 'UNVERIFIED';
  if (count >= 5 && avg >= 85) return 'ADVANCED';
  if (count >= 3 && avg >= 70) return 'INTERMEDIATE';
  if (count >= 1 && avg >= 55) return 'BEGINNER';
  return 'UNVERIFIED';
};

