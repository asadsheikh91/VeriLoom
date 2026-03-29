-- Drop job board tables (replaced by assessments).
DROP TABLE IF EXISTS "JobApplication";
DROP TABLE IF EXISTS "JobPosting";
DROP TYPE IF EXISTS "EmploymentType";
DROP TYPE IF EXISTS "JobPostingStatus";

-- Assessment platform
CREATE TYPE "AssessmentStatus" AS ENUM ('PUBLISHED', 'ARCHIVED');
CREATE TYPE "AssessmentSubmissionStatus" AS ENUM ('PENDING', 'SUBMITTED');

CREATE TABLE "assessments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "companyUserId" UUID NOT NULL,
    "trackId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "instructions" TEXT NOT NULL,
    "dueAt" TIMESTAMP(3) NOT NULL,
    "timeLimitMinutes" INTEGER,
    "status" "AssessmentStatus" NOT NULL DEFAULT 'PUBLISHED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "assessments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "assessment_attachments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "assessmentId" UUID NOT NULL,
    "storageKey" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "assessment_attachments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "assessment_submissions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "assessmentId" UUID NOT NULL,
    "candidateId" UUID NOT NULL,
    "textResponse" TEXT,
    "status" "AssessmentSubmissionStatus" NOT NULL DEFAULT 'PENDING',
    "submittedAt" TIMESTAMP(3),
    "startedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "assessment_submissions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "assessment_submission_files" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "submissionId" UUID NOT NULL,
    "storageKey" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "assessment_submission_files_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "assessments_companyUserId_idx" ON "assessments"("companyUserId");
CREATE INDEX "assessments_trackId_idx" ON "assessments"("trackId");
CREATE INDEX "assessments_status_idx" ON "assessments"("status");
CREATE INDEX "assessments_dueAt_idx" ON "assessments"("dueAt");

CREATE INDEX "assessment_attachments_assessmentId_idx" ON "assessment_attachments"("assessmentId");

CREATE UNIQUE INDEX "assessment_submissions_assessmentId_candidateId_key" ON "assessment_submissions"("assessmentId", "candidateId");
CREATE INDEX "assessment_submissions_assessmentId_idx" ON "assessment_submissions"("assessmentId");
CREATE INDEX "assessment_submissions_candidateId_idx" ON "assessment_submissions"("candidateId");

CREATE INDEX "assessment_submission_files_submissionId_idx" ON "assessment_submission_files"("submissionId");

ALTER TABLE "assessments" ADD CONSTRAINT "assessments_companyUserId_fkey" FOREIGN KEY ("companyUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "assessments" ADD CONSTRAINT "assessments_trackId_fkey" FOREIGN KEY ("trackId") REFERENCES "SkillTrack"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "assessment_attachments" ADD CONSTRAINT "assessment_attachments_assessmentId_fkey" FOREIGN KEY ("assessmentId") REFERENCES "assessments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "assessment_submissions" ADD CONSTRAINT "assessment_submissions_assessmentId_fkey" FOREIGN KEY ("assessmentId") REFERENCES "assessments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "assessment_submissions" ADD CONSTRAINT "assessment_submissions_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "assessment_submission_files" ADD CONSTRAINT "assessment_submission_files_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "assessment_submissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
