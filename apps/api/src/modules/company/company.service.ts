import type { SkillVerificationLevel } from '@prisma/client';
import { ApiError } from '../../errors/ApiError';
import { tracksRepository } from '../tracks/tracks.repository';
import { companyRepository } from './company.repository';
import type { ListCandidatesQuery, CompareCandidatesQuery } from './company.validation';
import { deriveSkillVerifiedLevel } from '../../utils/skill-verification';

type CandidateListItem = {
  user: {
    id: string;
    clerkUserId: string;
    username: string | null;
    fullName: string | null;
    headline: string | null;
    githubUrl: string | null;
    portfolioUrl: string | null;
    linkedinUrl: string | null;
  };
  track: { id: string; title: string; slug: string };
  verifiedLevel: SkillVerificationLevel;
  averageScore: number | null;
  completedTaskCount: number;
  lastEvaluatedAt: string | null;
};

type ComparisonCandidateItem = {
  userId: string;
  track: { id: string; title: string; slug: string };
  verifiedLevel: SkillVerificationLevel;
  averageScore: number | null;
  completedTaskCount: number;
  lastEvaluatedAt: string | null;
  source: 'skill_profile' | 'computed_from_evaluations';
};

type EvalRow = Awaited<ReturnType<typeof companyRepository.listCompletedEvaluationsForCandidate>>[number];
type TrackSummary = EvalRow['submission']['task']['track'];

const computePerUserTrackMetrics = (rows: Array<{
  updatedAt: Date;
  score: number | null;
  submission: { userId: string; taskId: string };
}>) => {
  // rows are ordered by updatedAt desc; pick the latest per (userId, taskId).
  const latest = new Map<string, { evaluatedAt: Date; score: number }>();
  for (const r of rows) {
    if (r.score === null || r.score === undefined) continue;
    const key = `${r.submission.userId}:${r.submission.taskId}`;
    if (!latest.has(key)) latest.set(key, { evaluatedAt: r.updatedAt, score: r.score });
  }

  const grouped = new Map<
    string,
    { completedTaskCount: number; sum: number; lastEvaluatedAt: Date | null }
  >();
  for (const [key, v] of latest.entries()) {
    const userId = key.split(':')[0]!;
    const g = grouped.get(userId) ?? { completedTaskCount: 0, sum: 0, lastEvaluatedAt: null };
    g.completedTaskCount += 1;
    g.sum += v.score;
    g.lastEvaluatedAt =
      !g.lastEvaluatedAt || v.evaluatedAt.getTime() > g.lastEvaluatedAt.getTime()
        ? v.evaluatedAt
        : g.lastEvaluatedAt;
    grouped.set(userId, g);
  }

  const result = new Map<
    string,
    {
      completedTaskCount: number;
      averageScore: number | null;
      lastEvaluatedAt: Date | null;
      verifiedLevel: SkillVerificationLevel;
    }
  >();
  for (const [userId, g] of grouped.entries()) {
    const avg = g.completedTaskCount ? Math.round((g.sum / g.completedTaskCount) * 100) / 100 : null;
    const verifiedLevel = deriveSkillVerifiedLevel({ completedTaskCount: g.completedTaskCount, averageScore: avg });
    result.set(userId, {
      completedTaskCount: g.completedTaskCount,
      averageScore: avg,
      lastEvaluatedAt: g.lastEvaluatedAt,
      verifiedLevel
    });
  }
  return result;
};

