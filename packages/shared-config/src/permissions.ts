/**
 * Permission primitives for VeriLoom.
 *
 * Currently authorization is enforced by role checks (requireRole middleware).
 * When the product needs fine-grained RBAC — e.g. "company-admin" vs
 * "company-viewer", or per-resource grants — implement it here and wire
 * ROLE_PERMISSIONS back in, backed by a DB table rather than a static map.
 */

// extend here when RBAC is needed
export type Permission =
  | 'VIEW_TASKS'
  | 'SUBMIT_WORK'
  | 'VIEW_CANDIDATES'
  | 'MANAGE_TASKS'
  | 'MANAGE_USERS'
  | 'VIEW_ANALYTICS';
