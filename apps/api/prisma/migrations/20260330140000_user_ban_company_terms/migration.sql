-- Moderation: suspend accounts from the API layer.
ALTER TABLE "User" ADD COLUMN     "bannedAt" TIMESTAMP(3),
ADD COLUMN     "banReason" TEXT;

-- Immutable acceptance timestamp (companies cannot revoke via profile PATCH).
ALTER TABLE "CompanyProfile" ADD COLUMN "termsAcceptedAt" TIMESTAMP(3);
UPDATE "CompanyProfile" SET "termsAcceptedAt" = "createdAt" WHERE "termsAcceptedAt" IS NULL;
ALTER TABLE "CompanyProfile" ALTER COLUMN "termsAcceptedAt" SET NOT NULL;
ALTER TABLE "CompanyProfile" ALTER COLUMN "termsAcceptedAt" SET DEFAULT CURRENT_TIMESTAMP;
