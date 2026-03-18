export const ROLES = {
  INDIVIDUAL: 'INDIVIDUAL',
  COMPANY: 'COMPANY',
  ADMIN: 'ADMIN'
} as const;

export type Role = (typeof ROLES)[keyof typeof ROLES];

