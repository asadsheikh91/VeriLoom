-- Migration: job_evaluation_system
-- Adds Model-B job evaluation: assessment questions, Stage 1 AI scoring,
-- Stage 2 proctored Q&A, reschedule/re-evaluation admin requests.

-- ─────────────────────────────────────────────
-- New enums
-- ─────────────────────────────────────────────

CREATE TYPE "WorkArrangement" AS ENUM ('REMOTE', 'ONSITE', 'HYBRID');

CREATE TYPE "JobEvaluationStage1Status" AS ENUM (
  'PENDING', 'PROCESSING', 'COMPLETED', 'FAILED'
);

CREATE TYPE "JobEvaluationStage2Status" AS ENUM (
  'PENDING', 'AWAITING_ADMIN', 'ACTIVE', 'IN_PROGRESS',
  'COMPLETED', 'FORFEITED', 'INCOMPLETE', 'RESCHEDULED'
);

CREATE TYPE "RescheduleRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'DENIED');

CREATE TYPE "ReEvaluationRequestStatus" AS ENUM (
  'PENDING', 'APPROVED', 'DENIED', 'COMPLETED'
);

-- ─────────────────────────────────────────────
-- Alter JobPosting
-- ─────────────────────────────────────────────

-- Make trackId nullable (companies may post without a skill track)
ALTER TABLE "JobPosting" ALTER COLUMN "trackId" DROP NOT NULL;

-- Add jobField and workArrangement
ALTER TABLE "JobPosting"
  ADD COLUMN "jobField"        VARCHAR(100),
  ADD COLUMN "workArrangement" "WorkArrangement" NOT NULL DEFAULT 'ONSITE';

CREATE INDEX "JobPosting_jobField_idx"        ON "JobPosting"("jobField");
CREATE INDEX "JobPosting_workArrangement_idx" ON "JobPosting"("workArrangement");

-- ─────────────────────────────────────────────
-- Alter JobApplication
-- ─────────────────────────────────────────────

ALTER TABLE "JobApplication"
  ADD COLUMN "repoUrl"       TEXT,
  ADD COLUMN "unsubmittedAt" TIMESTAMPTZ(3);

-- ─────────────────────────────────────────────
-- JobAssessmentQuestion
-- ─────────────────────────────────────────────

CREATE TABLE "JobAssessmentQuestion" (
  "id"              UUID        NOT NULL DEFAULT gen_random_uuid(),
  "jobPostingId"    UUID        NOT NULL,
  "order"           INTEGER     NOT NULL,
  "questionText"    TEXT        NOT NULL,
  "maxMarks"        INTEGER     NOT NULL,
  "scoringCriteria" TEXT        NOT NULL,
  "createdAt"       TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"       TIMESTAMPTZ NOT NULL,

  CONSTRAINT "JobAssessmentQuestion_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "JobAssessmentQuestion_jobPostingId_order_key"
    UNIQUE ("jobPostingId", "order"),
  CONSTRAINT "JobAssessmentQuestion_jobPostingId_fkey"
    FOREIGN KEY ("jobPostingId")
    REFERENCES "JobPosting"("id")
    ON DELETE CASCADE
);

CREATE INDEX "JobAssessmentQuestion_jobPostingId_idx"
  ON "JobAssessmentQuestion"("jobPostingId");

-- ─────────────────────────────────────────────
-- JobEvaluation
-- ─────────────────────────────────────────────

