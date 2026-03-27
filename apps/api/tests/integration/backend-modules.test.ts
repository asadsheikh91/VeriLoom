/**
 * End-to-end API coverage by module. Requires a reachable PostgreSQL DATABASE_URL
 * with migrations applied (`pnpm prisma:migrate deploy` or `migrate dev`).
 *
 * OpenAI is mocked; no API keys required for evaluation AI steps.
 */
import { vi } from "vitest";

vi.mock("../../src/modules/ai/ai.service", () => ({
  aiService: {
    getProvider: () => ({
      generateFollowUpQuestions: async () => [
        { order: 1, prompt: "Mock AI-generated follow-up question?" },
      ],
      scoreFollowUpAnswers: async (input: {
        questionsAndAnswers: Array<{ questionId: string }>;
      }) => ({
        submissionScore: 72,
        answersScore: 81,
        finalScore: 76,
        feedbackSummary: "Mock evaluation summary.",
        answerScores: input.questionsAndAnswers.map((q) => ({
          questionId: q.questionId,
          score: 85,
          feedback: "Mock per-question feedback.",
        })),
      }),
    }),
  },
}));

import jwt from "jsonwebtoken";
import request from "supertest";
import fs from "fs/promises";
import os from "os";
import path from "path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createTestApp } from "../helpers/create-test-app";
import { prisma } from "../../src/db/prisma";
import { profilesService } from "../../src/modules/profiles/profiles.service";
import { adminService } from "../../src/modules/admin/admin.service";
import { submissionsService } from "../../src/modules/submissions/submissions.service";
import { evaluationsService } from "../../src/modules/evaluations/evaluations.service";
import { tasksService } from "../../src/modules/tasks/tasks.service";
import { tracksService } from "../../src/modules/tracks/tracks.service";
import { assertDatabaseReachable, resetDatabase } from "./helpers/database";

/** Passwords are not used for API auth (Clerk-only); Prisma still requires a non-empty value. */
const PLACEHOLDER_PASSWORD_HASH = "clerk-managed-no-local-password";

function signToken(userId: string, role: string): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET missing");
  return jwt.sign({ sub: userId, role }, secret, { expiresIn: "1d" });
}

async function seedUser(
  email: string,
  role: "INDIVIDUAL" | "COMPANY" | "ADMIN",
  nested?: {
    individualProfile?: { create: { fullName: string; headline?: string | null } };
    companyProfile?: { create: { companyName: string; website?: string | null } };
  }
) {
  const user = await prisma.user.create({
    data: {
      email: email.toLowerCase(),
      passwordHash: PLACEHOLDER_PASSWORD_HASH,
      role,
      ...(nested ?? {})
    }
  });
  return { user, token: signToken(user.id, user.role) };
}

