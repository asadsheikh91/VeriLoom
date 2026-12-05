/**
 * Seeds the demo environment: personas, the public-apis catalog, and two fully evaluated candidates.
 * Usage: pnpm -C apps/api db:seed   (idempotent — safe to re-run)
 * Offline: set PUBLIC_APIS_README=/path/to/README.md
 */
import { config as loadDotEnv } from 'dotenv';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { PrismaClient, type UserRole } from '@prisma/client';
import { importPublicApis } from '../modules/catalog/catalog-import.service';
import { fetchPublicApisReadme } from '../modules/catalog/public-apis.parser';

loadDotEnv({ path: resolve(process.cwd(), '.env') });
loadDotEnv({ path: resolve(process.cwd(), '..', '..', '.env') });

const prisma = new PrismaClient();

type Persona = {
  key: string;
  name: string;
  role: UserRole;
  email: string;
};

const PERSONAS: Persona[] = [
  { key: 'candidate', name: 'Aisha Rahman', role: 'INDIVIDUAL', email: 'aisha@demo.veriloom.test' },
  { key: 'candidate2', name: 'Marcus Lee', role: 'INDIVIDUAL', email: 'marcus@demo.veriloom.test' },
  { key: 'candidate3', name: 'Priya Nair', role: 'INDIVIDUAL', email: 'priya@demo.veriloom.test' },
  { key: 'company', name: 'Northwind Labs', role: 'COMPANY', email: 'hiring@demo.veriloom.test' },
  { key: 'admin', name: 'Platform Admin', role: 'ADMIN', email: 'admin@demo.veriloom.test' }
];

const HEADLINES: Record<string, string> = {
  candidate: 'Full-stack developer · TypeScript, React, Node',
  candidate2: 'Backend engineer · APIs and data pipelines',
  candidate3: 'Frontend engineer · accessible, fast UIs'
};

async function seedPersonas() {
  const ids: Record<string, string> = {};
  for (const p of PERSONAS) {
    const user = await prisma.user.upsert({
      where: { clerkUserId: `demo_${p.key}` },
      update: { role: p.role, username: p.name, email: p.email },
      create: { clerkUserId: `demo_${p.key}`, role: p.role, username: p.name, email: p.email }
    });
    ids[p.key] = user.id;

    if (p.role === 'INDIVIDUAL') {
      await prisma.individualProfile.upsert({
        where: { userId: user.id },
        update: {},
        create: {
          userId: user.id,
          fullName: p.name,
          headline: HEADLINES[p.key],
          bio: 'Builds small, well-tested projects against real APIs.'
        }
      });
    }
    if (p.role === 'COMPANY') {
      await prisma.companyProfile.upsert({
        where: { userId: user.id },
        update: {},
        create: {
          userId: user.id,
          companyName: p.name,
          website: 'https://example.com',
          industry: 'Developer Tools',
          description: 'We hire on demonstrated ability, not résumés.'
        }
      });
    }
  }
  return ids;
}

const STAGE1_REMARKS = [
  'Calls the real endpoints with correct parameters and parses responses properly. Covers the whole brief, including the less obvious requirement. Minor deduction: pagination parameters are hard-coded.',
  'Handles timeouts and empty results and shows a clear message to the user. Rate limiting is acknowledged in the write-up but not implemented. Good use of retries with backoff on server errors.',
  'Clean separation between API client, domain logic and UI. Naming is consistent and configuration is centralised. A couple of long functions could be split.',
  'README explains setup and usage. Tests cover the happy path and one failure path using a mocked client. No tests around caching behaviour.'
];

const STAGE2 = [
  {
    q: 'You chose to cache responses in memory. What happens to that cache under concurrent requests, and how would you change it for a multi-instance deployment?',
    a: 'In-memory cache is per process so two instances would each warm separately and could serve different data. With concurrent requests there can be a thundering herd on a cold key, so I dedupe in-flight requests per key. For multi-instance I would move it to Redis with a short TTL.',
    remark: 'Shows genuine understanding of the cache they wrote, names the thundering-herd problem unprompted, and proposes a sensible next step.'
  },
  {
    q: 'Your retry logic backs off on 5xx. Why not retry on 4xx, and is there a 4xx you would retry?',
    a: '4xx means the request is wrong so retrying will not help. The exception is 429, where I would respect Retry-After. I did not implement that but I noted it in the README.',
    remark: 'Correct and specific; honest about what was left out.'
  },
  {
    q: 'If the API changed a field name tomorrow, how would your code fail, and how would you find out?',
    a: 'It would fail at the mapping layer because I validate the response shape with a schema, so it throws a clear error instead of rendering undefined. I would add a contract test against a recorded response.',
    remark: 'Good defensive design and concrete detection strategy.'
  },
  {
    q: 'What is the first thing you would refactor if this had to scale to 100x the traffic?',
    a: 'Probably the polling loop. Right now each client polls the upstream API directly, so I would put a small server in front that fetches once and fans out.',
    remark: 'Reasonable but less detailed; does not discuss cost or rate-limit budgets.'
  }
];

