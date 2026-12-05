import type { EmploymentType, JobPostingStatus, JobResponseStatus, WorkArrangement } from '@prisma/client';
import { prisma } from '../../db/prisma';

export const QUALIFIED_SCORE_THRESHOLD = 70;

/** Postings may have no skill track; this all-zero UUID matches no real track, so track-scoped stats are empty. */
const NO_TRACK_ID = '00000000-0000-0000-0000-000000000000';

const jobIncludePublic = {
  track: { select: { id: true, title: true, slug: true } },
  attachments: { orderBy: { createdAt: 'asc' as const } },
  companyUser: {
    select: { companyProfile: { select: { companyName: true } } }
  },
  _count: { select: { assessmentQuestions: true } }
} as const;

export const companyJobsRepository = {
  expireStaleJobs: () =>
    prisma.$executeRaw`
      UPDATE "JobPosting"
      SET "status" = 'EXPIRED'::"JobPostingStatus", "updatedAt" = CURRENT_TIMESTAMP
      WHERE "status" = 'ACTIVE'::"JobPostingStatus" AND "dueAt" < CURRENT_TIMESTAMP
    `,

  createJobPosting: (input: {
    companyUserId: string;
    trackId?: string | null;
    title: string;
    location?: string | null;
    employmentType: EmploymentType;
    workArrangement?: WorkArrangement;
    jobField?: string | null;
    description: string;
    instructions: string;
    dueAt: Date;
  }) => {
    return prisma.jobPosting.create({
      data: {
        companyUserId: input.companyUserId,
        trackId: input.trackId ?? null,
        title: input.title.trim(),
        location: input.location?.trim() || null,
        employmentType: input.employmentType,
        workArrangement: input.workArrangement ?? 'ONSITE',
        jobField: input.jobField?.trim() || null,
        description: input.description.trim(),
        instructions: input.instructions,
        dueAt: input.dueAt,
        status: 'ACTIVE'
      },
      include: {
        track: { select: { id: true, title: true, slug: true } }
      }
    });
  },

  extendDeadline: (jobId: string, companyUserId: string, newDueAt: Date) =>
    prisma.jobPosting.updateMany({
      where: { id: jobId, companyUserId },
      data: { dueAt: newDueAt }
    }),

  createJobPostingAttachment: (data: {
    jobPostingId: string;
    storageKey: string;
    fileName: string;
    mimeType: string;
    fileSize: number;
  }) => prisma.jobPostingAttachment.create({ data }),

  listAttachmentKeysForJob: (jobPostingId: string) =>
    prisma.jobPostingAttachment.findMany({
      where: { jobPostingId },
      select: { storageKey: true }
    }),

  listResponseFileKeysForJob: (jobPostingId: string) =>
    prisma.jobApplicationResponseFile.findMany({
      where: { jobApplication: { jobPostingId } },
      select: { storageKey: true }
    }),

  listJobsForCompany: (companyUserId: string) => {
    return prisma.jobPosting.findMany({
      where: { companyUserId },
      include: {
        track: { select: { id: true, title: true, slug: true } },
        _count: { select: { applications: true } }
      },
      orderBy: { createdAt: 'desc' }
    });
  },

  listPublishedJobs: (filters?: {
    trackId?: string;
    location?: string;
    employmentType?: EmploymentType;
    workArrangement?: WorkArrangement;
    jobField?: string;
  }) => {
    const where: Record<string, unknown> = { status: 'ACTIVE' };
    if (filters?.trackId) where.trackId = filters.trackId;
    if (filters?.location) where.location = { contains: filters.location, mode: 'insensitive' };
    if (filters?.employmentType) where.employmentType = filters.employmentType;
    if (filters?.workArrangement) where.workArrangement = filters.workArrangement;
    if (filters?.jobField) where.jobField = { contains: filters.jobField, mode: 'insensitive' };

    return prisma.jobPosting.findMany({
      where,
      include: {
        track: { select: { id: true, title: true, slug: true } },
        companyUser: {
          select: { companyProfile: { select: { companyName: true } } }
        },
        _count: { select: { applications: true } }
      },
      orderBy: { dueAt: 'asc' }
    });
  },

  listAllJobsForAdmin: () =>
    prisma.jobPosting.findMany({
      include: {
        track: { select: { id: true, title: true, slug: true } },
        companyUser: {
          select: {
            id: true,
            companyProfile: { select: { companyName: true } }
          }
        },
        _count: { select: { applications: true } }
      },
      orderBy: { createdAt: 'desc' }
    }),

  deleteJobPosting: (id: string) => prisma.jobPosting.delete({ where: { id } }),

  findJobForCompany: (jobId: string, companyUserId: string) => {
    return prisma.jobPosting.findFirst({
      where: { id: jobId, companyUserId },
      include: {
        track: { select: { id: true, title: true, slug: true } },
        attachments: { orderBy: { createdAt: 'asc' } },
        companyUser: {
          select: { companyProfile: { select: { companyName: true } } }
        },
        _count: { select: { assessmentQuestions: true } }
      }
    });
  },

  /** ACTIVE listings; EXPIRED still readable for instructions/materials (submissions blocked in service). */
  findJobByIdPublic: (jobId: string) => {
    return prisma.jobPosting.findFirst({
      where: { id: jobId, status: { in: ['ACTIVE', 'EXPIRED'] } },
      include: jobIncludePublic
    });
  },

  updateJobStatus: (jobId: string, companyUserId: string, status: JobPostingStatus) => {
    return prisma.jobPosting.updateMany({
      where: { id: jobId, companyUserId },
      data: { status }
    });
  },

  incrementViewCount: (jobId: string) => {
    return prisma.jobPosting.update({
      where: { id: jobId },
      data: { viewCount: { increment: 1 } },
      select: { id: true }
    });
  },

  findJobPostingAttachment: (jobPostingId: string, attachmentId: string) =>
    prisma.jobPostingAttachment.findFirst({ where: { id: attachmentId, jobPostingId } }),

  createApplication: (jobPostingId: string, candidateUserId: string) => {
    return prisma.jobApplication.create({
      data: { jobPostingId, candidateUserId }
    });
  },

  findApplication: (jobPostingId: string, candidateUserId: string) =>
    prisma.jobApplication.findUnique({
      where: {
        jobPostingId_candidateUserId: { jobPostingId, candidateUserId }
      },
      include: { responseFiles: true }
    }),

  updateApplicationResponse: (
    applicationId: string,
    data: {
      responseStatus?: JobResponseStatus;
      responseText?: string | null;
      repoUrl?: string | null;
      responseSubmittedAt?: Date | null;
      responseStartedAt?: Date | null;
    }
  ) =>
    prisma.jobApplication.update({
      where: { id: applicationId },
      data,
      include: { responseFiles: true }
    }),

  createResponseFile: (data: {
    jobApplicationId: string;
    storageKey: string;
    fileName: string;
    mimeType: string;
    fileSize: number;
  }) => prisma.jobApplicationResponseFile.create({ data }),

  findResponseFile: (fileId: string, jobApplicationId: string) =>
    prisma.jobApplicationResponseFile.findFirst({ where: { id: fileId, jobApplicationId } }),

  findResponseFileByIdWithJob: (fileId: string) =>
    prisma.jobApplicationResponseFile.findUnique({
      where: { id: fileId },
      include: {
        jobApplication: {
          select: {
            candidateUserId: true,
            jobPostingId: true,
            jobPosting: { select: { companyUserId: true, title: true } }
          }
        }
      }
    }),

  deleteResponseFile: (fileId: string, jobApplicationId: string) =>
    prisma.jobApplicationResponseFile.deleteMany({ where: { id: fileId, jobApplicationId } }),

  listApplicationsForJobWithResponses: (jobPostingId: string) =>
    prisma.jobApplication.findMany({
      where: { jobPostingId },
      orderBy: { responseSubmittedAt: 'desc' },
      include: {
        candidate: {
          select: {
            id: true,
            username: true,
            individualProfile: { select: { fullName: true } }
          }
        },
        responseFiles: true
      }
    }),

  setApplicationShortlisted: (
    applicationId: string,
    companyUserId: string,
    shortlisted: boolean
  ) => {
    return prisma.jobApplication.updateMany({
      where: {
        id: applicationId,
        jobPosting: { companyUserId }
      },
      data: { shortlisted }
    });
  },

  countApplicationsForCompany: (companyUserId: string) => {
    return prisma.jobApplication.count({
      where: { jobPosting: { companyUserId } }
    });
  },

  countShortlistedForCompany: (companyUserId: string) => {
    return prisma.jobApplication.count({
      where: { jobPosting: { companyUserId }, shortlisted: true }
    });
  },

  sumJobViewsForCompany: (companyUserId: string) => {
    return prisma.jobPosting.aggregate({
      where: { companyUserId },
      _sum: { viewCount: true }
    });
  },

  countSubmissionsInJobScope: (job: { trackId: string | null; createdAt: Date }) => {
    return prisma.submission.count({
      where: {
        task: { trackId: job.trackId ?? NO_TRACK_ID },
        createdAt: { gte: job.createdAt }
      }
    });
  },

  listCompletedEvaluationsInJobScope: (job: { trackId: string | null; createdAt: Date }) => {
    return prisma.evaluation.findMany({
      where: {
        status: 'COMPLETED',
        submission: {
          task: { trackId: job.trackId ?? NO_TRACK_ID },
          createdAt: { gte: job.createdAt }
        }
      },
      select: {
        id: true,
        score: true,
        finalScore: true,
        updatedAt: true,
        submission: {
          select: {
            userId: true,
            taskId: true,
            user: {
              select: {
                id: true,
                username: true,
                individualProfile: { select: { fullName: true } }
              }
            }
          }
        }
      }
    });
  },

  countApplicationsForJob: (jobPostingId: string) => {
    return prisma.jobApplication.count({ where: { jobPostingId } });
  },

  countDistinctSubmissionsInCompanyScope: (companyUserId: string) => {
    return prisma.$queryRaw<[{ count: bigint }]>`
      SELECT COUNT(DISTINCT s.id)::bigint AS count
      FROM "Submission" s
      INNER JOIN "Task" t ON s."taskId" = t.id
      WHERE EXISTS (
        SELECT 1 FROM "JobPosting" j
        WHERE j."companyUserId" = ${companyUserId}::uuid
          AND j."trackId" = t."trackId"
          AND s."createdAt" >= j."createdAt"
      )
    `;
  },

  countUniqueCandidatesTouchingCompany: (companyUserId: string) => {
    return prisma.$queryRaw<[{ count: bigint }]>`
      SELECT COUNT(*)::bigint AS count FROM (
        SELECT DISTINCT a."candidateUserId" AS uid
        FROM "JobApplication" a
        INNER JOIN "JobPosting" j ON a."jobPostingId" = j.id
        WHERE j."companyUserId" = ${companyUserId}::uuid
        UNION
        SELECT DISTINCT s."userId" AS uid
        FROM "Submission" s
        INNER JOIN "Task" t ON s."taskId" = t.id
        WHERE EXISTS (
          SELECT 1 FROM "JobPosting" j2
          WHERE j2."companyUserId" = ${companyUserId}::uuid
            AND j2."trackId" = t."trackId"
            AND s."createdAt" >= j2."createdAt"
        )
      ) u
    `;
  },

  countCompletedEvaluationsInCompanyScope: (companyUserId: string) => {
    return prisma.$queryRaw<[{ count: bigint }]>`
      SELECT COUNT(DISTINCT e.id)::bigint AS count
      FROM "Evaluation" e
      INNER JOIN "Submission" s ON e."submissionId" = s.id
      INNER JOIN "Task" t ON s."taskId" = t.id
      WHERE e."status" = 'COMPLETED'::"EvaluationStatus"
        AND EXISTS (
          SELECT 1 FROM "JobPosting" j
          WHERE j."companyUserId" = ${companyUserId}::uuid
            AND j."trackId" = t."trackId"
            AND s."createdAt" >= j."createdAt"
        )
    `;
  },

  countQualifiedCandidatesInCompanyScope: (companyUserId: string, threshold: number) => {
    return prisma.$queryRaw<[{ count: bigint }]>`
      SELECT COUNT(DISTINCT s."userId")::bigint AS count
      FROM "Evaluation" e
      INNER JOIN "Submission" s ON e."submissionId" = s.id
      INNER JOIN "Task" t ON s."taskId" = t.id
      WHERE e."status" = 'COMPLETED'::"EvaluationStatus"
        AND COALESCE(e."finalScore", e."score", 0) >= ${threshold}
        AND EXISTS (
          SELECT 1 FROM "JobPosting" j
          WHERE j."companyUserId" = ${companyUserId}::uuid
            AND j."trackId" = t."trackId"
            AND s."createdAt" >= j."createdAt"
        )
    `;
  },

  averageEvaluationScoreInCompanyScope: (companyUserId: string) => {
    return prisma.$queryRaw<[{ avg: number | null }]>`
      SELECT AVG(COALESCE(e."finalScore", e."score")::float) AS avg
      FROM "Evaluation" e
      INNER JOIN "Submission" s ON e."submissionId" = s.id
      INNER JOIN "Task" t ON s."taskId" = t.id
      WHERE e."status" = 'COMPLETED'::"EvaluationStatus"
        AND COALESCE(e."finalScore", e."score") IS NOT NULL
        AND EXISTS (
          SELECT 1 FROM "JobPosting" j
          WHERE j."companyUserId" = ${companyUserId}::uuid
            AND j."trackId" = t."trackId"
            AND s."createdAt" >= j."createdAt"
        )
    `;
  },

  submissionsPerDayLastDays: (companyUserId: string, days: number) => {
    const since = new Date();
    since.setDate(since.getDate() - days);
    since.setHours(0, 0, 0, 0);

    return prisma.$queryRaw<Array<{ day: Date; count: bigint }>>`
      SELECT DATE(s."createdAt") AS day, COUNT(*)::bigint AS count
      FROM "Submission" s
      INNER JOIN "Task" t ON s."taskId" = t.id
      WHERE EXISTS (
        SELECT 1 FROM "JobPosting" j
        WHERE j."companyUserId" = ${companyUserId}::uuid
          AND j."trackId" = t."trackId"
          AND s."createdAt" >= j."createdAt"
      )
      AND s."createdAt" >= ${since}
      GROUP BY DATE(s."createdAt")
      ORDER BY day ASC
    `;
  },

  applicationsPerDayLastDays: (companyUserId: string, days: number) => {
    const since = new Date();
    since.setDate(since.getDate() - days);
    since.setHours(0, 0, 0, 0);

    return prisma.$queryRaw<Array<{ day: Date; count: bigint }>>`
      SELECT DATE(a."createdAt") AS day, COUNT(*)::bigint AS count
      FROM "JobApplication" a
      INNER JOIN "JobPosting" j ON a."jobPostingId" = j.id
      WHERE j."companyUserId" = ${companyUserId}::uuid
        AND a."createdAt" >= ${since}
      GROUP BY DATE(a."createdAt")
      ORDER BY day ASC
    `;
  },

  listRecentJobPostings: (companyUserId: string, take: number) => {
    return prisma.jobPosting.findMany({
      where: { companyUserId },
      orderBy: { createdAt: 'desc' },
      take,
      include: {
        track: { select: { title: true } }
      }
    });
  },

  listRecentApplicationsDetailed: (companyUserId: string, take: number) => {
    return prisma.jobApplication.findMany({
      where: { jobPosting: { companyUserId } },
      orderBy: { createdAt: 'desc' },
      take,
      include: {
        jobPosting: { select: { title: true } },
        candidate: {
          select: {
            id: true,
            username: true,
            individualProfile: { select: { fullName: true } }
          }
        }
      }
    });
  },

  listRecentSubmissionsInScope: (companyUserId: string, take: number) => {
    return prisma.submission.findMany({
      where: {
        task: {
          track: {
            jobPostings: {
              some: { companyUserId }
            }
          }
        }
      },
      orderBy: { createdAt: 'desc' },
      take,
      include: {
        task: { select: { title: true } },
        user: {
          select: {
            id: true,
            username: true,
            individualProfile: { select: { fullName: true } }
          }
        }
      }
    });
  },

  listRecentEvaluationsInScope: (companyUserId: string, take: number) => {
    return prisma.evaluation.findMany({
      where: {
        status: 'COMPLETED',
        submission: {
          task: {
            track: {
              jobPostings: {
                some: { companyUserId }
              }
            }
          }
        }
      },
      orderBy: { updatedAt: 'desc' },
      take,
      include: {
        submission: {
          select: {
            user: {
              select: {
                id: true,
                username: true,
                individualProfile: { select: { fullName: true } }
              }
            },
            task: { select: { title: true } }
          }
        }
      }
    });
  },

  findLatestApplicationForCandidate: (companyUserId: string, candidateUserId: string) => {
    return prisma.jobApplication.findFirst({
      where: {
        candidateUserId,
        jobPosting: { companyUserId }
      },
      orderBy: { createdAt: 'desc' },
      select: { id: true }
    });
  },

  listEvaluationsForCompanyHiring: (companyUserId: string, take: number) => {
    return prisma.evaluation.findMany({
      where: {
        status: 'COMPLETED',
        submission: {
          task: {
            track: {
              jobPostings: {
                some: { companyUserId }
              }
            }
          }
        }
      },
      orderBy: { updatedAt: 'desc' },
      take,
      select: {
        finalScore: true,
        score: true,
        updatedAt: true,
        submission: {
          select: {
            userId: true,
            user: {
              select: {
                id: true,
                username: true,
                individualProfile: { select: { fullName: true } }
              }
            },
            task: {
              select: {
                title: true,
                track: {
                  select: {
                    jobPostings: {
                      where: { companyUserId },
                      select: { id: true, title: true },
                      orderBy: { createdAt: 'desc' },
                      take: 1
                    }
                  }
                }
              }
            }
          }
        }
      }
    });
  }
};

export type JobPostingWithTrack = {
  id: string;
  companyUserId: string;
  trackId: string;
  title: string;
  location: string | null;
  employmentType: string;
  description: string;
  instructions: string;
  dueAt: Date;
  status: string;
  viewCount: number;
  createdAt: Date;
  updatedAt: Date;
  track: { id: string; title: string; slug: string };
};