export const companyService = {
  listCandidates: async (query: ListCandidatesQuery) => {
    const profiles = await companyRepository.listCandidateProfiles({
      trackId: query.trackId,
      verifiedLevel: query.verifiedLevel,
      minScore: query.minScore
    });

    // Only include INDIVIDUAL candidates, and ensure user is unique in the response.
    const seen = new Set<string>();
    const out: CandidateListItem[] = [];
    for (const p of profiles) {
      if (p.user.role !== 'INDIVIDUAL') continue;
      if (seen.has(p.userId)) continue;
      seen.add(p.userId);
      out.push({
        user: {
          id: p.user.id,
          clerkUserId: p.user.clerkUserId,
          username: p.user.username,
          fullName: p.user.individualProfile?.fullName ?? null,
          headline: p.user.individualProfile?.headline ?? null,
          githubUrl: p.user.individualProfile?.githubUrl ?? null,
          portfolioUrl: p.user.individualProfile?.portfolioUrl ?? null,
          linkedinUrl: p.user.individualProfile?.linkedinUrl ?? null
        },
        track: { id: p.track.id, title: p.track.title, slug: p.track.slug },
        verifiedLevel: p.verifiedLevel,
        averageScore: p.averageScore === null || p.averageScore === undefined ? null : Number(p.averageScore),
        completedTaskCount: p.completedTaskCount,
        lastEvaluatedAt: p.lastEvaluatedAt ? p.lastEvaluatedAt.toISOString() : null
      });
    }

    return { candidates: out, count: out.length };
  },

  getCandidateDetail: async (userId: string) => {
    const user = await companyRepository.findCandidateUserWithProfiles(userId);
    if (!user || user.role !== 'INDIVIDUAL') {
      throw new ApiError('Candidate not found', 404, { code: 'NOT_FOUND' });
    }

    const evals = await companyRepository.listCompletedEvaluationsForCandidate(userId);
    if (!evals.length) {
      // Enforce: only candidates with evaluated work should be visible.
      throw new ApiError('Candidate not found', 404, { code: 'NOT_FOUND' });
    }

    const perTrack = new Map<
      string,
      { track: TrackSummary; completedTaskCount: number; sum: number; avg: number | null; lastEvaluatedAt: Date | null }
    >();
    const latestByTask = new Map<string, { score: number; updatedAt: Date; trackId: string }>();
    for (const e of evals) {
      const taskId = e.submission.task.id;
      if (!latestByTask.has(taskId)) {
        latestByTask.set(taskId, {
          score: e.score as number,
          updatedAt: e.updatedAt,
          trackId: e.submission.task.track.id
        });
      }
    }
    for (const [taskId, v] of latestByTask.entries()) {
      void taskId;
      const trackId = v.trackId;
      const track = evals.find((e) => e.submission.task.track.id === trackId)?.submission.task.track;
      if (!track) continue;
      const g =
        perTrack.get(trackId) ?? { track, completedTaskCount: 0, sum: 0, avg: null, lastEvaluatedAt: null };
      g.completedTaskCount += 1;
      g.sum += v.score;
      g.lastEvaluatedAt =
        !g.lastEvaluatedAt || v.updatedAt.getTime() > g.lastEvaluatedAt.getTime() ? v.updatedAt : g.lastEvaluatedAt;
      perTrack.set(trackId, g);
    }
    for (const g of perTrack.values()) {
      g.avg = g.completedTaskCount ? Math.round((g.sum / g.completedTaskCount) * 100) / 100 : null;
    }

    return {
      candidate: {
        id: user.id,
        clerkUserId: user.clerkUserId,
        username: user.username,
        profile: user.individualProfile
          ? {
              fullName: user.individualProfile.fullName,
              headline: user.individualProfile.headline,
              bio: user.individualProfile.bio,
              githubUrl: user.individualProfile.githubUrl,
              portfolioUrl: user.individualProfile.portfolioUrl,
              linkedinUrl: user.individualProfile.linkedinUrl
            }
          : null
      },
      skillProfiles: user.skillProfiles.map((p) => ({
        track: { id: p.track.id, title: p.track.title, slug: p.track.slug },
        verifiedLevel: p.verifiedLevel,
        averageScore: p.averageScore === null || p.averageScore === undefined ? null : Number(p.averageScore),
        completedTaskCount: p.completedTaskCount,
        lastEvaluatedAt: p.lastEvaluatedAt ? p.lastEvaluatedAt.toISOString() : null,
        updatedAt: p.updatedAt.toISOString()
      })),
      evaluatedSubmissionsSummary: {
        totalEvaluatedTasks: latestByTask.size,
        perTrack: [...perTrack.values()].map((g) => ({
          track: { id: g.track.id, title: g.track.title, slug: g.track.slug },
          completedTaskCount: g.completedTaskCount,
          averageScore: g.avg,
          lastEvaluatedAt: g.lastEvaluatedAt ? g.lastEvaluatedAt.toISOString() : null,
          verifiedLevel: deriveSkillVerifiedLevel({ completedTaskCount: g.completedTaskCount, averageScore: g.avg })
        })),
        recent: evals.slice(0, 10).map((e) => ({
          evaluationId: e.id,
          score: e.score,
          evaluatedAt: e.updatedAt.toISOString(),
          submissionId: e.submission.id,
          task: {
            id: e.submission.task.id,
            title: e.submission.task.title,
            difficulty: e.submission.task.difficulty,
            track: {
              id: e.submission.task.track.id,
              title: e.submission.task.track.title,
              slug: e.submission.task.track.slug
            }
          }
        }))
      }
    };
  },

  compareCandidates: async (query: CompareCandidatesQuery) => {
    const track = await tracksRepository.findById(query.trackId);
    if (!track) throw new ApiError('Track not found', 404, { code: 'TRACK_NOT_FOUND' });

    const skillProfiles = await companyRepository.listSkillProfilesForUsersTrack(query.userIds, query.trackId);
    const byUser = new Map<string, ComparisonCandidateItem>();
    for (const p of skillProfiles) {
      byUser.set(p.userId, {
        userId: p.userId,
        track: { id: p.track.id, title: p.track.title, slug: p.track.slug },
        verifiedLevel: p.verifiedLevel,
        averageScore: p.averageScore === null || p.averageScore === undefined ? null : Number(p.averageScore),
        completedTaskCount: p.completedTaskCount,
        lastEvaluatedAt: p.lastEvaluatedAt ? p.lastEvaluatedAt.toISOString() : null,
        source: 'skill_profile'
      });
    }

    // For users missing a skillProfile, compute metrics from completed evaluations (no side effects).
    const missing = query.userIds.filter((id) => !byUser.has(id));
    if (missing.length) {
      const evals = await companyRepository.listCompletedEvaluationsForUsersTrack(missing, query.trackId);
      const computed = computePerUserTrackMetrics(evals);
      for (const userId of missing) {
        const m = computed.get(userId);
        byUser.set(userId, {
          userId,
          track: { id: track.id, title: track.title, slug: track.slug },
          verifiedLevel: m?.verifiedLevel ?? 'UNVERIFIED',
          averageScore: m?.averageScore ?? null,
          completedTaskCount: m?.completedTaskCount ?? 0,
          lastEvaluatedAt: m?.lastEvaluatedAt ? m.lastEvaluatedAt.toISOString() : null,
          source: 'computed_from_evaluations'
        });
      }
    }

    return {
      track: { id: track.id, title: track.title, slug: track.slug },
      candidates: query.userIds.map((id) => byUser.get(id))
    };
  }
};

