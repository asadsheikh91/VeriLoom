import type { UserRole } from '@prisma/client';
import { ApiError } from '../../errors/ApiError';
import { tracksRepository } from '../tracks/tracks.repository';
import { skillProfilesRepository } from './skill-profiles.repository';
import type { SkillProfileComputedMetrics, SkillProfileDto } from './skill-profiles.types';
import { deriveSkillVerifiedLevel } from '../../utils/skill-verification';

const computeMetricsFromEvaluations = (rows: Array<{
  updatedAt: Date;
  score: number | null;
  submission: { taskId: string };
}>): Omit<SkillProfileComputedMetrics, 'verifiedLevel'> => {
  // rows are already ordered by updatedAt desc; keep only the latest evaluation per taskId.
  const latestByTaskId = new Map<string, { evaluatedAt: Date; score: number }>();
  for (const r of rows) {
    if (r.score === null || r.score === undefined) continue;
    if (!latestByTaskId.has(r.submission.taskId)) {
      latestByTaskId.set(r.submission.taskId, { evaluatedAt: r.updatedAt, score: r.score });
    }
  }

  const distinct = [...latestByTaskId.values()];
  const completedTaskCount = distinct.length;
  const lastEvaluatedAt = distinct.reduce<Date | null>((max, r) => {
    if (!max) return r.evaluatedAt;
    return r.evaluatedAt.getTime() > max.getTime() ? r.evaluatedAt : max;
  }, null);

  if (!completedTaskCount) {
    return { completedTaskCount: 0, averageScore: null, lastEvaluatedAt: null };
  }

  const sum = distinct.reduce((acc, r) => acc + r.score, 0);
  const averageScore = Math.round((sum / completedTaskCount) * 100) / 100;
  return { completedTaskCount, averageScore, lastEvaluatedAt };
};

type SkillProfileRow = Awaited<ReturnType<typeof skillProfilesRepository.upsertByUserAndTrack>>;
type SkillProfileReadRow = Awaited<ReturnType<typeof skillProfilesRepository.findByUserAndTrack>>;

const toDto = (row: SkillProfileRow): SkillProfileDto => ({
  id: row.id,
  userId: row.userId,
  track: {
    id: row.track.id,
    title: row.track.title,
    slug: row.track.slug
  },
  verifiedLevel: row.verifiedLevel,
  averageScore: row.averageScore === null || row.averageScore === undefined ? null : Number(row.averageScore),
  completedTaskCount: row.completedTaskCount,
  lastEvaluatedAt: row.lastEvaluatedAt ? row.lastEvaluatedAt.toISOString() : null,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString()
});

const toDtoFromRead = (row: NonNullable<SkillProfileReadRow>): SkillProfileDto => ({
  id: row.id,
  userId: row.userId,
  track: {
    id: row.track.id,
    title: row.track.title,
    slug: row.track.slug
  },
  verifiedLevel: row.verifiedLevel,
  averageScore: row.averageScore === null || row.averageScore === undefined ? null : Number(row.averageScore),
  completedTaskCount: row.completedTaskCount,
  lastEvaluatedAt: row.lastEvaluatedAt ? row.lastEvaluatedAt.toISOString() : null,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString()
});

export const skillProfilesService = {
  /**
   * Recomputes metrics from completed evaluations and writes the result.
   * Called explicitly via POST /api/skill-profiles/refresh/:trackId.
   */
  refreshForUserAndTrack: async (
    userId: string,
    trackId: string
  ): Promise<{ profile: SkillProfileDto; metrics: SkillProfileComputedMetrics }> => {
    const track = await tracksRepository.findById(trackId);
    if (!track) throw new ApiError('Track not found', 404, { code: 'TRACK_NOT_FOUND' });

    const evalRows = await skillProfilesRepository.listCompletedEvaluationsForUserTrack(userId, trackId);
    const base = computeMetricsFromEvaluations(evalRows);
    const verifiedLevel = deriveSkillVerifiedLevel(base);

    const saved = await skillProfilesRepository.upsertByUserAndTrack({
      userId,
      trackId,
      verifiedLevel,
      averageScore: base.averageScore,
      completedTaskCount: base.completedTaskCount,
      lastEvaluatedAt: base.lastEvaluatedAt
    });

    return {
      profile: toDto(saved),
      metrics: {
        completedTaskCount: base.completedTaskCount,
        averageScore: base.averageScore,
        lastEvaluatedAt: base.lastEvaluatedAt,
        verifiedLevel
      }
    };
  },

  listMySkillProfiles: async (userId: string): Promise<SkillProfileDto[]> => {
    const rows = await skillProfilesRepository.listByUserId(userId);
    return rows.map(toDto);
  },

  /**
   * Pure read — returns the stored skill profile without touching the DB.
   * Returns null if the profile has not been computed yet (call POST /refresh to compute).
   * Called via GET /api/skill-profiles/me/:trackId.
   */
  getMySkillProfileForTrack: async (
    userId: string,
    trackId: string
  ): Promise<SkillProfileDto | null> => {
    const row = await skillProfilesRepository.findByUserAndTrack(userId, trackId);
    if (!row) return null;
    return toDtoFromRead(row);
  },

  refreshForAdmin: async (
    adminRole: UserRole,
    userId: string,
    trackId: string
  ): Promise<{ profile: SkillProfileDto; metrics: SkillProfileComputedMetrics }> => {
    if (adminRole !== 'ADMIN') throw new ApiError('Forbidden', 403, { code: 'FORBIDDEN' });
    return skillProfilesService.refreshForUserAndTrack(userId, trackId);
  }
};
