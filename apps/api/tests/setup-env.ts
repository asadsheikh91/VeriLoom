/**
 * Runs before any test file imports the app.
 * Load `.env` first so local DATABASE_URL / secrets override defaults.
 */
import path from "path";
import { config as loadDotEnv } from "dotenv";
import type { Request } from "express";
import type { UserRole } from "@prisma/client";
import { vi } from "vitest";
import { ApiError } from "../src/errors/ApiError";
import { verifyTestJwt } from "./helpers/test-jwt";

loadDotEnv({ path: path.resolve(__dirname, "../.env") });

process.env.NODE_ENV ??= "test";
process.env.DATABASE_URL ??= "postgresql://test:test@127.0.0.1:5432/skillproof_test";
process.env.JWT_SECRET ??= "vitest-jwt-secret-do-not-use-in-production";
process.env.CLERK_SECRET_KEY ??= "sk_test_vitest_placeholder_not_used_with_mock";

vi.mock("../src/auth/resolve-request-access", () => ({
  resolveRequestAccess: vi.fn(async (req: Request) => {
    const secret = process.env.JWT_SECRET;
    if (!secret) throw new Error("JWT_SECRET required for tests");
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith("Bearer ")) {
      throw new ApiError("Unauthorized", 401, { code: "UNAUTHORIZED" });
    }
    const token = authHeader.slice(7);
    try {
      const payload = verifyTestJwt(token, secret);
      return {
        userId: payload.sub,
        clerkUserId: `clerk:${payload.sub}`,
        role: payload.role,
        roleResolved: true
      };
    } catch {
      throw new ApiError("Unauthorized", 401, { code: "UNAUTHORIZED" });
    }
  })
}));
