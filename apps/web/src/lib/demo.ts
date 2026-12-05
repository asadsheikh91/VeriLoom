/**
 * Demo mode: bypasses Clerk and signs in as a seeded persona (see apps/api/prisma/seed.ts).
 * Enabled only when NEXT_PUBLIC_DEMO_MODE=true; the API separately refuses DEMO_MODE in production.
 */
export const DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE === 'true';

export type DemoPersonaId = 'candidate' | 'company' | 'admin';

export type DemoPersona = {
  id: DemoPersonaId;
  name: string;
  role: string;
  blurb: string;
  home: string;
};

export const DEMO_PERSONAS: readonly DemoPersona[] = [
  {
    id: 'candidate',
    name: 'Aisha Rahman',
    role: 'Candidate',
    blurb: 'Browse real-API challenges, submit your work, sit the proctored AI interview.',
    home: '/dashboard/individual'
  },
  {
    id: 'company',
    name: 'Northwind Labs',
    role: 'Company',
    blurb: 'Post a challenge, compare candidates, read evidence-backed scorecards.',
    home: '/dashboard/company'
  },
  {
    id: 'admin',
    name: 'Platform Admin',
    role: 'Admin',
    blurb: 'Approve interview questions, review proctoring logs, run evaluations.',
    home: '/dashboard/admin'
  }
];

const STORAGE_KEY = 'veriloom_demo_persona';

const isPersonaId = (v: unknown): v is DemoPersonaId =>
  v === 'candidate' || v === 'company' || v === 'admin';

export const readStoredPersona = (): DemoPersonaId | null => {
  try {
    const v = window.localStorage.getItem(STORAGE_KEY);
    return isPersonaId(v) ? v : null;
  } catch {
    return null;
  }
};

export const storePersona = (id: DemoPersonaId | null): void => {
  try {
    if (id) window.localStorage.setItem(STORAGE_KEY, id);
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* storage unavailable — demo falls back to the picker */
  }
};

export const demoToken = (id: DemoPersonaId): string => `demo:${id}`;

/** Persist the persona and hard-navigate so the auth provider re-bootstraps cleanly. */
export const switchPersona = (id: DemoPersonaId): void => {
  storePersona(id);
  const persona = DEMO_PERSONAS.find((p) => p.id === id);
  window.location.assign(persona?.home ?? '/dashboard');
};
