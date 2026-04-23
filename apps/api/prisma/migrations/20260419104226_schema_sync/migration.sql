-- DropForeignKey
ALTER TABLE "JobAssessmentQuestion" DROP CONSTRAINT "JobAssessmentQuestion_jobPostingId_fkey";

-- DropForeignKey
ALTER TABLE "JobEvaluation" DROP CONSTRAINT "JobEvaluation_jobApplicationId_fkey";

-- DropForeignKey
ALTER TABLE "JobQuestionScore" DROP CONSTRAINT "JobQuestionScore_jobEvaluationId_fkey";

-- DropForeignKey
ALTER TABLE "JobQuestionScore" DROP CONSTRAINT "JobQuestionScore_questionId_fkey";

-- DropForeignKey
ALTER TABLE "JobStage2Answer" DROP CONSTRAINT "JobStage2Answer_questionId_fkey";

-- DropForeignKey
ALTER TABLE "JobStage2Question" DROP CONSTRAINT "JobStage2Question_approvedByAdminId_fkey";

-- DropForeignKey
ALTER TABLE "JobStage2Question" DROP CONSTRAINT "JobStage2Question_jobEvaluationId_fkey";

-- DropForeignKey
ALTER TABLE "ReEvaluationRequest" DROP CONSTRAINT "ReEvaluationRequest_adminId_fkey";

-- DropForeignKey
ALTER TABLE "ReEvaluationRequest" DROP CONSTRAINT "ReEvaluationRequest_candidateUserId_fkey";

-- DropForeignKey
ALTER TABLE "ReEvaluationRequest" DROP CONSTRAINT "ReEvaluationRequest_jobEvaluationId_fkey";

-- DropForeignKey
ALTER TABLE "RescheduleRequest" DROP CONSTRAINT "RescheduleRequest_adminId_fkey";

-- DropForeignKey
ALTER TABLE "RescheduleRequest" DROP CONSTRAINT "RescheduleRequest_candidateUserId_fkey";

-- DropForeignKey
ALTER TABLE "RescheduleRequest" DROP CONSTRAINT "RescheduleRequest_jobEvaluationId_fkey";

-- AlterTable
ALTER TABLE "JobApplication" ALTER COLUMN "id" DROP DEFAULT,
ALTER COLUMN "updatedAt" DROP DEFAULT,
ALTER COLUMN "unsubmittedAt" SET DATA TYPE TIMESTAMP(3);

-- AlterTable
ALTER TABLE "JobApplicationResponseFile" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "JobAssessmentQuestion" ALTER COLUMN "id" DROP DEFAULT,
ALTER COLUMN "createdAt" SET DATA TYPE TIMESTAMP(3),
ALTER COLUMN "updatedAt" SET DATA TYPE TIMESTAMP(3);

-- AlterTable
ALTER TABLE "JobEvaluation" ALTER COLUMN "id" DROP DEFAULT,
ALTER COLUMN "stage1ProcessedAt" SET DATA TYPE TIMESTAMP(3),
ALTER COLUMN "stage1FailedAt" SET DATA TYPE TIMESTAMP(3),
ALTER COLUMN "stage2EnteredAt" SET DATA TYPE TIMESTAMP(3),
ALTER COLUMN "stage2CompletedAt" SET DATA TYPE TIMESTAMP(3),
ALTER COLUMN "createdAt" SET DATA TYPE TIMESTAMP(3),
ALTER COLUMN "updatedAt" SET DATA TYPE TIMESTAMP(3);

-- AlterTable
ALTER TABLE "JobPosting" ALTER COLUMN "id" DROP DEFAULT,
ALTER COLUMN "dueAt" SET DATA TYPE TIMESTAMPTZ(3),
ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "JobPostingAttachment" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "JobQuestionScore" ALTER COLUMN "id" DROP DEFAULT,
ALTER COLUMN "createdAt" SET DATA TYPE TIMESTAMP(3);

-- AlterTable
ALTER TABLE "JobStage2Answer" ALTER COLUMN "id" DROP DEFAULT,
ALTER COLUMN "lockedAt" SET DATA TYPE TIMESTAMP(3),
ALTER COLUMN "createdAt" SET DATA TYPE TIMESTAMP(3),
ALTER COLUMN "updatedAt" SET DATA TYPE TIMESTAMP(3);

-- AlterTable
ALTER TABLE "JobStage2Question" ALTER COLUMN "id" DROP DEFAULT,
ALTER COLUMN "approvedAt" SET DATA TYPE TIMESTAMP(3),
ALTER COLUMN "createdAt" SET DATA TYPE TIMESTAMP(3);

-- AlterTable
ALTER TABLE "ReEvaluationRequest" ALTER COLUMN "id" DROP DEFAULT,
ALTER COLUMN "resolvedAt" SET DATA TYPE TIMESTAMP(3),
ALTER COLUMN "createdAt" SET DATA TYPE TIMESTAMP(3),
ALTER COLUMN "updatedAt" SET DATA TYPE TIMESTAMP(3);

-- AlterTable
ALTER TABLE "RescheduleRequest" ALTER COLUMN "id" DROP DEFAULT,
ALTER COLUMN "resolvedAt" SET DATA TYPE TIMESTAMP(3),
ALTER COLUMN "createdAt" SET DATA TYPE TIMESTAMP(3),
ALTER COLUMN "updatedAt" SET DATA TYPE TIMESTAMP(3);

-- AddForeignKey
ALTER TABLE "JobAssessmentQuestion" ADD CONSTRAINT "JobAssessmentQuestion_jobPostingId_fkey" FOREIGN KEY ("jobPostingId") REFERENCES "JobPosting"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobEvaluation" ADD CONSTRAINT "JobEvaluation_jobApplicationId_fkey" FOREIGN KEY ("jobApplicationId") REFERENCES "JobApplication"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobQuestionScore" ADD CONSTRAINT "JobQuestionScore_jobEvaluationId_fkey" FOREIGN KEY ("jobEvaluationId") REFERENCES "JobEvaluation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobQuestionScore" ADD CONSTRAINT "JobQuestionScore_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "JobAssessmentQuestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobStage2Question" ADD CONSTRAINT "JobStage2Question_jobEvaluationId_fkey" FOREIGN KEY ("jobEvaluationId") REFERENCES "JobEvaluation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobStage2Question" ADD CONSTRAINT "JobStage2Question_approvedByAdminId_fkey" FOREIGN KEY ("approvedByAdminId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobStage2Answer" ADD CONSTRAINT "JobStage2Answer_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "JobStage2Question"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RescheduleRequest" ADD CONSTRAINT "RescheduleRequest_jobEvaluationId_fkey" FOREIGN KEY ("jobEvaluationId") REFERENCES "JobEvaluation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RescheduleRequest" ADD CONSTRAINT "RescheduleRequest_candidateUserId_fkey" FOREIGN KEY ("candidateUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RescheduleRequest" ADD CONSTRAINT "RescheduleRequest_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReEvaluationRequest" ADD CONSTRAINT "ReEvaluationRequest_jobEvaluationId_fkey" FOREIGN KEY ("jobEvaluationId") REFERENCES "JobEvaluation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReEvaluationRequest" ADD CONSTRAINT "ReEvaluationRequest_candidateUserId_fkey" FOREIGN KEY ("candidateUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReEvaluationRequest" ADD CONSTRAINT "ReEvaluationRequest_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
