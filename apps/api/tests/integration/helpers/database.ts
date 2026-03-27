import { prisma } from "../../../src/db/prisma";

/**
 * Full reset for integration tests. PostgreSQL table names match Prisma defaults.
 */
export async function resetDatabase(): Promise<void> {
  await prisma.$executeRawUnsafe(`
    TRUNCATE TABLE
      "EvaluationAnswer",
      "EvaluationQuestion",
      "Evaluation",
      "SubmissionAsset",
      "Submission",
      "TaskRubricCriterion",
      "Task",
      "SkillProfile",
      "IndividualProfile",
      "CompanyProfile",
      "User",
      "SkillTrack"
    RESTART IDENTITY CASCADE;
  `);
}

export async function assertDatabaseReachable(): Promise<void> {
  await prisma.$queryRaw`SELECT 1`;
}
