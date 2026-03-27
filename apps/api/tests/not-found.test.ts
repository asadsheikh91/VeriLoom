import request from "supertest";
import { describe, expect, it } from "vitest";

import { createTestApp } from "./helpers/create-test-app";

describe("Not found route", () => {
  it("GET /api/does-not-exist should return standardized 404 response", async () => {
    const res = await request(createTestApp()).get("/api/does-not-exist");

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error?.code).toBe("NOT_FOUND");
  });
});
