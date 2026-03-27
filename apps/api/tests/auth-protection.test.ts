import request from "supertest";
import { describe, expect, it } from "vitest";

import { createTestApp } from "./helpers/create-test-app";

describe("Protected routes without credentials", () => {
  const app = createTestApp();

  it("GET /api/auth/me returns 401 without Authorization header", async () => {
    const res = await request(app).get("/api/auth/me");

    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({
      success: false,
      error: {
        code: "UNAUTHORIZED",
      },
    });
  });

  it("GET /api/auth/me returns 401 with malformed Authorization header", async () => {
    const res = await request(app)
      .get("/api/auth/me")
      .set("Authorization", "not-a-bearer-token");

    expect(res.status).toBe(401);
    expect(res.body.error?.code).toBe("UNAUTHORIZED");
  });
});
