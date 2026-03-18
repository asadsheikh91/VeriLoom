import { PrismaClient } from '@prisma/client';

declare global {
  // eslint-disable-next-line no-var
  var __skillproofPrisma: PrismaClient | undefined;
}

export const prisma: PrismaClient = global.__skillproofPrisma ?? new PrismaClient();

if (process.env.NODE_ENV !== 'production') {
  global.__skillproofPrisma = prisma;
}

