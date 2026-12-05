import { describe, expect, it } from 'vitest';
import {
  followUpBodySchema,
  lockAnswerBodySchema,
  proctoringEventBodySchema
} from '../../src/modules/job-evaluations/job-evaluations.validation';

/**
 * These pin the request shapes the interview page sends. Two earlier contract mismatches (answers missing
 * `skipped`/`timeSpentSeconds`, proctoring events sent as `{ eventType }`) were swallowed by the client's
 * best-effort error handling, so the only symptom was silently missing data.
 */
describe('proctoring event contract', () => {
  const at = new Date().toISOString();

  it('accepts every event name the interview page sends', () => {
    for (const type of [
      'TAB_SWITCH',
      'WINDOW_BLUR',
      'COPY_PASTE_DETECTED',
      'CURSOR_LEFT',
      'FULLSCREEN_EXIT',
      'CONTEXT_MENU'
    ]) {
      expect(proctoringEventBodySchema.safeParse({ type, occurredAt: at }).success, type).toBe(true);
    }
  });

  it('rejects the old, wrong shape', () => {
    expect(proctoringEventBodySchema.safeParse({ eventType: 'TAB_SWITCH' }).success).toBe(false);
    expect(proctoringEventBodySchema.safeParse({ type: 'RIGHT_CLICK', occurredAt: at }).success).toBe(false);
    expect(proctoringEventBodySchema.safeParse({ type: 'TAB_SWITCH' }).success).toBe(false);
  });
});

describe('answer + follow-up contracts', () => {
  it('lock-answer defaults skipped/timeSpent so a minimal client still works', () => {
    const parsed = lockAnswerBodySchema.parse({ answerText: 'hello' });
    expect(parsed).toMatchObject({ skipped: false, timeSpentSeconds: 0 });
  });

  it('lock-answer accepts what the interview page sends for a skip', () => {
    expect(lockAnswerBodySchema.safeParse({ answerText: null, skipped: true, timeSpentSeconds: 12 }).success).toBe(true);
  });

  it('follow-up requires a non-empty answer', () => {
    expect(followUpBodySchema.safeParse({ answerText: 'a real answer' }).success).toBe(true);
    expect(followUpBodySchema.safeParse({ answerText: '' }).success).toBe(false);
    expect(followUpBodySchema.safeParse({}).success).toBe(false);
  });
});
