-- Remove assessment tables (from prior experimental migration path).
DROP TABLE IF EXISTS "assessment_submission_files";
DROP TABLE IF EXISTS "assessment_submissions";
DROP TABLE IF EXISTS "assessment_attachments";
DROP TABLE IF EXISTS "assessments";
DROP TYPE IF EXISTS "AssessmentSubmissionStatus";
DROP TYPE IF EXISTS "AssessmentStatus";

-- Extended job board
CREATE TYPE "JobPostingStatus" AS ENUM ('ACTIVE', 'PAUSED', 'ARCHIVED', 'EXPIRED');
CREATE TYPE "EmploymentType" AS ENUM ('FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERNSHIP');
CREATE TYPE "JobResponseStatus" AS ENUM ('NOT_STARTED', 'DRAFT', 'SUBMITTED');

CREATE TABLE "JobPosting" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "companyUserId" UUID NOT NULL,
    "trackId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "location" TEXT,
    "employmentType" "EmploymentType" NOT NULL,
    "description" TEXT NOT NULL,
    "instructions" TEXT NOT NULL,
    "dueAt" TIMESTAMP(3) NOT NULL,
    "status" "JobPostingStatus" NOT NULL DEFAULT 'ACTIVE',
    "viewCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JobPosting_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "JobPostingAttachment" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "jobPostingId" UUID NOT NULL,
    "storageKey" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JobPostingAttachment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "JobApplication" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "jobPostingId" UUID NOT NULL,
    "candidateUserId" UUID NOT NULL,
    "shortlisted" BOOLEAN NOT NULL DEFAULT false,
    "responseStatus" "JobResponseStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "responseText" TEXT,
    "responseSubmittedAt" TIMESTAMP(3),
    "responseStartedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JobApplication_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "JobApplicationResponseFile" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "jobApplicationId" UUID NOT NULL,
    "storageKey" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JobApplicationResponseFile_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "JobPosting_companyUserId_idx" ON "JobPosting"("companyUserId");
CREATE INDEX "JobPosting_trackId_idx" ON "JobPosting"("trackId");
CREATE INDEX "JobPosting_status_idx" ON "JobPosting"("status");
CREATE INDEX "JobPosting_dueAt_idx" ON "JobPosting"("dueAt");

CREATE INDEX "JobPostingAttachment_jobPostingId_idx" ON "JobPostingAttachment"("jobPostingId");

CREATE UNIQUE INDEX "JobApplication_jobPostingId_candidateUserId_key" ON "JobApplication"("jobPostingId", "candidateUserId");
CREATE INDEX "JobApplication_jobPostingId_idx" ON "JobApplication"("jobPostingId");
CREATE INDEX "JobApplication_candidateUserId_idx" ON "JobApplication"("candidateUserId");

CREATE INDEX "JobApplicationResponseFile_jobApplicationId_idx" ON "JobApplicationResponseFile"("jobApplicationId");

ALTER TABLE "JobPosting" ADD CONSTRAINT "JobPosting_companyUserId_fkey" FOREIGN KEY ("companyUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "JobPosting" ADD CONSTRAINT "JobPosting_trackId_fkey" FOREIGN KEY ("trackId") REFERENCES "SkillTrack"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "JobPostingAttachment" ADD CONSTRAINT "JobPostingAttachment_jobPostingId_fkey" FOREIGN KEY ("jobPostingId") REFERENCES "JobPosting"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "JobApplication" ADD CONSTRAINT "JobApplication_jobPostingId_fkey" FOREIGN KEY ("jobPostingId") REFERENCES "JobPosting"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "JobApplication" ADD CONSTRAINT "JobApplication_candidateUserId_fkey" FOREIGN KEY ("candidateUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "JobApplicationResponseFile" ADD CONSTRAINT "JobApplicationResponseFile_jobApplicationId_fkey" FOREIGN KEY ("jobApplicationId") REFERENCES "JobApplication"("id") ON DELETE CASCADE ON UPDATE CASCADE;
