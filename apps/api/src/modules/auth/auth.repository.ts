import type { UserRole } from '@prisma/client';
import { prisma } from '../../db/prisma';

type CreateUserInput = {
  email: string;
  passwordHash: string;
  role: UserRole;
};

export const authRepository = {
  findByEmail: (email: string) => {
    return prisma.user.findUnique({
      where: { email }
    });
  },

  findById: (id: string) => {
    return prisma.user.findUnique({
      where: { id }
    });
  },

  createUser: (input: CreateUserInput) => {
    return prisma.user.create({
      data: {
        email: input.email,
        passwordHash: input.passwordHash,
        role: input.role
      }
    });
  }
};

