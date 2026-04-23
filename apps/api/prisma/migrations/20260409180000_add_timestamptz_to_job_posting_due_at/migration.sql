-- Making dueAt timezone-aware (already applied manually to database)
ALTER TABLE "JobPosting"
ALTER COLUMN "dueAt" TYPE timestamptz
USING ("dueAt" AT TIME ZONE 'UTC');
