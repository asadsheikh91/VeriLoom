import type { UserRole } from '@prisma/client';
import type { EvaluationStatus } from '@prisma/client';
import { deleteClerkUserAccount } from '../../auth/clerk-express-gateway';
import { ApiError } from '../../errors/ApiError';
import { prisma } from '../../db/prisma';
import { adminRepository } from './admin.repository';
import type { AdminListEvaluationsQuery, AdminListUsersQuery } from './admin.validation';

async function moderationTargetOrThrow(actorUserId: string, targetUserId: string) {
  if (actorUserId === targetUserId) {
    throw new ApiError('Cannot moderate your own account', 400, { code: 'INVALID_TARGET' });
  }
  const target = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { id: true, role: true, clerkUserId: true }
  });
  if (!target) throw new ApiError('User not found', 404, { code: 'NOT_FOUND' });
  if (target.role === 'ADMIN') {
    throw new ApiError('Cannot moderate administrator accounts', 403, { code: 'FORBIDDEN' });
  }
  return target;
}

export const adminService = {
  listUsers: async (role: UserRole, query: AdminListUsersQuery) => {
    if (role !== 'ADMIN') throw new ApiError('Forbidden', 403, { code: 'FORBIDDEN' });
    const limit = query.limit ?? 50;
    const offset = query.offset ?? 0;
    const rows = await adminRepository.listUsers({
      role: query.role as UserRole | undefined,
      limit,
      offset
    });
    return {
      users: rows.map((u) => ({
        id: u.id,
        clerkUserId: u.clerkUserId,
        email: u.email,
        username: u.username,
        role: u.role,
        displayName:
          u.individualProfile?.fullName ?? u.companyProfile?.companyName ?? u.username ?? null,
        headline: u.individualProfile?.headline ?? null,
        bannedAt: u.bannedAt?.toISOString() ?? null,
        banReason: u.banReason,
        createdAt: u.createdAt.toISOString(),
        updatedAt: u.updatedAt.toISOString()
      })),
      limit,
      offset,
      count: rows.length
    };
  },

  getUserById: async (role: UserRole, userId: string) => {
    if (role !== 'ADMIN') throw new ApiError('Forbidden', 403, { code: 'FORBIDDEN' });
    const u = await adminRepository.getUserById(userId);
    if (!u) throw new ApiError('User not found', 404, { code: 'NOT_FOUND' });

    return {
      user: {
        id: u.id,
        clerkUserId: u.clerkUserId,
        email: u.email,
        username: u.username,
        role: u.role,
        bannedAt: u.bannedAt?.toISOString() ?? null,
        banReason: u.banReason,
        createdAt: u.createdAt.toISOString(),
        updatedAt: u.updatedAt.toISOString()
      },
      profiles: {
        individual: u.individualProfile,
        company: u.companyProfile
      },
      skillProfiles: u.skillProfiles.map((p) => ({
        track: { id: p.track.id, title: p.track.title, slug: p.track.slug },
        verifiedLevel: p.verifiedLevel,
        averageScore: p.averageScore === null || p.averageScore === undefined ? null : Number(p.averageScore),
        completedTaskCount: p.completedTaskCount,
        lastEvaluatedAt: p.lastEvaluatedAt ? p.lastEvaluatedAt.toISOString() : null,
        updatedAt: p.updatedAt.toISOString()
      }))
    };
  },

  listEvaluations: async (role: UserRole, query: AdminListEvaluationsQuery) => {
    if (role !== 'ADMIN') throw new ApiError('Forbidden', 403, { code: 'FORBIDDEN' });
    const limit = query.limit ?? 50;
    const offset = query.offset ?? 0;
    const rows = await adminRepository.listEvaluations({
      status: (query.status as EvaluationStatus | undefined) ?? undefined,
      limit,
      offset
    });

    return {
      evaluations: rows.map((e) => ({
        id: e.id,
        submissionId: e.submissionId,
        evaluatorId: e.evaluatorId ?? null,
        status: e.status,
        score: e.score ?? null,
        submissionScore: e.submissionScore ?? null,
        answersScore: e.answersScore ?? null,
        feedbackSummary: e.feedbackSummary ?? null,
        candidateUserId: e.submission.userId,
        task: e.submission.task,
        createdAt: e.createdAt.toISOString(),
        updatedAt: e.updatedAt.toISOString()
      })),
      limit,
      offset,
      count: rows.length
    };
  },

  getEvaluationById: async (role: UserRole, evaluationId: string) => {
    if (role !== 'ADMIN') throw new ApiError('Forbidden', 403, { code: 'FORBIDDEN' });
    const e = await adminRepository.getEvaluationById(evaluationId);
    if (!e) throw new ApiError('Evaluation not found', 404, { code: 'NOT_FOUND' });

    return {
      evaluation: {
        id: e.id,
        submissionId: e.submissionId,
        evaluatorId: e.evaluatorId ?? null,
        status: e.status,
        score: e.score ?? null,
        submissionScore: e.submissionScore ?? null,
        answersScore: e.answersScore ?? null,
        feedbackSummary: e.feedbackSummary ?? null,
        createdAt: e.createdAt.toISOString(),
        updatedAt: e.updatedAt.toISOString()
      },
      submission: {
        id: e.submission.id,
        status: e.submission.status,
        repoUrl: e.submission.repoUrl,
        explanation: e.submission.explanation,
        user: e.submission.user,
        task: e.submission.task,
        assets: e.submission.assets
      },
      questions: e.questions.map((q) => ({
        id: q.id,
        order: q.order,
        prompt: q.prompt,
        answers: q.answers.map((a) => ({
          id: a.id,
          userId: a.userId,
          score: a.score ?? null,
          feedback: a.feedback ?? null,
          createdAt: a.createdAt.toISOString(),
          updatedAt: a.updatedAt.toISOString()
        }))
      }))
    };
  },

  suspendUser: async (
    role: UserRole,
    actorUserId: string,
    targetUserId: string,
    reason?: string | null
  ) => {
    if (role !== 'ADMIN') throw new ApiError('Forbidden', 403, { code: 'FORBIDDEN' });
    await moderationTargetOrThrow(actorUserId, targetUserId);
    const trimmed = reason?.trim() || null;
    await adminRepository.suspendUser(targetUserId, trimmed);
    return { ok: true as const };
  },

  unsuspendUser: async (role: UserRole, actorUserId: string, targetUserId: string) => {
    if (role !== 'ADMIN') throw new ApiError('Forbidden', 403, { code: 'FORBIDDEN' });
    await moderationTargetOrThrow(actorUserId, targetUserId);
    await adminRepository.unsuspendUser(targetUserId);
    return { ok: true as const };
  },

  deleteUserAccount: async (role: UserRole, actorUserId: string, targetUserId: string) => {
    if (role !== 'ADMIN') throw new ApiError('Forbidden', 403, { code: 'FORBIDDEN' });
    const target = await moderationTargetOrThrow(actorUserId, targetUserId);
    try {
      await deleteClerkUserAccount(target.clerkUserId);
    } catch (err) {
      throw new ApiError(
        err instanceof Error ? `Clerk delete failed: ${err.message}` : 'Clerk delete failed',
        502,
        { code: 'CLERK_DELETE_FAILED' }
      );
    }
    await adminRepository.deleteUserById(target.id);
    return { ok: true as const };
  }
};

