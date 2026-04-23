// ─────────────────────────────────────────────────────────────
// Shared DTO types for the job evaluation module.
// ─────────────────────────────────────────────────────────────

export type ProctoringEventType =
  | 'FULLSCREEN_EXIT'
  | 'TAB_SWITCH'
  | 'WINDOW_BLUR'
  | 'CURSOR_LEFT'
  | 'CONTEXT_MENU'
  | 'COPY_PASTE_DETECTED';

export type ProctoringEvent = {
  type: ProctoringEventType;
  occurredAt: string; // ISO string
};