CREATE TABLE "JobEvaluation" (
  "id"               UUID        NOT NULL DEFAULT gen_random_uuid(),
  "jobApplicationId" UUID        NOT NULL,

  "stage1Status"      "JobEvaluationStage1Status" NOT NULL DEFAULT 'PENDING',
  "stage1Score"       DECIMAL(8,2),
  "stage1MaxScore"    INTEGER,
  "stage1ProcessedAt" TIMESTAMPTZ(3),
  "stage1RetryCount"  INTEGER     NOT NULL DEFAULT 0,
  "stage1FailedAt"    TIMESTAMPTZ(3),

  "stage2Status"      "JobEvaluationStage2Status" NOT NULL DEFAULT 'PENDING',
  "stage2WindowStart" TIMESTAMPTZ(3),
  "stage2WindowEnd"   TIMESTAMPTZ(3),
  "stage2EnteredAt"   TIMESTAMPTZ(3),
  "stage2CompletedAt" TIMESTAMPTZ(3),
  "stage2Score"       DECIMAL(8,2),
  "stage2MaxScore"    INTEGER,
  "proctoringLog"     JSONB       NOT NULL DEFAULT '[]',

  "finalScore"       DECIMAL(8,2),
  "createdAt"        TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"        TIMESTAMPTZ NOT NULL,

  CONSTRAINT "JobEvaluation_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "JobEvaluation_jobApplicationId_key" UNIQUE ("jobApplicationId"),
  CONSTRAINT "JobEvaluation_jobApplicationId_fkey"
    FOREIGN KEY ("jobApplicationId")
    REFERENCES "JobApplication"("id")
    ON DELETE CASCADE
);

CREATE INDEX "JobEvaluation_stage1Status_idx" ON "JobEvaluation"("stage1Status");
CREATE INDEX "JobEvaluation_stage2Status_idx" ON "JobEvaluation"("stage2Status");

-- ─────────────────────────────────────────────
-- JobQuestionScore
-- ─────────────────────────────────────────────

CREATE TABLE "JobQuestionScore" (
  "id"              UUID        NOT NULL DEFAULT gen_random_uuid(),
  "jobEvaluationId" UUID        NOT NULL,
  "questionId"      UUID        NOT NULL,
  "awardedMarks"    DECIMAL(8,2) NOT NULL,
  "maxMarks"        INTEGER     NOT NULL,
  "remark"          TEXT        NOT NULL,
  "createdAt"       TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "JobQuestionScore_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "JobQuestionScore_jobEvaluationId_questionId_key"
    UNIQUE ("jobEvaluationId", "questionId"),
  CONSTRAINT "JobQuestionScore_jobEvaluationId_fkey"
    FOREIGN KEY ("jobEvaluationId")
    REFERENCES "JobEvaluation"("id")
    ON DELETE CASCADE,
  CONSTRAINT "JobQuestionScore_questionId_fkey"
    FOREIGN KEY ("questionId")
    REFERENCES "JobAssessmentQuestion"("id")
    ON DELETE CASCADE
);

CREATE INDEX "JobQuestionScore_jobEvaluationId_idx"
  ON "JobQuestionScore"("jobEvaluationId");

-- ─────────────────────────────────────────────
-- JobStage2Question
-- ─────────────────────────────────────────────

CREATE TABLE "JobStage2Question" (
  "id"                UUID        NOT NULL DEFAULT gen_random_uuid(),
  "jobEvaluationId"   UUID        NOT NULL,
  "order"             INTEGER     NOT NULL,
  "questionText"      TEXT        NOT NULL,
  "timeAllottedSecs"  INTEGER     NOT NULL DEFAULT 300,
  "adminApproved"     BOOLEAN     NOT NULL DEFAULT FALSE,
  "autoApproved"      BOOLEAN     NOT NULL DEFAULT FALSE,
  "approvedAt"        TIMESTAMPTZ(3),
  "approvedByAdminId" UUID,
  "createdAt"         TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "JobStage2Question_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "JobStage2Question_jobEvaluationId_order_key"
    UNIQUE ("jobEvaluationId", "order"),
  CONSTRAINT "JobStage2Question_jobEvaluationId_fkey"
    FOREIGN KEY ("jobEvaluationId")
    REFERENCES "JobEvaluation"("id")
    ON DELETE CASCADE,
  CONSTRAINT "JobStage2Question_approvedByAdminId_fkey"
    FOREIGN KEY ("approvedByAdminId")
    REFERENCES "User"("id")
    ON DELETE SET NULL
);

CREATE INDEX "JobStage2Question_jobEvaluationId_idx"
  ON "JobStage2Question"("jobEvaluationId");

-- ─────────────────────────────────────────────
-- JobStage2Answer
-- ─────────────────────────────────────────────

