import { prisma } from "../../../src/db/prisma";

/**
 * Full reset for integration tests. PostgreSQL table names match Prisma defaults.
 */
export async function resetDatabase(): Promise<void> {
  // Safety: this TRUNCATEs users and everything under them. Never run it against a real/demo database.
  const dbName = new URL(process.env.DATABASE_URL ?? "postgresql://x@localhost/none").pathname.slice(1);
  if (!/test/i.test(dbName)) {
    throw new Error(
      `Refusing to reset database "${dbName}": integration tests require a database whose name contains "test" (e.g. veriloom_test).`
    );
  }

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