type EvalSeed = {
  key: string;
  s1: number[];
  s2: number[];
  text: string;
  events: Array<{ type: string; minutesAgo: number }>;
};

const EVALS: EvalSeed[] = [
  {
    key: 'candidate2',
    s1: [26, 20, 21, 16],
    s2: [22, 20, 21, 14],
    text: 'Built a small service that proxies the API, validates every response with a schema, caches with in-flight de-duplication, and retries 5xx with exponential backoff. Design notes are in the README.',
    events: []
  },
  {
    key: 'candidate3',
    s1: [22, 15, 18, 10],
    s2: [14, 10, 9, 6],
    text: 'Frontend-first implementation with a polished UI. Calls the API directly from the browser; error states are shown as toasts. Limited test coverage.',
    events: [
      { type: 'TAB_SWITCH', minutesAgo: 41 },
      { type: 'WINDOW_BLUR', minutesAgo: 41 }
    ]
  }
];

async function seedEvaluatedCandidates(ids: Record<string, string>) {
  const posting = await prisma.jobPosting.findFirst({
    where: { companyUserId: ids.company, jobField: 'Environment' },
    include: { assessmentQuestions: { orderBy: { order: 'asc' } } }
  });
  if (!posting || posting.assessmentQuestions.length !== 4) return 0;

  let created = 0;
  for (const ev of EVALS) {
    const candidateId = ids[ev.key]!;
    const already = await prisma.jobApplication.findUnique({
      where: { jobPostingId_candidateUserId: { jobPostingId: posting.id, candidateUserId: candidateId } }
    });
    if (already) continue;

    const now = Date.now();
    const s1Total = ev.s1.reduce((a, b) => a + b, 0);
    const s2Total = ev.s2.reduce((a, b) => a + b, 0); // 4 x 25 = out of 100
    const finalScore = Math.round((s1Total * 0.5 + s2Total * 0.5) * 100) / 100;

    await prisma.jobApplication.create({
      data: {
        jobPostingId: posting.id,
        candidateUserId: candidateId,
        responseStatus: 'SUBMITTED',
        responseText: ev.text,
        responseStartedAt: new Date(now - 3 * 86_400_000),
        responseSubmittedAt: new Date(now - 2 * 86_400_000),
        jobEvaluation: {
          create: {
            stage1Status: 'COMPLETED',
            stage1Score: s1Total,
            stage1MaxScore: 100,
            stage1ProcessedAt: new Date(now - 2 * 86_400_000),
            stage2Status: 'COMPLETED',
            stage2EnteredAt: new Date(now - 3_000_000),
            stage2CompletedAt: new Date(now - 1_800_000),
            stage2Score: s2Total,
            stage2MaxScore: 100,
            finalScore,
            proctoringLog: ev.events.map((e) => ({
              type: e.type,
              occurredAt: new Date(now - e.minutesAgo * 60_000).toISOString()
            })),
            questionScores: {
              create: posting.assessmentQuestions.map((q, i) => ({
                questionId: q.id,
                awardedMarks: ev.s1[i]!,
                maxMarks: q.maxMarks,
                remark: STAGE1_REMARKS[i]!
              }))
            },
            stage2Questions: {
              create: STAGE2.map((s, i) => ({
                order: i + 1,
                questionText: s.q,
                adminApproved: true,
                autoApproved: true,
                approvedAt: new Date(now - 86_400_000),
                answer: {
                  create: {
                    answerText: s.a,
                    skipped: false,
                    timeSpentSeconds: 150 + i * 20,
                    awardedMarks: ev.s2[i]!,
                    maxMarks: 25,
                    remark: s.remark,
                    lockedAt: new Date(now - 2_400_000)
                  }
                }
              }))
            }
          }
        }
      }
    });
    created++;
  }
  return created;
}

async function main() {
  const ids = await seedPersonas();
  console.log(`Personas ready: ${Object.keys(ids).join(', ')}`);

  const markdown = process.env.PUBLIC_APIS_README
    ? await readFile(process.env.PUBLIC_APIS_README, 'utf8')
    : await fetchPublicApisReadme();
  const summary = await importPublicApis(prisma, markdown, {
    companyUserId: ids.company!,
    extraPerCategory: Number(process.env.EXTRA_PER_CATEGORY ?? 0)
  });
  console.log('Catalog:', summary);

  const evaluated = await seedEvaluatedCandidates(ids);
  console.log(`Evaluated sample candidates created: ${evaluated}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