CREATE TABLE "JobStage2Answer" (
  "id"               UUID        NOT NULL DEFAULT gen_random_uuid(),
  "questionId"       UUID        NOT NULL,
  "answerText"       TEXT,
  "skipped"          BOOLEAN     NOT NULL DEFAULT FALSE,
  "timeSpentSeconds" INTEGER     NOT NULL DEFAULT 0,
  "awardedMarks"     DECIMAL(8,2),
  "maxMarks"         INTEGER,
  "remark"           TEXT,
  "lockedAt"         TIMESTAMPTZ(3),
  "createdAt"        TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"        TIMESTAMPTZ NOT NULL,

  CONSTRAINT "JobStage2Answer_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "JobStage2Answer_questionId_key" UNIQUE ("questionId"),
  CONSTRAINT "JobStage2Answer_questionId_fkey"
    FOREIGN KEY ("questionId")
    REFERENCES "JobStage2Question"("id")
    ON DELETE CASCADE
);

-- ─────────────────────────────────────────────
-- RescheduleRequest
-- ─────────────────────────────────────────────

CREATE TABLE "RescheduleRequest" (
  "id"              UUID        NOT NULL DEFAULT gen_random_uuid(),
  "jobEvaluationId" UUID        NOT NULL,
  "candidateUserId" UUID        NOT NULL,
  "reason"          TEXT        NOT NULL,
  "status"          "RescheduleRequestStatus" NOT NULL DEFAULT 'PENDING',
  "adminId"         UUID,
  "resolvedAt"      TIMESTAMPTZ(3),
  "newWindowEnd"    TIMESTAMPTZ(3),
  "createdAt"       TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"       TIMESTAMPTZ NOT NULL,

  CONSTRAINT "RescheduleRequest_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "RescheduleRequest_jobEvaluationId_fkey"
    FOREIGN KEY ("jobEvaluationId")
    REFERENCES "JobEvaluation"("id")
    ON DELETE CASCADE,
  CONSTRAINT "RescheduleRequest_candidateUserId_fkey"
    FOREIGN KEY ("candidateUserId")
    REFERENCES "User"("id")
    ON DELETE CASCADE,
  CONSTRAINT "RescheduleRequest_adminId_fkey"
    FOREIGN KEY ("adminId")
    REFERENCES "User"("id")
    ON DELETE SET NULL
);

CREATE INDEX "RescheduleRequest_jobEvaluationId_idx" ON "RescheduleRequest"("jobEvaluationId");
CREATE INDEX "RescheduleRequest_candidateUserId_idx" ON "RescheduleRequest"("candidateUserId");
CREATE INDEX "RescheduleRequest_status_idx"           ON "RescheduleRequest"("status");

-- ─────────────────────────────────────────────
-- ReEvaluationRequest
-- ─────────────────────────────────────────────

CREATE TABLE "ReEvaluationRequest" (
  "id"              UUID        NOT NULL DEFAULT gen_random_uuid(),
  "jobEvaluationId" UUID        NOT NULL,
  "candidateUserId" UUID        NOT NULL,
  "reason"          TEXT        NOT NULL,
  "status"          "ReEvaluationRequestStatus" NOT NULL DEFAULT 'PENDING',
  "adminId"         UUID,
  "resolvedAt"      TIMESTAMPTZ(3),
  "createdAt"       TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"       TIMESTAMPTZ NOT NULL,

  CONSTRAINT "ReEvaluationRequest_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ReEvaluationRequest_jobEvaluationId_fkey"
    FOREIGN KEY ("jobEvaluationId")
    REFERENCES "JobEvaluation"("id")
    ON DELETE CASCADE,
  CONSTRAINT "ReEvaluationRequest_candidateUserId_fkey"
    FOREIGN KEY ("candidateUserId")
    REFERENCES "User"("id")
    ON DELETE CASCADE,
  CONSTRAINT "ReEvaluationRequest_adminId_fkey"
    FOREIGN KEY ("adminId")
    REFERENCES "User"("id")
    ON DELETE SET NULL
);

CREATE INDEX "ReEvaluationRequest_jobEvaluationId_idx" ON "ReEvaluationRequest"("jobEvaluationId");
CREATE INDEX "ReEvaluationRequest_candidateUserId_idx" ON "ReEvaluationRequest"("candidateUserId");
CREATE INDEX "ReEvaluationRequest_status_idx"           ON "ReEvaluationRequest"("status");
