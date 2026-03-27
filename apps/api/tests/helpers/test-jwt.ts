import { createHmac, timingSafeEqual } from "crypto";
import type { UserRole } from "@prisma/client";

const b64urlJson = (value: unknown) =>
  Buffer.from(JSON.stringify(value), "utf8").toString("base64url");

const parseB64urlJson = <T>(segment: string): T =>
  JSON.parse(Buffer.from(segment, "base64url").toString("utf8")) as T;

/** Minimal HS256 JWT for tests only. */
export function signTestJwt(
  payload: { sub: string; role: UserRole; exp?: number },
  secret: string
): string {
  const header = b64urlJson({ alg: "HS256", typ: "JWT" });
  const body = b64urlJson({
    ...payload,
    iat: Math.floor(Date.now() / 1000)
  });
  const sig = createHmac("sha256", secret).update(`${header}.${body}`).digest("base64url");
  return `${header}.${body}.${sig}`;
}

export function verifyTestJwt(
  token: string,
  secret: string
): { sub: string; role: UserRole } {
  const parts = token.split(".");
  if (parts.length !== 3) {
    throw new Error("INVALID_TOKEN");
  }
  const [h64, p64, s64] = parts;
  const expected = createHmac("sha256", secret).update(`${h64}.${p64}`).digest();
  const actual = Buffer.from(s64, "base64url");
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    throw new Error("INVALID_SIGNATURE");
  }
  const payload = parseB64urlJson<{
    sub?: string;
    role?: UserRole;
    exp?: number;
  }>(p64);
  if (payload.exp !== undefined && payload.exp * 1000 < Date.now()) {
    throw new Error("EXPIRED");
  }
  if (!payload.sub || payload.role === undefined) {
    throw new Error("INVALID_PAYLOAD");
  }
  return { sub: payload.sub, role: payload.role };
}
