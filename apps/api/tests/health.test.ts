import request from "supertest";
import { createTestApp } from "./helpers/create-test-app";

import { describe, it, expect } from "vitest";

describe("Health endpoints", () => {
  it("GET /api/health should return 200 and healthy payload", async () => {
    const res = await request(createTestApp()).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      success: true,
      data: { status: "ok" },
    });
  });

  it("GET /api/v1/health should return 200 and healthy payload", async () => {
    const res = await request(createTestApp()).get("/api/v1/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      success: true,
      data: { status: "ok" },
    });
  });
});