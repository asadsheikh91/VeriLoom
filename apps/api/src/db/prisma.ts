import { PrismaClient } from '@prisma/client';

declare global {
  // eslint-disable-next-line no-var
  var __veriloomPrisma: PrismaClient | undefined;
}

export const prisma: PrismaClient = global.__veriloomPrisma ?? new PrismaClient();

if (process.env.NODE_ENV !== 'production') {
  global.__veriloomPrisma = prisma;
}

