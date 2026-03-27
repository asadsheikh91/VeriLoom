-- Move local auth identity from legacy email/password to Clerk user ID.
ALTER TABLE "User"
ADD COLUMN "clerkUserId" TEXT,
ADD COLUMN "username" TEXT;

-- Backfill existing rows so the NOT NULL + UNIQUE constraint can be applied safely.
-- This maps historical users to a deterministic placeholder until real Clerk IDs are synced.
UPDATE "User"
SET "clerkUserId" = CONCAT('legacy_', "id")
WHERE "clerkUserId" IS NULL;

ALTER TABLE "User"
ALTER COLUMN "clerkUserId" SET NOT NULL;

CREATE UNIQUE INDEX "User_clerkUserId_key" ON "User"("clerkUserId");

-- Remove legacy local-auth fields to avoid hybrid auth logic.
DROP INDEX IF EXISTS "User_email_key";
ALTER TABLE "User"
DROP COLUMN IF EXISTS "email",
DROP COLUMN IF EXISTS "passwordHash",
DROP COLUMN IF EXISTS "isVerified";
