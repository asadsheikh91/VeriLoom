-- Stage 1 now reads the candidate's repository; record what was read so companies can see the evidence.
ALTER TABLE "JobEvaluation" ADD COLUMN "repoEvidence" JSONB;