const selectedModules = new Set(
  String(process.env.INTEGRATION_MODULES ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
);

const shouldRunIntegration = process.env.RUN_INTEGRATION !== 'false';
const integrationRunId = process.env.INTEGRATION_RUN_ID ?? 'default';

const emailSeeds = {
  admin: `admin.integration.${integrationRunId}@test.local`,
  individual: `candidate.integration.${integrationRunId}@test.local`,
  company: `company.integration.${integrationRunId}@test.local`
};

const integrationSuite = shouldRunIntegration && selectedModules.size ? describe : describe.skip;

integrationSuite("SkillProof API — full module integration", () => {
  const app = createTestApp();

  // OS-level mutex so DB reset/seed doesn't overlap across integration wrappers.
  const lockPath = path.join(os.tmpdir(), `skillproof-integration.lock`);
  let lockFd: fs.FileHandle | undefined;

  let adminId: string;
  let adminToken: string;
  let individualId: string;
  let individualToken: string;
  let companyId: string;
  let companyToken: string;
  let trackId: string;
  let trackSlug: string;
  let publishedTaskId: string;
  let publishedTaskSlug: string;
  let draftTaskId: string;

  let submissionId: string;
  let evaluationId: string;
  let questionId: string;
  /** Set in M5 when starting the second evaluation (AI generate flow). */
  let secondEvaluationId: string;

  beforeAll(async () => {
    // Acquire lock (busy-wait with delay).
    // We retry until we can exclusively create the lock file.
    // eslint-disable-next-line no-constant-condition
    while (true) {
      try {
        lockFd = await fs.open(lockPath, "wx");
        break;
      } catch (e: any) {
        if (e?.code !== "EEXIST") throw e;
        await new Promise((r) => setTimeout(r, 100));
      }
    }

    await assertDatabaseReachable();
    await resetDatabase();

    const admin = await prisma.user.create({
      data: {
        email: emailSeeds.admin,
        passwordHash: PLACEHOLDER_PASSWORD_HASH,
        role: "ADMIN",
      },
    });
    adminId = admin.id;
    adminToken = signToken(admin.id, "ADMIN");

    const individual = await prisma.user.create({
      data: {
        email: emailSeeds.individual,
        passwordHash: PLACEHOLDER_PASSWORD_HASH,
        role: "INDIVIDUAL",
        individualProfile: {
          create: {
            fullName: "Integration Candidate",
            headline: "Backend tester",
          },
        },
      },
    });
    individualId = individual.id;
    individualToken = signToken(individual.id, "INDIVIDUAL");

    const company = await prisma.user.create({
      data: {
        email: emailSeeds.company,
        passwordHash: PLACEHOLDER_PASSWORD_HASH,
        role: "COMPANY",
        companyProfile: {
          create: {
            companyName: "HireCo Integration",
            website: "https://hireco.test",
          },
        },
      },
    });
    companyId = company.id;
    companyToken = signToken(company.id, "COMPANY");

    const track = await prisma.skillTrack.create({
      data: {
        title: "Integration Track",
        slug: "integration-track",
        description: "Seeded for API tests",
      },
    });
    trackId = track.id;
    trackSlug = track.slug;

    const pub = await prisma.task.create({
      data: {
        trackId: track.id,
        title: "Published Challenge",
        slug: "published-challenge",
        description: "Visible to candidates",
        difficulty: "BEGINNER",
        instructions: "Complete the challenge.",
        expectedOutput: "A repo URL",
        status: "PUBLISHED",
      },
    });
    publishedTaskId = pub.id;
    publishedTaskSlug = pub.slug;

    const draft = await prisma.task.create({
      data: {
        trackId: track.id,
        title: "Draft Only",
        slug: "draft-only",
        description: "Not public",
        difficulty: "INTERMEDIATE",
        instructions: "Hidden",
        status: "DRAFT",
      },
    });
    draftTaskId = draft.id;
  }, 120_000);

  afterAll(async () => {
    try {
      await prisma.$disconnect();
    } finally {
      try {
        if (lockFd) await lockFd.close();
      } finally {
        await fs.unlink(lockPath).catch(() => undefined);
      }
    }
  });

  // --- Module map (see tests/README.md) ---
  (selectedModules.has("M0") ? describe : describe.skip)("M0 — Health", () => {
    it("GET /api/health", async () => {
      const res = await request(app).get("/api/health");
      expect(res.status).toBe(200);
      expect(res.body.data?.status).toBe("ok");
    });
  });

  (selectedModules.has("M1") ? describe : describe.skip)("M1 — Auth (session)", () => {
    it("GET /api/auth/me returns user with Bearer token", async () => {
      const res = await request(app)
        .get("/api/auth/me")
        .set("Authorization", `Bearer ${individualToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data?.id).toBe(individualId);
    });

    it("GET /api/auth/me/profile returns profile envelope", async () => {
      const res = await request(app)
        .get("/api/auth/me/profile")
        .set("Authorization", `Bearer ${individualToken}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });

  (selectedModules.has("M2") ? describe : describe.skip)("M2 — Profiles", () => {
    it("GET /api/profiles/individual/me", async () => {
      const res = await request(app)
        .get("/api/profiles/individual/me")
        .set("Authorization", `Bearer ${individualToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data?.fullName).toBe("Integration Candidate");
    });

    it("PATCH /api/profiles/individual/me updates fields", async () => {
      const res = await request(app)
        .patch("/api/profiles/individual/me")
        .set("Authorization", `Bearer ${individualToken}`)
        .send({ fullName: "Integration Candidate Updated" });
      expect(res.status).toBe(200);
      expect(res.body.data?.fullName).toBe("Integration Candidate Updated");
    });

    it("GET /api/profiles/company/me for COMPANY user", async () => {
      const res = await request(app)
        .get("/api/profiles/company/me")
        .set("Authorization", `Bearer ${companyToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data?.companyName).toBe("HireCo Integration");
    });

    it("GET /api/auth/me/profile returns individual DTO when role is INDIVIDUAL", async () => {
      const res = await request(app)
        .get("/api/auth/me/profile")
        .set("Authorization", `Bearer ${individualToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data?.fullName).toBeTruthy();
      expect(res.body.data?.companyName).toBeUndefined();
    });

    it("GET /api/auth/me/profile returns company DTO when role is COMPANY", async () => {
      const res = await request(app)
        .get("/api/auth/me/profile")
        .set("Authorization", `Bearer ${companyToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data?.companyName).toBe("HireCo Integration");
    });

    it("GET /api/auth/me/profile returns null for ADMIN (no profile branch)", async () => {
      const res = await request(app)
        .get("/api/auth/me/profile")
        .set("Authorization", `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data).toBeNull();
    });

    it("GET /api/auth/me/profile returns null when user has no profile row", async () => {
      const email = `no-profile.${Date.now()}@integration.test`;
      const { token } = await seedUser(email, "INDIVIDUAL");
      const res = await request(app)
        .get("/api/auth/me/profile")
        .set("Authorization", `Bearer ${token}`);
      expect(res.status).toBe(200);
      expect(res.body.data).toBeNull();
    });

    it("GET /api/profiles/individual/me returns 404 when profile is missing", async () => {
      const email = `indiv-noprofile.${Date.now()}@integration.test`;
      const { token } = await seedUser(email, "INDIVIDUAL");
      const res = await request(app)
        .get("/api/profiles/individual/me")
        .set("Authorization", `Bearer ${token}`);
      expect(res.status).toBe(404);
      expect(res.body.error?.code).toBe("PROFILE_NOT_FOUND");
    });

    it("POST /api/profiles/individual creates profile and optional fields", async () => {
      const email = `create-indiv.${Date.now()}@integration.test`;
      const { token } = await seedUser(email, "INDIVIDUAL");
      const res = await request(app)
        .post("/api/profiles/individual")
        .set("Authorization", `Bearer ${token}`)
        .send({
          fullName: "Fresh Individual",
          headline: "H",
          bio: "B",
        });
      expect(res.status).toBe(201);
      expect(res.body.data?.fullName).toBe("Fresh Individual");
      expect(res.body.data?.headline).toBe("H");
      expect(res.body.data?.bio).toBe("B");
    });

    it("POST /api/profiles/individual returns 409 when profile already exists", async () => {
      const res = await request(app)
        .post("/api/profiles/individual")
        .set("Authorization", `Bearer ${individualToken}`)
        .send({ fullName: "Duplicate Attempt" });
      expect(res.status).toBe(409);
      expect(res.body.error?.code).toBe("PROFILE_ALREADY_EXISTS");
    });

    it("POST /api/profiles/individual returns 400 on invalid body", async () => {
      const email = `bad-body-indiv.${Date.now()}@integration.test`;
      const { token } = await seedUser(email, "INDIVIDUAL");
      const res = await request(app)
        .post("/api/profiles/individual")
        .set("Authorization", `Bearer ${token}`)
        .send({});
      expect(res.status).toBe(400);
      expect(res.body.error?.code).toBe("VALIDATION_ERROR");
    });

    it("PATCH /api/profiles/individual/me maps empty strings on optional fields to null", async () => {
      const res = await request(app)
        .patch("/api/profiles/individual/me")
        .set("Authorization", `Bearer ${individualToken}`)
        .send({ headline: "", bio: "" });
      expect(res.status).toBe(200);
      expect(res.body.data?.headline).toBeNull();
      expect(res.body.data?.bio).toBeNull();
    });

    it("PATCH /api/profiles/individual/me updates only provided columns", async () => {
      const res = await request(app)
        .patch("/api/profiles/individual/me")
        .set("Authorization", `Bearer ${individualToken}`)
        .send({ linkedinUrl: "https://linkedin.example/in/candidate" });
      expect(res.status).toBe(200);
      expect(res.body.data?.linkedinUrl).toBe("https://linkedin.example/in/candidate");
      expect(res.body.data?.fullName).toBe("Integration Candidate Updated");
    });

    it("PATCH /api/profiles/individual/me returns 404 when profile row is missing", async () => {
      const email = `patch-no-row.${Date.now()}@integration.test`;
      const { token } = await seedUser(email, "INDIVIDUAL");
      const res = await request(app)
        .patch("/api/profiles/individual/me")
        .set("Authorization", `Bearer ${token}`)
        .send({ fullName: "Nope" });
      expect(res.status).toBe(404);
      expect(res.body.error?.code).toBe("PROFILE_NOT_FOUND");
    });

    it("GET /api/profiles/company/me returns 404 when company profile is missing", async () => {
      const email = `co-noprofile.${Date.now()}@integration.test`;
      const { token } = await seedUser(email, "COMPANY");
      const res = await request(app)
        .get("/api/profiles/company/me")
        .set("Authorization", `Bearer ${token}`);
      expect(res.status).toBe(404);
      expect(res.body.error?.code).toBe("PROFILE_NOT_FOUND");
    });

    it("POST /api/profiles/company creates profile with optional fields", async () => {
      const email = `create-co.${Date.now()}@integration.test`;
      const { token } = await seedUser(email, "COMPANY");
      const res = await request(app)
        .post("/api/profiles/company")
        .set("Authorization", `Bearer ${token}`)
        .send({
          companyName: "NewCo Integration",
          industry: "Software",
        });
      expect(res.status).toBe(201);
      expect(res.body.data?.companyName).toBe("NewCo Integration");
      expect(res.body.data?.industry).toBe("Software");
    });

    it("POST /api/profiles/company returns 409 when profile already exists", async () => {
      const res = await request(app)
        .post("/api/profiles/company")
        .set("Authorization", `Bearer ${companyToken}`)
        .send({ companyName: "Another Name" });
      expect(res.status).toBe(409);
      expect(res.body.error?.code).toBe("PROFILE_ALREADY_EXISTS");
    });

    it("PATCH /api/profiles/company/me maps empty optional strings to null", async () => {
      const res = await request(app)
        .patch("/api/profiles/company/me")
        .set("Authorization", `Bearer ${companyToken}`)
        .send({ website: "", industry: "" });
      expect(res.status).toBe(200);
      expect(res.body.data?.website).toBeNull();
      expect(res.body.data?.industry).toBeNull();
    });

    it("PATCH /api/profiles/company/me returns 404 when profile row is missing", async () => {
      const email = `patch-co-no-row.${Date.now()}@integration.test`;
      const { token } = await seedUser(email, "COMPANY");
      const res = await request(app)
        .patch("/api/profiles/company/me")
        .set("Authorization", `Bearer ${token}`)
        .send({ companyName: "Missing" });
      expect(res.status).toBe(404);
      expect(res.body.error?.code).toBe("PROFILE_NOT_FOUND");
    });

    it("POST /api/profiles/individual returns 403 for COMPANY token (requireRole)", async () => {
      const res = await request(app)
        .post("/api/profiles/individual")
        .set("Authorization", `Bearer ${companyToken}`)
        .send({ fullName: "Wrong Role" });
      expect(res.status).toBe(403);
      expect(res.body.error?.code).toBe("FORBIDDEN");
    });

    it("GET /api/profiles/individual/me returns 403 for COMPANY token", async () => {
      const res = await request(app)
        .get("/api/profiles/individual/me")
        .set("Authorization", `Bearer ${companyToken}`);
      expect(res.status).toBe(403);
    });

    it("POST /api/profiles/company returns 403 for INDIVIDUAL token", async () => {
      const res = await request(app)
        .post("/api/profiles/company")
        .set("Authorization", `Bearer ${individualToken}`)
        .send({ companyName: "Wrong" });
      expect(res.status).toBe(403);
    });

    it("GET /api/profiles/company/me returns 403 for INDIVIDUAL token", async () => {
      const res = await request(app)
        .get("/api/profiles/company/me")
        .set("Authorization", `Bearer ${individualToken}`);
      expect(res.status).toBe(403);
    });

    it("POST /api/profiles/individual succeeds for ADMIN without individual profile", async () => {
      const res = await request(app)
        .post("/api/profiles/individual")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ fullName: "Admin Individual Profile" });
      expect(res.status).toBe(201);
      expect(res.body.data?.fullName).toBe("Admin Individual Profile");
    });

    it("profilesService.createIndividualProfile throws FORBIDDEN for COMPANY role", async () => {
      await expect(
        profilesService.createIndividualProfile(companyId, "COMPANY", { fullName: "x" })
      ).rejects.toMatchObject({
        name: "ApiError",
        statusCode: 403,
        code: "FORBIDDEN",
      });
    });

    it("profilesService.updateIndividualProfileMe throws FORBIDDEN for COMPANY role", async () => {
      await expect(
        profilesService.updateIndividualProfileMe(companyId, "COMPANY", { fullName: "x" })
      ).rejects.toMatchObject({ statusCode: 403, code: "FORBIDDEN" });
    });

    it("profilesService.createCompanyProfile throws FORBIDDEN for INDIVIDUAL role", async () => {
      await expect(
        profilesService.createCompanyProfile(individualId, "INDIVIDUAL", { companyName: "x" })
      ).rejects.toMatchObject({ statusCode: 403, code: "FORBIDDEN" });
    });

    it("profilesService.updateCompanyProfileMe throws FORBIDDEN for INDIVIDUAL role", async () => {
      await expect(
        profilesService.updateCompanyProfileMe(individualId, "INDIVIDUAL", { companyName: "x" })
      ).rejects.toMatchObject({ statusCode: 403, code: "FORBIDDEN" });
    });

    it("profilesService.updateIndividualProfileMe throws PROFILE_NOT_FOUND without row", async () => {
      const email = `svc-indiv-404.${Date.now()}@integration.test`;
      const { user } = await seedUser(email, "INDIVIDUAL");
      const userId = user.id;
      await expect(
        profilesService.updateIndividualProfileMe(userId, "INDIVIDUAL", { fullName: "x" })
      ).rejects.toMatchObject({ statusCode: 404, code: "PROFILE_NOT_FOUND" });
    });

    it("profilesService.updateCompanyProfileMe throws PROFILE_NOT_FOUND without row", async () => {
      const email = `svc-co-404.${Date.now()}@integration.test`;
      const { user } = await seedUser(email, "COMPANY");
      const userId = user.id;
      await expect(
        profilesService.updateCompanyProfileMe(userId, "COMPANY", { companyName: "x" })
      ).rejects.toMatchObject({ statusCode: 404, code: "PROFILE_NOT_FOUND" });
    });
  });

  (selectedModules.has("M3") ? describe : describe.skip)("M3 — Tracks & tasks (public + admin CRUD)", () => {
    it("GET /api/tracks lists seeded track", async () => {
      const res = await request(app).get("/api/tracks");
      expect(res.status).toBe(200);
      const data = res.body.data as Array<{
        id: string;
        title: string;
        slug: string;
        description: string | null;
      }>;
      expect(data.length).toBeGreaterThanOrEqual(1);
      const titles = data.map((t) => t.title);
      expect([...titles].sort((a, b) => a.localeCompare(b))).toEqual(titles);
      const slugs = data.map((t) => t.slug);
      expect(slugs).toContain(trackSlug);
    });

    it("GET /api/tracks/:slugOrId resolves by slug", async () => {
      const res = await request(app).get(`/api/tracks/${trackSlug}`);
      expect(res.status).toBe(200);
      expect(res.body.data?.id).toBe(trackId);
    });

    it("GET /api/tracks/:slugOrId resolves by UUID (service UUID branch)", async () => {
      const res = await request(app).get(`/api/tracks/${trackId}`);
      expect(res.status).toBe(200);
      expect(res.body.data?.slug).toBe(trackSlug);
    });

    it("GET /api/tracks/:slugOrId returns 404 for unknown slug or UUID", async () => {
      const bySlug = await request(app).get("/api/tracks/no-such-track-slug-999");
      expect(bySlug.status).toBe(404);
      expect(bySlug.body.error?.code).toBe("NOT_FOUND");

      const byId = await request(app).get("/api/tracks/00000000-0000-4000-8000-000000000077");
      expect(byId.status).toBe(404);
      expect(byId.body.error?.code).toBe("NOT_FOUND");
    });

    it("tracksService.getTrackBySlugOrId throws NOT_FOUND for missing slug or id", async () => {
      await expect(tracksService.getTrackBySlugOrId("missing-slug-xyz")).rejects.toMatchObject({
        statusCode: 404,
        code: "NOT_FOUND",
      });
      await expect(
        tracksService.getTrackBySlugOrId("00000000-0000-4000-8000-000000000088")
      ).rejects.toMatchObject({ statusCode: 404, code: "NOT_FOUND" });
    });

    it("GET /api/tasks filters published for anonymous", async () => {
      const res = await request(app).get("/api/tasks").query({ trackId });
      expect(res.status).toBe(200);
      const ids = (res.body.data as Array<{ id: string }>).map((t) => t.id);
      expect(ids).toContain(publishedTaskId);
      expect(ids).not.toContain(draftTaskId);
    });

    it("GET /api/tasks/:taskId returns published task", async () => {
      const res = await request(app).get(`/api/tasks/${publishedTaskId}`);
      expect(res.status).toBe(200);
      expect(res.body.data?.slug).toBe(publishedTaskSlug);
    });

    it("GET /api/tasks/:taskId hides DRAFT (public route does not apply JWT role)", async () => {
      const anon = await request(app).get(`/api/tasks/${draftTaskId}`);
      expect(anon.status).toBe(404);
      // Bearer is ignored on this route — there is no optional auth middleware today.
      const withBearer = await request(app)
        .get(`/api/tasks/${draftTaskId}`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(withBearer.status).toBe(404);
    });

    it("GET /api/tasks returns 400 for invalid list query", async () => {
      const badTrack = await request(app).get("/api/tasks").query({ trackId: "not-a-uuid" });
      expect(badTrack.status).toBe(400);
      expect(badTrack.body.error?.code).toBe("VALIDATION_ERROR");

      const badDiff = await request(app).get("/api/tasks").query({ trackId, difficulty: "NOPE" });
      expect(badDiff.status).toBe(400);
    });

    it("GET /api/tasks returns 404 when trackSlug does not exist", async () => {
      const res = await request(app).get("/api/tasks").query({ trackSlug: "no-such-track-slug-xyz" });
      expect(res.status).toBe(404);
      expect(res.body.error?.code).toBe("NOT_FOUND");
    });

    it("GET /api/tasks resolves list via trackSlug when trackId is absent", async () => {
      const res = await request(app).get("/api/tasks").query({ trackSlug });
      expect(res.status).toBe(200);
      const ids = (res.body.data as Array<{ id: string }>).map((t) => t.id);
      expect(ids).toContain(publishedTaskId);
    });

    it("GET /api/tasks prefers trackId over trackSlug when both are sent", async () => {
      const res = await request(app)
        .get("/api/tasks")
        .query({ trackId, trackSlug: "this-slug-is-ignored-if-trackid-present" });
      expect(res.status).toBe(200);
      const ids = (res.body.data as Array<{ id: string }>).map((t) => t.id);
      expect(ids).toContain(publishedTaskId);
    });

    it("GET /api/tasks filters by difficulty (published tasks only for anonymous)", async () => {
      const beginner = await request(app).get("/api/tasks").query({ trackId, difficulty: "BEGINNER" });
      expect(beginner.status).toBe(200);
      const bIds = (beginner.body.data as Array<{ id: string }>).map((t) => t.id);
      expect(bIds).toContain(publishedTaskId);

      const inter = await request(app).get("/api/tasks").query({ trackId, difficulty: "INTERMEDIATE" });
      expect(inter.status).toBe(200);
      expect((inter.body.data as unknown[]).length).toBe(0);
    });

    it("GET /api/tasks ignores status query for anonymous (still only PUBLISHED)", async () => {
      const res = await request(app).get("/api/tasks").query({ trackId, status: "DRAFT" });
      expect(res.status).toBe(200);
      const ids = (res.body.data as Array<{ id: string }>).map((t) => t.id);
      expect(ids).toContain(publishedTaskId);
      expect(ids).not.toContain(draftTaskId);
    });

    it("GET /api/tasks returns empty when track has no tasks", async () => {
      const orphanTrackId = "00000000-0000-4000-8000-0000000000dd";
      const res = await request(app).get("/api/tasks").query({ trackId: orphanTrackId });
      expect(res.status).toBe(200);
      expect(res.body.data).toEqual([]);
    });

    it("GET /api/tasks/:taskId returns 400 for invalid task id param", async () => {
      const res = await request(app).get("/api/tasks/not-a-uuid");
      expect(res.status).toBe(400);
      expect(res.body.error?.code).toBe("VALIDATION_ERROR");
    });

    it("GET /api/tasks/:taskId returns 404 for unknown task id", async () => {
      const res = await request(app).get("/api/tasks/00000000-0000-4000-8000-0000000000ee");
      expect(res.status).toBe(404);
      expect(res.body.error?.code).toBe("NOT_FOUND");
    });

    it("GET /api/tasks/:taskId includes rubricCriteria when present", async () => {
      await prisma.taskRubricCriterion.create({
        data: {
          taskId: publishedTaskId,
          order: 1,
          title: "Criterion A",
          description: "Integration rubric row",
          maxScore: 10,
        },
      });
      try {
        const res = await request(app).get(`/api/tasks/${publishedTaskId}`);
        expect(res.status).toBe(200);
        const rubric = (res.body.data as { rubricCriteria?: Array<{ title: string; maxScore: number }> })
          .rubricCriteria;
        expect(rubric?.length).toBe(1);
        expect(rubric?.[0]?.title).toBe("Criterion A");
        expect(rubric?.[0]?.maxScore).toBe(10);
      } finally {
        await prisma.taskRubricCriterion.deleteMany({ where: { taskId: publishedTaskId } });
      }
    });

    it("tasksService.listTasks as ADMIN can filter by status=DRAFT", async () => {
      const rows = await tasksService.listTasks("ADMIN", { trackId, status: "DRAFT" });
      expect(rows.some((t) => t.id === draftTaskId)).toBe(true);
      expect(rows.every((t) => t.status === "DRAFT")).toBe(true);
    });

    it("tasksService.getTaskById as ADMIN returns DRAFT detail", async () => {
      const task = await tasksService.getTaskById(draftTaskId, "ADMIN");
      expect(task.status).toBe("DRAFT");
      expect(task.slug).toBe("draft-only");
    });

    it("tasksService.getTaskById throws NOT_FOUND for missing id", async () => {
      await expect(
        tasksService.getTaskById("00000000-0000-4000-8000-0000000000ff", "ADMIN")
      ).rejects.toMatchObject({ statusCode: 404, code: "NOT_FOUND" });
    });

    it("tasksService.createTask throws when trackId is unknown", async () => {
      await expect(
        tasksService.createTask({
          trackId: "00000000-0000-4000-8000-0000000011aa",
          title: "Orphan",
          slug: "orphan-task",
          description: "d",
          difficulty: "BEGINNER",
          instructions: "i",
          status: "DRAFT",
        })
      ).rejects.toMatchObject({ statusCode: 404, code: "NOT_FOUND" });
    });

    it("POST /api/tasks returns 401 without auth", async () => {
      const res = await request(app).post("/api/tasks").send({
        trackId,
        title: "Nope",
        slug: `unauth-${Date.now()}`,
        description: "d",
        instructions: "i",
      });
      expect(res.status).toBe(401);
    });

    it("POST /api/tasks returns 403 for non-ADMIN", async () => {
      const res = await request(app)
        .post("/api/tasks")
        .set("Authorization", `Bearer ${individualToken}`)
        .send({
          trackId,
          title: "Nope",
          slug: `indiv-${Date.now()}`,
          description: "d",
          instructions: "i",
        });
      expect(res.status).toBe(403);
      expect(res.body.error?.code).toBe("FORBIDDEN");
    });

    it("POST /api/tasks returns 404 when trackId does not exist", async () => {
      const res = await request(app)
        .post("/api/tasks")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          trackId: "00000000-0000-4000-8000-0000000011bb",
          title: "No track",
          slug: `no-track-${Date.now()}`,
          description: "d",
          instructions: "i",
        });
      expect(res.status).toBe(404);
      expect(res.body.error?.code).toBe("NOT_FOUND");
    });

    it("POST /api/tasks returns 409 when slug is taken in the same track", async () => {
      const res = await request(app)
        .post("/api/tasks")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          trackId,
          title: "Duplicate slug attempt",
          slug: publishedTaskSlug,
          description: "d",
          instructions: "i",
        });
      expect(res.status).toBe(409);
      expect(res.body.error?.code).toBe("SLUG_TAKEN");
    });

    it("POST /api/tasks returns 400 for invalid body", async () => {
      const res = await request(app)
        .post("/api/tasks")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          trackId,
          title: "",
          slug: "Bad_Slug",
          description: "d",
          instructions: "i",
        });
      expect(res.status).toBe(400);
      expect(res.body.error?.code).toBe("VALIDATION_ERROR");
    });

    it("PATCH /api/tasks/:taskId returns 401 without auth", async () => {
      const res = await request(app).patch(`/api/tasks/${publishedTaskId}`).send({ title: "Hack" });
      expect(res.status).toBe(401);
    });

    it("PATCH /api/tasks/:taskId returns 403 for non-ADMIN", async () => {
      const res = await request(app)
        .patch(`/api/tasks/${publishedTaskId}`)
        .set("Authorization", `Bearer ${individualToken}`)
        .send({ title: "Hack" });
      expect(res.status).toBe(403);
    });

    it("PATCH /api/tasks/:taskId returns 404 for unknown task", async () => {
      const res = await request(app)
        .patch("/api/tasks/00000000-0000-4000-8000-0000000011cc")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ title: "Missing" });
      expect(res.status).toBe(404);
    });

    it("PATCH /api/tasks/:taskId returns 400 for invalid param or body", async () => {
      const badParam = await request(app)
        .patch("/api/tasks/not-a-uuid")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ title: "x" });
      expect(badParam.status).toBe(400);

      const badSlug = await request(app)
        .patch(`/api/tasks/${publishedTaskId}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ slug: "bad_slug" });
      expect(badSlug.status).toBe(400);
    });

    it("PATCH /api/tasks/:taskId updates fields and returns detail with rubric include", async () => {
      const create = await request(app)
        .post("/api/tasks")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          trackId,
          title: "Patch Target",
          slug: `patch-target-${Date.now()}`,
          description: "Original",
          instructions: "Steps",
          expectedOutput: "Out",
          status: "DRAFT",
        });
      expect(create.status).toBe(201);
      const taskId = (create.body.data as { id: string }).id;

      const patch = await request(app)
        .patch(`/api/tasks/${taskId}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          title: "Patched Title",
          status: "PUBLISHED",
          description: "Updated description",
        });
      expect(patch.status).toBe(200);
      expect((patch.body.data as { title: string; status: string }).title).toBe("Patched Title");
      expect((patch.body.data as { status: string }).status).toBe("PUBLISHED");
    });

    it("PATCH /api/tasks/:taskId returns 409 when slug collides in the same track", async () => {
      const ts = Date.now();
      const a = await request(app)
        .post("/api/tasks")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          trackId,
          title: "Slug A",
          slug: `slug-a-${ts}`,
          description: "d",
          instructions: "i",
          status: "DRAFT",
        });
      const b = await request(app)
        .post("/api/tasks")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          trackId,
          title: "Slug B",
          slug: `slug-b-${ts}`,
          description: "d",
          instructions: "i",
          status: "DRAFT",
        });
      expect(a.status).toBe(201);
      expect(b.status).toBe(201);
      const bId = (b.body.data as { id: string }).id;

      const res = await request(app)
        .patch(`/api/tasks/${bId}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ slug: `slug-a-${ts}` });
      expect(res.status).toBe(409);
      expect(res.body.error?.code).toBe("SLUG_TAKEN");
    });

    it("tasksService.updateTask throws NOT_FOUND for missing task", async () => {
      await expect(
        tasksService.updateTask("00000000-0000-4000-8000-0000000011dd", { title: "x" })
      ).rejects.toMatchObject({ statusCode: 404, code: "NOT_FOUND" });
    });

    it("POST /api/tracks creates track (ADMIN)", async () => {
      const res = await request(app)
        .post("/api/tracks")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          title: "Admin Created Track",
          slug: `admin-track-${Date.now()}`,
          description: "via API",
        });
      expect(res.status).toBe(201);
      expect(res.body.data?.slug).toBeTruthy();
    });

    it("POST /api/tracks creates track without optional description", async () => {
      const slug = `no-desc-track-${Date.now()}`;
      const res = await request(app)
        .post("/api/tracks")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          title: "No Description Track",
          slug,
        });
      expect(res.status).toBe(201);
      expect((res.body.data as { description: string | null }).description).toBeNull();
    });

    it("POST /api/tracks returns 401 without auth", async () => {
      const res = await request(app).post("/api/tracks").send({
        title: "X",
        slug: `unauth-trk-${Date.now()}`,
      });
      expect(res.status).toBe(401);
      expect(res.body.error?.code).toBe("UNAUTHORIZED");
    });

    it("POST /api/tracks returns 403 for non-ADMIN", async () => {
      const res = await request(app)
        .post("/api/tracks")
        .set("Authorization", `Bearer ${individualToken}`)
        .send({
          title: "X",
          slug: `indiv-trk-${Date.now()}`,
        });
      expect(res.status).toBe(403);
      expect(res.body.error?.code).toBe("FORBIDDEN");
    });

    it("POST /api/tracks returns 409 when slug is already taken", async () => {
      const res = await request(app)
        .post("/api/tracks")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          title: "Duplicate slug",
          slug: trackSlug,
          description: "collision",
        });
      expect(res.status).toBe(409);
      expect(res.body.error?.code).toBe("SLUG_TAKEN");
    });

    it("POST /api/tracks returns 400 for invalid body", async () => {
      const emptyTitle = await request(app)
        .post("/api/tracks")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          title: "",
          slug: `ok-slug-${Date.now()}`,
        });
      expect(emptyTitle.status).toBe(400);
      expect(emptyTitle.body.error?.code).toBe("VALIDATION_ERROR");

      const badSlug = await request(app)
        .post("/api/tracks")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          title: "Valid title",
          slug: "bad_slug_format",
        });
      expect(badSlug.status).toBe(400);
    });

    it("tracksService.createTrack throws SLUG_TAKEN for duplicate slug", async () => {
      await expect(
        tracksService.createTrack({
          title: "Dup",
          slug: trackSlug,
        })
      ).rejects.toMatchObject({ statusCode: 409, code: "SLUG_TAKEN" });
    });

    it("PATCH /api/tracks/:trackId returns 401 without auth", async () => {
      const res = await request(app).patch(`/api/tracks/${trackId}`).send({ title: "Hack" });
      expect(res.status).toBe(401);
    });

    it("PATCH /api/tracks/:trackId returns 403 for non-ADMIN", async () => {
      const res = await request(app)
        .patch(`/api/tracks/${trackId}`)
        .set("Authorization", `Bearer ${individualToken}`)
        .send({ title: "Hack" });
      expect(res.status).toBe(403);
    });

    it("PATCH /api/tracks/:trackId returns 404 for unknown track", async () => {
      const res = await request(app)
        .patch("/api/tracks/00000000-0000-4000-8000-000000000099")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ title: "Missing" });
      expect(res.status).toBe(404);
      expect(res.body.error?.code).toBe("NOT_FOUND");
    });

    it("PATCH /api/tracks/:trackId returns 400 for invalid param or body", async () => {
      const badParam = await request(app)
        .patch("/api/tracks/not-a-uuid")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ title: "x" });
      expect(badParam.status).toBe(400);

      const badSlug = await request(app)
        .patch(`/api/tracks/${trackId}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ slug: "bad_slug" });
      expect(badSlug.status).toBe(400);
    });

    it("PATCH /api/tracks/:trackId updates title and description", async () => {
      const create = await request(app)
        .post("/api/tracks")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          title: "Patch Track Original",
          slug: `patch-trk-${Date.now()}`,
          description: "before",
        });
      expect(create.status).toBe(201);
      const id = (create.body.data as { id: string }).id;

      const patch = await request(app)
        .patch(`/api/tracks/${id}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          title: "Patch Track Updated",
          description: "after",
        });
      expect(patch.status).toBe(200);
      const body = patch.body.data as { title: string; description: string };
      expect(body.title).toBe("Patch Track Updated");
      expect(body.description).toBe("after");
    });

    it("PATCH /api/tracks/:trackId allows repeating the same slug (no SLUG_TAKEN branch)", async () => {
      const slug = `same-slug-${Date.now()}`;
      const create = await request(app)
        .post("/api/tracks")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          title: "Same Slug Track",
          slug,
        });
      expect(create.status).toBe(201);
      const id = (create.body.data as { id: string }).id;

      const patch = await request(app)
        .patch(`/api/tracks/${id}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ slug, title: "Renamed Title Only" });
      expect(patch.status).toBe(200);
      expect((patch.body.data as { slug: string; title: string }).slug).toBe(slug);
      expect((patch.body.data as { title: string }).title).toBe("Renamed Title Only");
    });

    it("PATCH /api/tracks/:trackId returns 409 when slug collides with another track", async () => {
      const ts = Date.now();
      const a = await request(app)
        .post("/api/tracks")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          title: "Track A",
          slug: `trk-a-${ts}`,
        });
      const b = await request(app)
        .post("/api/tracks")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          title: "Track B",
          slug: `trk-b-${ts}`,
        });
      expect(a.status).toBe(201);
      expect(b.status).toBe(201);
      const bId = (b.body.data as { id: string }).id;

      const res = await request(app)
        .patch(`/api/tracks/${bId}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ slug: `trk-a-${ts}` });
      expect(res.status).toBe(409);
      expect(res.body.error?.code).toBe("SLUG_TAKEN");
    });

    it("tracksService.updateTrack throws NOT_FOUND for missing track", async () => {
      await expect(
        tracksService.updateTrack("00000000-0000-4000-8000-0000000000aa", { title: "x" })
      ).rejects.toMatchObject({ statusCode: 404, code: "NOT_FOUND" });
    });

    it("POST /api/tasks creates task (ADMIN)", async () => {
      const res = await request(app)
        .post("/api/tasks")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          trackId,
          title: "API Task",
          slug: `api-task-${Date.now()}`,
          description: "Created in test",
          instructions: "Follow steps",
          status: "DRAFT",
        });
      expect(res.status).toBe(201);
    });

    it("POST /api/admin/tracks mirrors track creation", async () => {
      const res = await request(app)
        .post("/api/admin/tracks")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          title: "Admin Route Track",
          slug: `adm-route-${Date.now()}`,
        });
      expect(res.status).toBe(201);
    });
  });

  (selectedModules.has("M4") ? describe : describe.skip)("M4 — Submissions", () => {
    it("POST /api/submissions creates IN_PROGRESS submission", async () => {
      const res = await request(app)
        .post("/api/submissions")
        .set("Authorization", `Bearer ${individualToken}`)
        .send({
          taskId: publishedTaskId,
          repoUrl: "https://github.com/example/repo",
          explanation: "Integration submission",
        });
      expect(res.status).toBe(201);
      submissionId = res.body.data.id;
      expect(res.body.data.status).toBe("IN_PROGRESS");
    });

    it("GET /api/submissions/me lists submission", async () => {
      const res = await request(app)
        .get("/api/submissions/me")
        .set("Authorization", `Bearer ${individualToken}`);
      expect(res.status).toBe(200);
      const ids = (res.body.data as Array<{ id: string }>).map((s) => s.id);
      expect(ids).toContain(submissionId);
    });

    it("GET /api/submissions/me/:submissionId returns detail", async () => {
      const res = await request(app)
        .get(`/api/submissions/me/${submissionId}`)
        .set("Authorization", `Bearer ${individualToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data?.id).toBe(submissionId);
    });

    it("PATCH /api/submissions/me/:id/submit marks SUBMITTED", async () => {
      const res = await request(app)
        .patch(`/api/submissions/me/${submissionId}/submit`)
        .set("Authorization", `Bearer ${individualToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data?.status).toBe("SUBMITTED");
    });

    it("POST /api/submissions returns 401 without auth", async () => {
      const res = await request(app).post("/api/submissions").send({
        taskId: publishedTaskId,
        repoUrl: "https://github.com/example/no-auth",
      });
      expect(res.status).toBe(401);
    });

    it("GET /api/submissions/me returns 401 without auth", async () => {
      const res = await request(app).get("/api/submissions/me");
      expect(res.status).toBe(401);
    });

    it("GET /api/submissions/me returns 200 for authenticated user (may be empty for COMPANY)", async () => {
      const res = await request(app)
        .get("/api/submissions/me")
        .set("Authorization", `Bearer ${companyToken}`);
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);
    });

    it("POST /api/submissions returns 404 when task does not exist", async () => {
      const res = await request(app)
        .post("/api/submissions")
        .set("Authorization", `Bearer ${individualToken}`)
        .send({
          taskId: "00000000-0000-4000-8000-000000000001",
          repoUrl: "https://github.com/example/orphan-task",
        });
      expect(res.status).toBe(404);
      expect(res.body.error?.code).toBe("NOT_FOUND");
    });

    it("POST /api/submissions returns 403 TASK_NOT_PUBLISHED for DRAFT task (INDIVIDUAL)", async () => {
      const res = await request(app)
        .post("/api/submissions")
        .set("Authorization", `Bearer ${individualToken}`)
        .send({
          taskId: draftTaskId,
          repoUrl: "https://github.com/example/draft-task",
        });
      expect(res.status).toBe(403);
      expect(res.body.error?.code).toBe("TASK_NOT_PUBLISHED");
    });

    it("POST /api/submissions allows ADMIN to create submission for a DRAFT task", async () => {
      const res = await request(app)
        .post("/api/submissions")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          taskId: draftTaskId,
          repoUrl: "https://github.com/example/admin-on-draft",
        });
      expect(res.status).toBe(201);
      expect(res.body.data?.status).toBe("IN_PROGRESS");
      expect(res.body.data?.task?.status).toBe("DRAFT");
    });

    it("POST /api/submissions accepts optional empty repoUrl, explanation omitted, and assets", async () => {
      const res = await request(app)
        .post("/api/submissions")
        .set("Authorization", `Bearer ${individualToken}`)
        .send({
          taskId: publishedTaskId,
          repoUrl: "",
          assets: [
            {
              kind: "LINK",
              url: "https://example.com/asset",
              filename: "readme.md",
            },
          ],
        });
      expect(res.status).toBe(201);
      const data = res.body.data as {
        repoUrl: string | null;
        attemptNumber: number;
        assets: Array<{ kind: string }>;
      };
      expect(data.attemptNumber).toBe(2);
      expect(data.repoUrl).toBeNull();
      expect(data.assets.length).toBe(1);
      expect(data.assets[0]?.kind).toBe("LINK");
    });

    it("POST /api/submissions increments attemptNumber for further repeats on the same task", async () => {
      const res = await request(app)
        .post("/api/submissions")
        .set("Authorization", `Bearer ${individualToken}`)
        .send({
          taskId: publishedTaskId,
          repoUrl: "https://github.com/example/attempt-three",
        });
      expect(res.status).toBe(201);
      expect(res.body.data?.attemptNumber).toBe(3);
    });

    it("GET /api/submissions/me lists submissions ordered by createdAt desc", async () => {
      const res = await request(app)
        .get("/api/submissions/me")
        .set("Authorization", `Bearer ${individualToken}`);
      expect(res.status).toBe(200);
      const rows = res.body.data as Array<{ id: string; createdAt: string }>;
      expect(rows.length).toBeGreaterThanOrEqual(2);
      const times = rows.map((r) => new Date(r.createdAt).getTime());
      expect([...times].sort((a, b) => b - a)).toEqual(times);
    });

    it("POST /api/submissions returns 400 for invalid body", async () => {
      const missing = await request(app)
        .post("/api/submissions")
        .set("Authorization", `Bearer ${individualToken}`)
        .send({ repoUrl: "https://github.com/example/missing-task" });
      expect(missing.status).toBe(400);

      const badUrl = await request(app)
        .post("/api/submissions")
        .set("Authorization", `Bearer ${individualToken}`)
        .send({
          taskId: publishedTaskId,
          repoUrl: "not-a-url",
        });
      expect(badUrl.status).toBe(400);
    });

    it("GET /api/submissions/me/:submissionId returns 404 for unknown id", async () => {
      const res = await request(app)
        .get("/api/submissions/me/00000000-0000-4000-8000-000000000002")
        .set("Authorization", `Bearer ${individualToken}`);
      expect(res.status).toBe(404);
    });

    it("GET /api/submissions/me/:submissionId returns 400 for invalid param", async () => {
      const res = await request(app)
        .get("/api/submissions/me/not-a-uuid")
        .set("Authorization", `Bearer ${individualToken}`);
      expect(res.status).toBe(400);
    });

    it("GET /api/submissions/me/:submissionId returns 404 for another user's submission", async () => {
      const res = await request(app)
        .get(`/api/submissions/me/${submissionId}`)
        .set("Authorization", `Bearer ${companyToken}`);
      expect(res.status).toBe(404);
    });

    it("GET /api/submissions/me/:submissionId allows ADMIN to read any user's submission", async () => {
      const res = await request(app)
        .get(`/api/submissions/me/${submissionId}`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data?.id).toBe(submissionId);
    });

    it("PATCH /api/submissions/me/:id/submit returns 400 when submission is not IN_PROGRESS", async () => {
      const res = await request(app)
        .patch(`/api/submissions/me/${submissionId}/submit`)
        .set("Authorization", `Bearer ${individualToken}`);
      expect(res.status).toBe(400);
      expect(res.body.error?.code).toBe("INVALID_STATUS");
    });

    it("PATCH /api/submissions/me/:id/submit returns 404 for unknown submission", async () => {
      const res = await request(app)
        .patch("/api/submissions/me/00000000-0000-4000-8000-000000000003/submit")
        .set("Authorization", `Bearer ${individualToken}`);
      expect(res.status).toBe(404);
    });

    it("PATCH /api/submissions/me/:id/submit returns 403 for COMPANY", async () => {
      const res = await request(app)
        .patch(`/api/submissions/me/${submissionId}/submit`)
        .set("Authorization", `Bearer ${companyToken}`);
      expect(res.status).toBe(403);
    });

    it("PATCH /api/submissions/me/:id/submit returns 401 without auth", async () => {
      const res = await request(app).patch(`/api/submissions/me/${submissionId}/submit`);
      expect(res.status).toBe(401);
    });

    it("submissionsService.createSubmission rejects COMPANY role at service layer", async () => {
      await expect(
        submissionsService.createSubmission(companyId, "COMPANY", {
          taskId: publishedTaskId,
          repoUrl: "https://github.com/example/svc-blocked",
        })
      ).rejects.toMatchObject({ statusCode: 403, code: "FORBIDDEN" });
    });

    it("COMPANY cannot create submission", async () => {
      const res = await request(app)
        .post("/api/submissions")
        .set("Authorization", `Bearer ${companyToken}`)
        .send({
          taskId: publishedTaskId,
          repoUrl: "https://github.com/example/corp",
        });
      expect(res.status).toBe(403);
    });
  });

  (selectedModules.has("M5") ? describe : describe.skip)("M5 — Evaluations (start → answer → score → finalize → AI generate)", () => {
    it("POST /api/evaluations starts evaluation with manual questions", async () => {
      const res = await request(app)
        .post("/api/evaluations")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          submissionId,
          windowMinutes: 7 * 24 * 60,
          questions: [{ order: 1, prompt: "Why this design?" }],
        });
      expect(res.status).toBe(201);
      evaluationId = res.body.data.evaluation.id;
      expect(res.body.data.questions?.length).toBeGreaterThanOrEqual(1);
      questionId = res.body.data.questions[0].id;
    });

    it("GET /api/evaluations/submission/:submissionId (candidate)", async () => {
      const res = await request(app)
        .get(`/api/evaluations/submission/${submissionId}`)
        .set("Authorization", `Bearer ${individualToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data.evaluation.id).toBe(evaluationId);
    });

    it("GET /api/evaluations/:evaluationId/questions", async () => {
      const res = await request(app)
        .get(`/api/evaluations/${evaluationId}/questions`)
        .set("Authorization", `Bearer ${individualToken}`);
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);
    });

    it("POST /api/evaluations/:id/answers (candidate)", async () => {
      const res = await request(app)
        .post(`/api/evaluations/${evaluationId}/answers`)
        .set("Authorization", `Bearer ${individualToken}`)
        .send({
          answers: [{ questionId, answer: "Because modularity and testability." }],
        });
      expect(res.status).toBe(200);
      expect(res.body.data?.success).toBe(true);
    });

    it("POST /api/evaluations/:id/score-answers (ADMIN, mocked AI)", async () => {
      const res = await request(app)
        .post(`/api/evaluations/${evaluationId}/score-answers`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ submissionWeight: 0.6, answersWeight: 0.4 });
      expect(res.status).toBe(200);
      expect(res.body.data?.finalScore).not.toBeNull();
    });

    it("POST /api/evaluations/:id/finalize completes evaluation", async () => {
      const res = await request(app)
        .post(`/api/evaluations/${evaluationId}/finalize`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data?.status).toBe("COMPLETED");
    });

    it("POST /api/evaluations/:id/questions/generate uses mock AI", async () => {
      const sub = await request(app)
        .post("/api/submissions")
        .set("Authorization", `Bearer ${individualToken}`)
        .send({
          taskId: publishedTaskId,
          repoUrl: "https://github.com/example/second",
        });
      expect(sub.status).toBe(201);
      const sid = sub.body.data.id as string;
      await request(app)
        .patch(`/api/submissions/me/${sid}/submit`)
        .set("Authorization", `Bearer ${individualToken}`);

      const start = await request(app)
        .post("/api/evaluations")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ submissionId: sid, windowMinutes: 60 });
      expect(start.status).toBe(201);
      const eid = start.body.data.evaluation.id as string;
      secondEvaluationId = eid;

      const gen = await request(app)
        .post(`/api/evaluations/${eid}/questions/generate`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ questionCount: 2, overwrite: true });
      expect(gen.status).toBe(200);
      expect(Array.isArray(gen.body.data)).toBe(true);
      expect(gen.body.data.length).toBeGreaterThan(0);
    });

    it("POST /api/evaluations/:id/finalize is idempotent when already finalized", async () => {
      const res = await request(app)
        .post(`/api/evaluations/${evaluationId}/finalize`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data?.status).toBe("COMPLETED");
      expect(res.body.data?.finalizedAt).toBeTruthy();
    });

    it("POST /api/evaluations returns 401 without auth", async () => {
      const res = await request(app).post("/api/evaluations").send({
        submissionId,
        windowMinutes: 60,
      });
      expect(res.status).toBe(401);
    });

    it("POST /api/evaluations returns 404 for unknown submission id", async () => {
      const res = await request(app)
        .post("/api/evaluations")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          submissionId: "00000000-0000-4000-8000-00000000aa01",
          windowMinutes: 60,
        });
      expect(res.status).toBe(404);
      expect(res.body.error?.code).toBe("NOT_FOUND");
    });

    it("POST /api/evaluations returns 400 when submission is not SUBMITTED", async () => {
      const sub = await request(app)
        .post("/api/submissions")
        .set("Authorization", `Bearer ${individualToken}`)
        .send({
          taskId: publishedTaskId,
          repoUrl: "https://github.com/example/in-progress-only",
        });
      expect(sub.status).toBe(201);
      const sid = sub.body.data.id as string;
      const res = await request(app)
        .post("/api/evaluations")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ submissionId: sid, windowMinutes: 60 });
      expect(res.status).toBe(400);
      expect(res.body.error?.code).toBe("SUBMISSION_NOT_SUBMITTED");
    });

    it("POST /api/evaluations returns 409 when evaluation already exists for submission", async () => {
      const res = await request(app)
        .post("/api/evaluations")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          submissionId,
          windowMinutes: 60,
          questions: [{ order: 1, prompt: "Duplicate?" }],
        });
      expect(res.status).toBe(409);
      expect(res.body.error?.code).toBe("EVALUATION_ALREADY_EXISTS");
    });

    it("POST /api/evaluations starts evaluation without optional manual questions", async () => {
      const sub = await request(app)
        .post("/api/submissions")
        .set("Authorization", `Bearer ${individualToken}`)
        .send({
          taskId: publishedTaskId,
          repoUrl: "https://github.com/example/no-manual-q",
        });
      expect(sub.status).toBe(201);
      const sid = sub.body.data.id as string;
      await request(app)
        .patch(`/api/submissions/me/${sid}/submit`)
        .set("Authorization", `Bearer ${individualToken}`);
      const res = await request(app)
        .post("/api/evaluations")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ submissionId: sid, windowMinutes: 120 });
      expect(res.status).toBe(201);
      expect((res.body.data.questions as unknown[]).length).toBe(0);
    });

    it("evaluationsService.startEvaluation rejects non-ADMIN role", async () => {
      await expect(
        evaluationsService.startEvaluation(individualId, "INDIVIDUAL", {
          submissionId,
          windowMinutes: 60,
        })
      ).rejects.toMatchObject({ statusCode: 403, code: "FORBIDDEN" });
    });

    it("GET /api/evaluations/submission/:id returns 404 for unknown submission", async () => {
      const res = await request(app)
        .get("/api/evaluations/submission/00000000-0000-4000-8000-00000000aa02")
        .set("Authorization", `Bearer ${individualToken}`);
      expect(res.status).toBe(404);
    });

    it("GET /api/evaluations/submission/:id returns 404 for non-owner non-ADMIN", async () => {
      const res = await request(app)
        .get(`/api/evaluations/submission/${submissionId}`)
        .set("Authorization", `Bearer ${companyToken}`);
      expect(res.status).toBe(404);
    });

    it("GET /api/evaluations/submission/:id allows ADMIN to read candidate evaluation", async () => {
      const res = await request(app)
        .get(`/api/evaluations/submission/${submissionId}`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data.evaluation.id).toBe(evaluationId);
    });

    it("GET /api/evaluations/:evaluationId/questions returns 404 for unknown evaluation", async () => {
      const res = await request(app)
        .get("/api/evaluations/00000000-0000-4000-8000-00000000aa03/questions")
        .set("Authorization", `Bearer ${individualToken}`);
      expect(res.status).toBe(404);
    });

    it("GET /api/evaluations/:evaluationId/questions returns 404 for non-owner non-ADMIN", async () => {
      const res = await request(app)
        .get(`/api/evaluations/${evaluationId}/questions`)
        .set("Authorization", `Bearer ${companyToken}`);
      expect(res.status).toBe(404);
    });

    it("GET /api/evaluations/:evaluationId/questions allows ADMIN without ownership", async () => {
      const res = await request(app)
        .get(`/api/evaluations/${evaluationId}/questions`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);
    });

    it("POST /api/evaluations/:id/answers returns 400 when evaluation is finalized", async () => {
      const res = await request(app)
        .post(`/api/evaluations/${evaluationId}/answers`)
        .set("Authorization", `Bearer ${individualToken}`)
        .send({
          answers: [{ questionId, answer: "Too late" }],
        });
      expect(res.status).toBe(400);
      expect(res.body.error?.code).toBe("EVALUATION_FINALIZED");
    });

    it("POST /api/evaluations/:id/answers returns 400 when evaluation window is closed", async () => {
      await prisma.evaluation.update({
        where: { id: secondEvaluationId },
        data: { windowEnd: new Date(Date.now() - 60_000) },
      });
      const qs = await prisma.evaluationQuestion.findMany({
        where: { evaluationId: secondEvaluationId },
        orderBy: { order: "asc" },
      });
      expect(qs.length).toBeGreaterThan(0);
      const res = await request(app)
        .post(`/api/evaluations/${secondEvaluationId}/answers`)
        .set("Authorization", `Bearer ${individualToken}`)
        .send({
          answers: [{ questionId: qs[0]!.id, answer: "After window" }],
        });
      expect(res.status).toBe(400);
      expect(res.body.error?.code).toBe("WINDOW_CLOSED");
    });

    it("POST /api/evaluations/:id/questions/generate returns 409 when questions exist and overwrite is false", async () => {
      const res = await request(app)
        .post(`/api/evaluations/${secondEvaluationId}/questions/generate`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ questionCount: 2 });
      expect(res.status).toBe(409);
      expect(res.body.error?.code).toBe("QUESTIONS_ALREADY_EXIST");
    });

    it("POST /api/evaluations/:id/questions/generate returns 403 for non-ADMIN", async () => {
      const res = await request(app)
        .post(`/api/evaluations/${secondEvaluationId}/questions/generate`)
        .set("Authorization", `Bearer ${individualToken}`)
        .send({ questionCount: 1, overwrite: true });
      expect(res.status).toBe(403);
    });

    it("POST /api/evaluations/:id/score-answers returns 403 for non-ADMIN", async () => {
      const res = await request(app)
        .post(`/api/evaluations/${evaluationId}/score-answers`)
        .set("Authorization", `Bearer ${individualToken}`)
        .send({ submissionWeight: 0.5, answersWeight: 0.5 });
      expect(res.status).toBe(403);
    });

    it("POST /api/evaluations/:id/finalize returns 403 for non-ADMIN", async () => {
      const res = await request(app)
        .post(`/api/evaluations/${evaluationId}/finalize`)
        .set("Authorization", `Bearer ${individualToken}`);
      expect(res.status).toBe(403);
    });

    it("POST /api/evaluations/:id/score-answers returns 400 when weights sum to zero", async () => {
      const res = await request(app)
        .post(`/api/evaluations/${evaluationId}/score-answers`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ submissionWeight: 0, answersWeight: 0 });
      expect(res.status).toBe(400);
      expect(res.body.error?.code).toBe("BAD_REQUEST");
    });

    it("POST /api/evaluations/:id/score-answers returns 400 when there are no candidate answers", async () => {
      const sub = await request(app)
        .post("/api/submissions")
        .set("Authorization", `Bearer ${individualToken}`)
        .send({
          taskId: publishedTaskId,
          repoUrl: "https://github.com/example/no-answers-score",
        });
      expect(sub.status).toBe(201);
      const sid = sub.body.data.id as string;
      await request(app)
        .patch(`/api/submissions/me/${sid}/submit`)
        .set("Authorization", `Bearer ${individualToken}`);
      const start = await request(app)
        .post("/api/evaluations")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          submissionId: sid,
          windowMinutes: 60,
          questions: [{ order: 1, prompt: "Unanswered" }],
        });
      expect(start.status).toBe(201);
      const eid = start.body.data.evaluation.id as string;
      const res = await request(app)
        .post(`/api/evaluations/${eid}/score-answers`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ submissionWeight: 0.6, answersWeight: 0.4 });
      expect(res.status).toBe(400);
      expect(res.body.error?.code).toBe("NO_ANSWERS");
    });

    it("POST /api/evaluations/:id/finalize returns 400 when evaluation is not scored", async () => {
      const sub = await request(app)
        .post("/api/submissions")
        .set("Authorization", `Bearer ${individualToken}`)
        .send({
          taskId: publishedTaskId,
          repoUrl: "https://github.com/example/not-scored-fin",
        });
      expect(sub.status).toBe(201);
      const sid = sub.body.data.id as string;
      await request(app)
        .patch(`/api/submissions/me/${sid}/submit`)
        .set("Authorization", `Bearer ${individualToken}`);
      const start = await request(app)
        .post("/api/evaluations")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          submissionId: sid,
          windowMinutes: 60,
          questions: [{ order: 1, prompt: "Score me first" }],
        });
      expect(start.status).toBe(201);
      const eid = start.body.data.evaluation.id as string;
      const res = await request(app)
        .post(`/api/evaluations/${eid}/finalize`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(res.status).toBe(400);
      expect(res.body.error?.code).toBe("NOT_SCORED");
    });

    it("POST /api/evaluations/:id/answers maps invalid question id to INVALID_QUESTION", async () => {
      const sub = await request(app)
        .post("/api/submissions")
        .set("Authorization", `Bearer ${individualToken}`)
        .send({
          taskId: publishedTaskId,
          repoUrl: "https://github.com/example/invalid-q",
        });
      expect(sub.status).toBe(201);
      const sid = sub.body.data.id as string;
      await request(app)
        .patch(`/api/submissions/me/${sid}/submit`)
        .set("Authorization", `Bearer ${individualToken}`);
      const start = await request(app)
        .post("/api/evaluations")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          submissionId: sid,
          windowMinutes: 60,
          questions: [{ order: 1, prompt: "Real question" }],
        });
      expect(start.status).toBe(201);
      const eid = start.body.data.evaluation.id as string;
      const qid = (start.body.data.questions as Array<{ id: string }>)[0]!.id;
      const res = await request(app)
        .post(`/api/evaluations/${eid}/answers`)
        .set("Authorization", `Bearer ${individualToken}`)
        .send({
          answers: [
            {
              questionId: "00000000-0000-4000-8000-00000000aa04",
              answer: "Wrong id",
            },
          ],
        });
      expect(res.status).toBe(400);
      expect(res.body.error?.code).toBe("INVALID_QUESTION");
      const okAns = await request(app)
        .post(`/api/evaluations/${eid}/answers`)
        .set("Authorization", `Bearer ${individualToken}`)
        .send({
          answers: [{ questionId: qid, answer: "Valid once" }],
        });
      expect(okAns.status).toBe(200);
      const dup = await request(app)
        .post(`/api/evaluations/${eid}/answers`)
        .set("Authorization", `Bearer ${individualToken}`)
        .send({
          answers: [{ questionId: qid, answer: "Again" }],
        });
      expect(dup.status).toBe(409);
      expect(dup.body.error?.code).toBe("ALREADY_ANSWERED");
    });

    it("evaluationsService.submitAnswers rejects wrong candidate userId", async () => {
      await prisma.evaluation.update({
        where: { id: secondEvaluationId },
        data: {
          windowStart: new Date(Date.now() - 120_000),
          windowEnd: new Date(Date.now() + 3_600_000),
        },
      });
      const qs = await prisma.evaluationQuestion.findMany({
        where: { evaluationId: secondEvaluationId },
        orderBy: { order: "asc" },
      });
      expect(qs.length).toBeGreaterThan(0);
      await expect(
        evaluationsService.submitAnswers(
          secondEvaluationId,
          { userId: adminId, role: "INDIVIDUAL" },
          { answers: [{ questionId: qs[0]!.id, answer: "Impersonation" }] }
        )
      ).rejects.toMatchObject({ statusCode: 403, code: "FORBIDDEN" });
    });

    it("POST /api/evaluations returns 400 for invalid body", async () => {
      const res = await request(app)
        .post("/api/evaluations")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({});
      expect(res.status).toBe(400);
      expect(res.body.error?.code).toBe("VALIDATION_ERROR");
    });
  });

  (selectedModules.has("M6") ? describe : describe.skip)("M6 — Skill profiles", () => {
    it("POST /api/skill-profiles/refresh/:trackId recomputes from completed evaluations", async () => {
      const res = await request(app)
        .post(`/api/skill-profiles/refresh/${trackId}`)
        .set("Authorization", `Bearer ${individualToken}`);
      expect(res.status).toBe(201);
      expect(res.body.data?.profile?.completedTaskCount).toBeGreaterThan(0);
    });

    it("GET /api/skill-profiles/me", async () => {
      const res = await request(app)
        .get("/api/skill-profiles/me")
        .set("Authorization", `Bearer ${individualToken}`);
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);
    });

    it("GET /api/skill-profiles/me/:trackId", async () => {
      const res = await request(app)
        .get(`/api/skill-profiles/me/${trackId}`)
        .set("Authorization", `Bearer ${individualToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data?.profile?.track?.id).toBe(trackId);
    });

    it("POST /api/admin/skill-profiles/refresh/:userId/:trackId (ADMIN)", async () => {
      const res = await request(app)
        .post(`/api/admin/skill-profiles/refresh/${individualId}/${trackId}`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(res.status).toBe(201);
      expect(res.body.data?.profile?.userId).toBe(individualId);
    });
  });

  (selectedModules.has("M7") ? describe : describe.skip)("M7 — Company (candidates)", () => {
    it("GET /api/company/candidates returns candidates with skill profiles", async () => {
      const res = await request(app)
        .get("/api/company/candidates")
        .query({ trackId })
        .set("Authorization", `Bearer ${companyToken}`);
      expect(res.status).toBe(200);
      const payload = res.body.data as {
        candidates: Array<{
          user: { id: string; email: string; fullName: string | null };
          track: { id: string; title: string; slug: string };
          verifiedLevel: string;
          averageScore: number | null;
          completedTaskCount: number;
          lastEvaluatedAt: string | null;
        }>;
        count: number;
      };
      const row = payload.candidates.find((r) => r.user.id === individualId);
      expect(row).toBeTruthy();
      expect(row?.track.id).toBe(trackId);
      expect(typeof row?.completedTaskCount).toBe("number");
      expect(row?.completedTaskCount).toBeGreaterThan(0);
      expect(
        row?.averageScore === null || typeof row?.averageScore === "number"
      ).toBe(true);
      expect(
        row?.lastEvaluatedAt === null || typeof row?.lastEvaluatedAt === "string"
      ).toBe(true);
      expect(payload.count).toBe(payload.candidates.length);
    });

    it("GET /api/company/candidates without optional filters lists skill profiles (open list branch)", async () => {
      const res = await request(app)
        .get("/api/company/candidates")
        .set("Authorization", `Bearer ${companyToken}`);
      expect(res.status).toBe(200);
      const payload = res.body.data as {
        candidates: Array<{ user: { id: string } }>;
        count: number;
      };
      expect(payload.count).toBeGreaterThanOrEqual(1);
      expect(payload.candidates.some((r) => r.user.id === individualId)).toBe(true);
    });

    it("GET /api/company/candidates accepts verifiedLevel=BEGINNER when candidate matches", async () => {
      const res = await request(app)
        .get("/api/company/candidates")
        .query({ trackId, verifiedLevel: "BEGINNER" })
        .set("Authorization", `Bearer ${companyToken}`);
      expect(res.status).toBe(200);
      const payload = res.body.data as {
        candidates: Array<{ user: { id: string }; verifiedLevel: string }>;
        count: number;
      };
      expect(payload.count).toBeGreaterThanOrEqual(1);
      expect(payload.candidates.some((c) => c.user.id === individualId)).toBe(true);
      expect(payload.candidates.every((c) => c.verifiedLevel === "BEGINNER")).toBe(true);
    });

    it("GET /api/company/candidates accepts minScore=0 (inclusive lower bound)", async () => {
      const res = await request(app)
        .get("/api/company/candidates")
        .query({ trackId, minScore: 0 })
        .set("Authorization", `Bearer ${companyToken}`);
      expect(res.status).toBe(200);
      expect(
        (res.body.data as { candidates: Array<{ user: { id: string } }> }).candidates.some(
          (r) => r.user.id === individualId
        )
      ).toBe(true);
    });

    it("GET /api/company/candidates returns empty list when no skill profiles match filters", async () => {
      const orphanTrackId = "00000000-0000-4000-8000-0000000000aa";
      const res = await request(app)
        .get("/api/company/candidates")
        .query({ trackId: orphanTrackId })
        .set("Authorization", `Bearer ${companyToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data?.candidates).toEqual([]);
      expect(res.body.data?.count).toBe(0);
    });

    it("GET /api/company/candidates returns empty when minScore is above all candidates", async () => {
      const res = await request(app)
        .get("/api/company/candidates")
        .query({ trackId, minScore: 100 })
        .set("Authorization", `Bearer ${companyToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data?.count).toBe(0);
    });

    it("GET /api/company/candidates returns empty when verifiedLevel filter excludes matches", async () => {
      const res = await request(app)
        .get("/api/company/candidates")
        .query({ trackId, verifiedLevel: "ADVANCED" })
        .set("Authorization", `Bearer ${companyToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data?.count).toBe(0);
    });

    it("GET /api/company/candidates returns 400 for invalid query", async () => {
      const badTrack = await request(app)
        .get("/api/company/candidates")
        .query({ trackId: "not-a-uuid" })
        .set("Authorization", `Bearer ${companyToken}`);
      expect(badTrack.status).toBe(400);
      expect(badTrack.body.error?.code).toBe("VALIDATION_ERROR");

      const badMin = await request(app)
        .get("/api/company/candidates")
        .query({ minScore: "not-a-number" })
        .set("Authorization", `Bearer ${companyToken}`);
      expect(badMin.status).toBe(400);

      const badLevel = await request(app)
        .get("/api/company/candidates")
        .query({ verifiedLevel: "NOPE" })
        .set("Authorization", `Bearer ${companyToken}`);
      expect(badLevel.status).toBe(400);
    });

    it("GET /api/company/candidates returns 400 when minScore is out of 0–100", async () => {
      const high = await request(app)
        .get("/api/company/candidates")
        .query({ trackId, minScore: 101 })
        .set("Authorization", `Bearer ${companyToken}`);
      expect(high.status).toBe(400);

      const low = await request(app)
        .get("/api/company/candidates")
        .query({ trackId, minScore: -1 })
        .set("Authorization", `Bearer ${companyToken}`);
      expect(low.status).toBe(400);
    });

    it("GET /api/company/candidates returns 401 without auth", async () => {
      const list = await request(app).get("/api/company/candidates").query({ trackId });
      expect(list.status).toBe(401);
      expect(list.body.error?.code).toBe("UNAUTHORIZED");

      const detail = await request(app).get(`/api/company/candidates/${individualId}`);
      expect(detail.status).toBe(401);

      const compare = await request(app)
        .get("/api/company/candidates/compare")
        .query({ trackId, userIds: individualId });
      expect(compare.status).toBe(401);
    });

    it("GET /api/company/candidates returns 403 for INDIVIDUAL token", async () => {
      const list = await request(app)
        .get("/api/company/candidates")
        .query({ trackId })
        .set("Authorization", `Bearer ${individualToken}`);
      expect(list.status).toBe(403);
      expect(list.body.error?.code).toBe("FORBIDDEN");

      const detail = await request(app)
        .get(`/api/company/candidates/${individualId}`)
        .set("Authorization", `Bearer ${individualToken}`);
      expect(detail.status).toBe(403);

      const compare = await request(app)
        .get("/api/company/candidates/compare")
        .query({ trackId, userIds: individualId })
        .set("Authorization", `Bearer ${individualToken}`);
      expect(compare.status).toBe(403);
    });

    it("GET /api/company/candidates returns 403 for ADMIN token", async () => {
      const list = await request(app)
        .get("/api/company/candidates")
        .query({ trackId })
        .set("Authorization", `Bearer ${adminToken}`);
      expect(list.status).toBe(403);

      const detail = await request(app)
        .get(`/api/company/candidates/${individualId}`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(detail.status).toBe(403);

      const compare = await request(app)
        .get("/api/company/candidates/compare")
        .query({ trackId, userIds: individualId })
        .set("Authorization", `Bearer ${adminToken}`);
      expect(compare.status).toBe(403);
    });

    it("GET /api/company/candidates/:userId", async () => {
      const res = await request(app)
        .get(`/api/company/candidates/${individualId}`)
        .set("Authorization", `Bearer ${companyToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data?.candidate?.id).toBe(individualId);
      const data = res.body.data as {
        candidate: { email: string; profile: Record<string, unknown> | null };
        skillProfiles: Array<{
          track: { id: string };
          verifiedLevel: string;
          completedTaskCount: number;
          updatedAt: string;
        }>;
        evaluatedSubmissionsSummary: {
          totalEvaluatedTasks: number;
          perTrack: Array<{ track: { id: string }; completedTaskCount: number }>;
          recent: Array<{ evaluationId: string; task: { title: string } }>;
        };
      };
      expect(data.candidate.email).toBeTruthy();
      expect(Array.isArray(data.skillProfiles)).toBe(true);
      expect(data.skillProfiles.length).toBeGreaterThan(0);
      expect(data.skillProfiles.some((p) => p.track.id === trackId)).toBe(true);
      expect(data.evaluatedSubmissionsSummary.totalEvaluatedTasks).toBeGreaterThan(0);
      expect(data.evaluatedSubmissionsSummary.perTrack.length).toBeGreaterThan(0);
      expect(data.evaluatedSubmissionsSummary.recent.length).toBeGreaterThan(0);
    });

    it("GET /api/company/candidates/:userId returns 404 for unknown user id", async () => {
      const res = await request(app)
        .get("/api/company/candidates/00000000-0000-4000-8000-0000000000bb")
        .set("Authorization", `Bearer ${companyToken}`);
      expect(res.status).toBe(404);
      expect(res.body.error?.code).toBe("NOT_FOUND");
    });

    it("GET /api/company/candidates/:userId returns 404 when user is not INDIVIDUAL", async () => {
      const res = await request(app)
        .get(`/api/company/candidates/${companyId}`)
        .set("Authorization", `Bearer ${companyToken}`);
      expect(res.status).toBe(404);
      expect(res.body.error?.code).toBe("NOT_FOUND");
    });

    it("GET /api/company/candidates/:userId returns 404 when candidate has no completed evaluations", async () => {
      const email = `no-eval-candidate.${Date.now()}@integration.test`;
      const { user } = await seedUser(email, "INDIVIDUAL");
      const newUserId = user.id;
      const res = await request(app)
        .get(`/api/company/candidates/${newUserId}`)
        .set("Authorization", `Bearer ${companyToken}`);
      expect(res.status).toBe(404);
      expect(res.body.error?.code).toBe("NOT_FOUND");
    });

    it("GET /api/company/candidates/:userId returns 400 for invalid userId param", async () => {
      const res = await request(app)
        .get("/api/company/candidates/not-a-uuid")
        .set("Authorization", `Bearer ${companyToken}`);
      expect(res.status).toBe(400);
      expect(res.body.error?.code).toBe("VALIDATION_ERROR");
    });

    it("GET /api/company/candidates/compare", async () => {
      const res = await request(app)
        .get("/api/company/candidates/compare")
        .query({ trackId, userIds: `${individualId}` })
        .set("Authorization", `Bearer ${companyToken}`);
      expect(res.status).toBe(200);
    });

    it("GET /api/company/candidates/compare returns 404 when track does not exist", async () => {
      const missingTrackId = "00000000-0000-4000-8000-0000000000cc";
      const res = await request(app)
        .get("/api/company/candidates/compare")
        .query({ trackId: missingTrackId, userIds: individualId })
        .set("Authorization", `Bearer ${companyToken}`);
      expect(res.status).toBe(404);
      expect(res.body.error?.code).toBe("TRACK_NOT_FOUND");
    });

    it("GET /api/company/candidates/compare returns 400 when userIds is missing or empty", async () => {
      const missing = await request(app)
        .get("/api/company/candidates/compare")
        .query({ trackId })
        .set("Authorization", `Bearer ${companyToken}`);
      expect(missing.status).toBe(400);

      const empty = await request(app)
        .get("/api/company/candidates/compare")
        .query({ trackId, userIds: "" })
        .set("Authorization", `Bearer ${companyToken}`);
      expect(empty.status).toBe(400);
    });

    it("GET /api/company/candidates/compare returns 400 for invalid trackId or userIds", async () => {
      const badTrack = await request(app)
        .get("/api/company/candidates/compare")
        .query({ trackId: "not-a-uuid", userIds: individualId })
        .set("Authorization", `Bearer ${companyToken}`);
      expect(badTrack.status).toBe(400);

      const badUser = await request(app)
        .get("/api/company/candidates/compare")
        .query({ trackId, userIds: "not-a-uuid" })
        .set("Authorization", `Bearer ${companyToken}`);
      expect(badUser.status).toBe(400);

      const noTrack = await request(app)
        .get("/api/company/candidates/compare")
        .query({ userIds: individualId })
        .set("Authorization", `Bearer ${companyToken}`);
      expect(noTrack.status).toBe(400);
    });

    it("GET /api/company/candidates/compare returns 400 when more than 20 userIds are provided", async () => {
      const many = Array.from({ length: 21 }, () => crypto.randomUUID()).join(",");
      const res = await request(app)
        .get("/api/company/candidates/compare")
        .query({ trackId, userIds: many })
        .set("Authorization", `Bearer ${companyToken}`);
      expect(res.status).toBe(400);
      expect(res.body.error?.code).toBe("VALIDATION_ERROR");
    });

    it("GET /api/company/candidates/compare preserves query order and allows duplicate userIds", async () => {
      const res = await request(app)
        .get("/api/company/candidates/compare")
        .query({ trackId, userIds: `${individualId},${individualId}` })
        .set("Authorization", `Bearer ${companyToken}`);
      expect(res.status).toBe(200);
      const data = res.body.data as {
        candidates: Array<{ userId: string; averageScore: number | null }>;
      };
      expect(data.candidates).toHaveLength(2);
      expect(data.candidates[0]?.userId).toBe(individualId);
      expect(data.candidates[1]?.userId).toBe(individualId);
      expect(data.candidates[0]?.averageScore).toBe(data.candidates[1]?.averageScore);
    });

    it("GET /api/company/candidates/compare fills unknown user ids with computed UNVERIFIED rows", async () => {
      const stranger = crypto.randomUUID();
      const res = await request(app)
        .get("/api/company/candidates/compare")
        .query({ trackId, userIds: `${individualId},${stranger}` })
        .set("Authorization", `Bearer ${companyToken}`);
      expect(res.status).toBe(200);
      const data = res.body.data as {
        track: { id: string; slug: string };
        candidates: Array<{
          userId: string;
          source: string;
          completedTaskCount: number;
          verifiedLevel: string;
        }>;
      };
      expect(data.track.id).toBe(trackId);
      expect(data.candidates).toHaveLength(2);
      expect(data.candidates[0]?.userId).toBe(individualId);
      expect(data.candidates[1]?.userId).toBe(stranger);
      expect(data.candidates[1]?.source).toBe("computed_from_evaluations");
      expect(data.candidates[1]?.completedTaskCount).toBe(0);
      expect(data.candidates[1]?.verifiedLevel).toBe("UNVERIFIED");
    });

    it("GET /api/company/candidates/compare accepts comma-separated userIds and computed fallback for non-candidate users", async () => {
      const res = await request(app)
        .get("/api/company/candidates/compare")
        .query({ trackId, userIds: `${individualId},${companyId}` })
        .set("Authorization", `Bearer ${companyToken}`);
      expect(res.status).toBe(200);
      const data = res.body.data as {
        candidates: Array<{ userId: string; source: string; verifiedLevel: string }>;
      };
      expect(data.candidates).toHaveLength(2);
      const individualEntry = data.candidates.find((c) => c.userId === individualId);
      const companyEntry = data.candidates.find((c) => c.userId === companyId);
      expect(individualEntry?.source).toBe("skill_profile");
      expect(companyEntry?.source).toBe("computed_from_evaluations");
      expect(companyEntry?.verifiedLevel).toBe("UNVERIFIED");
    });

    it("GET /api/company/candidates/compare accepts repeated userIds query keys (array preprocess)", async () => {
      const res = await request(app)
        .get(
          `/api/company/candidates/compare?trackId=${encodeURIComponent(trackId)}&userIds=${encodeURIComponent(individualId)}&userIds=${encodeURIComponent(companyId)}`
        )
        .set("Authorization", `Bearer ${companyToken}`);
      expect(res.status).toBe(200);
      const data = res.body.data as { candidates: Array<{ userId: string }> };
      expect(data.candidates.map((c) => c.userId)).toEqual([individualId, companyId]);
    });

    it("GET /api/company/candidates/compare uses computed_from_evaluations when skill profile row is missing", async () => {
      await prisma.skillProfile.deleteMany({
        where: { userId: individualId, trackId },
      });
      try {
        const res = await request(app)
          .get("/api/company/candidates/compare")
          .query({ trackId, userIds: individualId })
          .set("Authorization", `Bearer ${companyToken}`);
        expect(res.status).toBe(200);
        const row = (res.body.data as { candidates: Array<{ source: string }> }).candidates[0];
        expect(row?.source).toBe("computed_from_evaluations");
      } finally {
        const refresh = await request(app)
          .post(`/api/admin/skill-profiles/refresh/${individualId}/${trackId}`)
          .set("Authorization", `Bearer ${adminToken}`);
        expect(refresh.status).toBe(201);
      }
    });

    it("GET /api/company/candidates/:userId returns null profile when IndividualProfile row is absent", async () => {
      await prisma.individualProfile.delete({ where: { userId: individualId } });
      try {
        const res = await request(app)
          .get(`/api/company/candidates/${individualId}`)
          .set("Authorization", `Bearer ${companyToken}`);
        expect(res.status).toBe(200);
        expect(res.body.data?.candidate?.profile).toBeNull();
      } finally {
        await prisma.individualProfile.create({
          data: {
            userId: individualId,
            fullName: "Integration Candidate Updated",
          },
        });
      }
    });
  });

  (selectedModules.has("M8") ? describe : describe.skip)("M8 — Admin listings", () => {
    it("GET /api/admin/users", async () => {
      const res = await request(app)
        .get("/api/admin/users")
        .set("Authorization", `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data?.users?.length).toBeGreaterThan(0);
    });

    it("GET /api/admin/users returns limit, offset, count and supports role filter", async () => {
      const filtered = await request(app)
        .get("/api/admin/users")
        .query({ role: "INDIVIDUAL" })
        .set("Authorization", `Bearer ${adminToken}`);
      expect(filtered.status).toBe(200);
      const f = filtered.body.data as {
        users: Array<{ role: string }>;
        limit: number;
        offset: number;
        count: number;
      };
      expect(f.users.length).toBeGreaterThan(0);
      expect(f.users.every((u) => u.role === "INDIVIDUAL")).toBe(true);
      expect(f.limit).toBe(50);
      expect(f.offset).toBe(0);
      expect(f.count).toBe(f.users.length);

      const page = await request(app)
        .get("/api/admin/users")
        .query({ limit: 2, offset: 0 })
        .set("Authorization", `Bearer ${adminToken}`);
      expect(page.status).toBe(200);
      const p = page.body.data as { users: unknown[]; limit: number; offset: number };
      expect(p.limit).toBe(2);
      expect(p.offset).toBe(0);
      expect(p.users.length).toBeLessThanOrEqual(2);
    });

    it("GET /api/admin/users returns empty page when offset is beyond total rows", async () => {
      const res = await request(app)
        .get("/api/admin/users")
        .query({ limit: 50, offset: 10_000 })
        .set("Authorization", `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      const data = res.body.data as { users: unknown[]; count: number };
      expect(data.users).toEqual([]);
      expect(data.count).toBe(0);
    });

    it("GET /api/admin/users returns 400 for invalid query", async () => {
      const badRole = await request(app)
        .get("/api/admin/users")
        .query({ role: "NOT_A_ROLE" })
        .set("Authorization", `Bearer ${adminToken}`);
      expect(badRole.status).toBe(400);

      const badLimit = await request(app)
        .get("/api/admin/users")
        .query({ limit: 0 })
        .set("Authorization", `Bearer ${adminToken}`);
      expect(badLimit.status).toBe(400);

      const highLimit = await request(app)
        .get("/api/admin/users")
        .query({ limit: 101 })
        .set("Authorization", `Bearer ${adminToken}`);
      expect(highLimit.status).toBe(400);
    });

    it("GET /api/admin/users/:userId", async () => {
      const res = await request(app)
        .get(`/api/admin/users/${individualId}`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data?.user?.id).toBe(individualId);
    });

    it("GET /api/admin/users/:userId returns profile and skillProfiles shape", async () => {
      const ind = await request(app)
        .get(`/api/admin/users/${individualId}`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(ind.status).toBe(200);
      const indData = ind.body.data as {
        user: { email: string };
        profiles: { individual: { fullName: string } | null; company: unknown };
        skillProfiles: Array<{ track: { slug: string }; completedTaskCount: number }>;
      };
      expect(indData.user.email).toBeTruthy();
      expect(indData.profiles.individual?.fullName).toBeTruthy();
      expect(Array.isArray(indData.skillProfiles)).toBe(true);

      const co = await request(app)
        .get(`/api/admin/users/${companyId}`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(co.status).toBe(200);
      const coData = co.body.data as {
        user: { role: string };
        profiles: { company: { companyName: string } | null };
      };
      expect(coData.user.role).toBe("COMPANY");
      expect(coData.profiles.company?.companyName).toBeTruthy();
    });

    it("GET /api/admin/users/:userId returns 404 for unknown user", async () => {
      const res = await request(app)
        .get("/api/admin/users/00000000-0000-4000-8000-00000000ad01")
        .set("Authorization", `Bearer ${adminToken}`);
      expect(res.status).toBe(404);
      expect(res.body.error?.code).toBe("NOT_FOUND");
    });

    it("GET /api/admin/users/:userId returns 400 for invalid userId param", async () => {
      const res = await request(app)
        .get("/api/admin/users/not-a-uuid")
        .set("Authorization", `Bearer ${adminToken}`);
      expect(res.status).toBe(400);
      expect(res.body.error?.code).toBe("VALIDATION_ERROR");
    });

    it("GET /api/admin/evaluations", async () => {
      const res = await request(app)
        .get("/api/admin/evaluations")
        .set("Authorization", `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data?.evaluations?.length).toBeGreaterThan(0);
    });

    it("GET /api/admin/evaluations supports status filter and pagination metadata", async () => {
      const completed = await request(app)
        .get("/api/admin/evaluations")
        .query({ status: "COMPLETED" })
        .set("Authorization", `Bearer ${adminToken}`);
      expect(completed.status).toBe(200);
      const c = completed.body.data as {
        evaluations: Array<{ status: string; id: string }>;
        limit: number;
        offset: number;
        count: number;
      };
      expect(c.evaluations.length).toBeGreaterThan(0);
      expect(c.evaluations.every((e) => e.status === "COMPLETED")).toBe(true);
      expect(c.evaluations.some((e) => e.id === evaluationId)).toBe(true);
      expect(c.limit).toBe(50);
      expect(c.count).toBe(c.evaluations.length);

      const pending = await request(app)
        .get("/api/admin/evaluations")
        .query({ status: "PENDING" })
        .set("Authorization", `Bearer ${adminToken}`);
      expect(pending.status).toBe(200);
      const p = pending.body.data as { evaluations: Array<{ status: string }> };
      expect(p.evaluations.every((e) => e.status === "PENDING")).toBe(true);
    });

    it("GET /api/admin/evaluations returns 400 for invalid query", async () => {
      const badStatus = await request(app)
        .get("/api/admin/evaluations")
        .query({ status: "DONE" })
        .set("Authorization", `Bearer ${adminToken}`);
      expect(badStatus.status).toBe(400);

      const badLimit = await request(app)
        .get("/api/admin/evaluations")
        .query({ limit: 201 })
        .set("Authorization", `Bearer ${adminToken}`);
      expect(badLimit.status).toBe(400);
    });

    it("GET /api/admin/evaluations/:id", async () => {
      const res = await request(app)
        .get(`/api/admin/evaluations/${evaluationId}`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data?.evaluation?.id).toBe(evaluationId);
    });

    it("GET /api/admin/evaluations/:id returns nested submission and questions", async () => {
      const res = await request(app)
        .get(`/api/admin/evaluations/${evaluationId}`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      const data = res.body.data as {
        evaluation: { submissionId: string };
        submission: { id: string; user: { email: string }; task: { title: string } };
        questions: Array<{ id: string; prompt: string; answers: unknown[] }>;
      };
      expect(data.submission.id).toBe(data.evaluation.submissionId);
      expect(data.submission.user.email).toBeTruthy();
      expect(data.submission.task.title).toBeTruthy();
      expect(Array.isArray(data.questions)).toBe(true);
      expect(data.questions.length).toBeGreaterThan(0);
    });

    it("GET /api/admin/evaluations/:id returns 404 for unknown evaluation", async () => {
      const res = await request(app)
        .get("/api/admin/evaluations/00000000-0000-4000-8000-00000000ad02")
        .set("Authorization", `Bearer ${adminToken}`);
      expect(res.status).toBe(404);
      expect(res.body.error?.code).toBe("NOT_FOUND");
    });

    it("GET /api/admin/evaluations/:id returns 400 for invalid id param", async () => {
      const res = await request(app)
        .get("/api/admin/evaluations/not-a-uuid")
        .set("Authorization", `Bearer ${adminToken}`);
      expect(res.status).toBe(400);
    });

    it("adminService list/get methods reject non-ADMIN role", async () => {
      await expect(adminService.listUsers("INDIVIDUAL", {})).rejects.toMatchObject({
        statusCode: 403,
        code: "FORBIDDEN",
      });
      await expect(adminService.getUserById("COMPANY", individualId)).rejects.toMatchObject({
        statusCode: 403,
        code: "FORBIDDEN",
      });
      await expect(adminService.listEvaluations("INDIVIDUAL", {})).rejects.toMatchObject({
        statusCode: 403,
        code: "FORBIDDEN",
      });
      await expect(adminService.getEvaluationById("COMPANY", evaluationId)).rejects.toMatchObject({
        statusCode: 403,
        code: "FORBIDDEN",
      });
    });

    it("adminService.getUserById throws NOT_FOUND for missing user", async () => {
      await expect(
        adminService.getUserById("ADMIN", "00000000-0000-4000-8000-00000000ad03")
      ).rejects.toMatchObject({ statusCode: 404, code: "NOT_FOUND" });
    });

    it("adminService.getEvaluationById throws NOT_FOUND for missing evaluation", async () => {
      await expect(
        adminService.getEvaluationById("ADMIN", "00000000-0000-4000-8000-00000000ad04")
      ).rejects.toMatchObject({ statusCode: 404, code: "NOT_FOUND" });
    });

    it("INDIVIDUAL and COMPANY receive 403 on admin user and evaluation routes", async () => {
      const indUsers = await request(app)
        .get("/api/admin/users")
        .set("Authorization", `Bearer ${individualToken}`);
      expect(indUsers.status).toBe(403);

      const coEval = await request(app)
        .get("/api/admin/evaluations")
        .set("Authorization", `Bearer ${companyToken}`);
      expect(coEval.status).toBe(403);

      const indDetail = await request(app)
        .get(`/api/admin/users/${individualId}`)
        .set("Authorization", `Bearer ${individualToken}`);
      expect(indDetail.status).toBe(403);

      const coEvalDetail = await request(app)
        .get(`/api/admin/evaluations/${evaluationId}`)
        .set("Authorization", `Bearer ${companyToken}`);
      expect(coEvalDetail.status).toBe(403);
    });

    it("POST /api/admin/tasks and PATCH /api/admin/tracks/:trackId return 403 for non-ADMIN", async () => {
      const task = await request(app)
        .post("/api/admin/tasks")
        .set("Authorization", `Bearer ${individualToken}`)
        .send({
          trackId,
          title: "Blocked",
          slug: `blocked-${Date.now()}`,
          description: "d",
          instructions: "i",
        });
      expect(task.status).toBe(403);

      const trk = await request(app)
        .patch(`/api/admin/tracks/${trackId}`)
        .set("Authorization", `Bearer ${companyToken}`)
        .send({ title: "Hacked" });
      expect(trk.status).toBe(403);
    });
  });

  (selectedModules.has("M9") ? describe : describe.skip)("M9 — Authorization boundaries", () => {
    it("INDIVIDUAL cannot access POST /api/evaluations (role before body validation)", async () => {
      const res = await request(app)
        .post("/api/evaluations")
        .set("Authorization", `Bearer ${individualToken}`)
        .send({});
      expect(res.status).toBe(403);
      expect(res.body.error?.code).toBe("FORBIDDEN");
    });

    it("anonymous cannot access admin users", async () => {
      const res = await request(app).get("/api/admin/users");
      expect(res.status).toBe(401);
    });

    it("anonymous cannot access admin user detail, evaluations list, or evaluation detail", async () => {
      expect(
        (await request(app).get(`/api/admin/users/${individualId}`)).status
      ).toBe(401);
      expect((await request(app).get("/api/admin/evaluations")).status).toBe(401);
      expect(
        (await request(app).get(`/api/admin/evaluations/${evaluationId}`)).status
      ).toBe(401);
    });
  });
});
