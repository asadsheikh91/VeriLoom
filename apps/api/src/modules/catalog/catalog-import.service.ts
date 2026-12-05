import type { PrismaClient } from '@prisma/client';
import { buildChallenge, CURATED_BRIEFS } from './challenge-builder';
import {
  isKeylessHttps,
  parsePublicApisReadme,
  slugifyCategory,
  type PublicApiEntry
} from './public-apis.parser';

export type ImportOptions = {
  /** Company user that owns the generated postings. */
  companyUserId: string;
  /** Extra keyless-HTTPS APIs per category beyond the curated set (0 = curated only). */
  extraPerCategory?: number;
  dueInDays?: number;
};

export type ImportSummary = { tracks: number; postingsCreated: number; postingsExisting: number };

/**
 * Imports the public-apis catalog:
 *  - one SkillTrack per category (all ~50)
 *  - one ACTIVE JobPosting + 100-mark rubric per curated API (plus optional extras)
 * Idempotent: tracks upsert by slug; postings are matched by (company, title, jobField).
 */
export async function importPublicApis(
  prisma: PrismaClient,
  markdown: string,
  opts: ImportOptions
): Promise<ImportSummary> {
  const entries = parsePublicApisReadme(markdown);
  const categories = [...new Set(entries.map((e) => e.category))];

  const trackIdByCategory = new Map<string, string>();
  for (const category of categories) {
    const slug = slugifyCategory(category);
    const track = await prisma.skillTrack.upsert({
      where: { slug },
      update: {},
      create: {
        slug,
        title: category,
        description: `Build real projects against free ${category.toLowerCase()} APIs from the public-apis catalog.`
      }
    });
    trackIdByCategory.set(category, track.id);
  }

  const keyless = entries.filter(isKeylessHttps);
  const curated = CURATED_BRIEFS.map((b) => keyless.find(b.match)).filter(
    (e): e is PublicApiEntry => Boolean(e)
  );

  const picked = new Set<PublicApiEntry>(curated);
  const extra = opts.extraPerCategory ?? 0;
  if (extra > 0) {
    for (const category of categories) {
      keyless
        .filter((e) => e.category === category && !picked.has(e))
        .slice(0, extra)
        .forEach((e) => picked.add(e));
    }
  }

  const dueAt = new Date(Date.now() + (opts.dueInDays ?? 45) * 86_400_000);
  let created = 0;
  let existing = 0;

  for (const entry of picked) {
    const challenge = buildChallenge(entry);
    const found = await prisma.jobPosting.findFirst({
      where: { companyUserId: opts.companyUserId, title: challenge.title, jobField: entry.category },
      select: { id: true }
    });
    if (found) {
      existing++;
      continue;
    }

    await prisma.jobPosting.create({
      data: {
        companyUserId: opts.companyUserId,
        trackId: trackIdByCategory.get(entry.category) ?? null,
        title: challenge.title,
        location: 'Remote',
        employmentType: 'CONTRACT',
        jobField: entry.category,
        workArrangement: 'REMOTE',
        description: challenge.description,
        instructions: challenge.instructions,
        dueAt,
        status: 'ACTIVE',
        assessmentQuestions: {
          create: challenge.questions.map((q, i) => ({
            order: i + 1,
            questionText: q.questionText,
            maxMarks: q.maxMarks,
            scoringCriteria: q.scoringCriteria
          }))
        }
      }
    });
    created++;
  }

  return { tracks: categories.length, postingsCreated: created, postingsExisting: existing };
}
