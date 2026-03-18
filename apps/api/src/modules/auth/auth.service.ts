import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { UserRole } from '@prisma/client';
import { config } from '../../config';
import { ApiError } from '../../errors/ApiError';
import { normalizeEmail } from '../../utils/email';
import { authRepository } from './auth.repository';
import type { AuthTokens, AuthUser, JwtAuthPayload } from './auth.types';

const SALT_ROUNDS = 12;

type RegisterInput = {
  email: string;
  password: string;
  role: Exclude<UserRole, 'ADMIN'>;
};

type LoginInput = {
  email: string;
  password: string;
};

const toAuthUser = (user: NonNullable<Awaited<ReturnType<typeof authRepository.findById>>>) => {
  const { id, email, role, isVerified, createdAt, updatedAt } = user;
  const dto: AuthUser = { id, email, role, isVerified, createdAt, updatedAt };
  return dto;
};

const signTokens = (user: { id: string; role: UserRole }): AuthTokens => {
  const payload: JwtAuthPayload = {
    sub: user.id,
    role: user.role
  };

  const accessToken = jwt.sign(payload, config.jwt.secret as jwt.Secret, {
    expiresIn: config.jwt.expiresIn as jwt.SignOptions['expiresIn']
  });

  return { accessToken };
};

export const authService = {
  register: async (input: RegisterInput): Promise<{ user: AuthUser; tokens: AuthTokens }> => {
    const email = normalizeEmail(input.email);
    const existing = await authRepository.findByEmail(email);
    if (existing) {
      throw new ApiError('Email already in use', 409, { code: 'EMAIL_TAKEN' });
    }

    const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);

    const user = await authRepository.createUser({
      email,
      passwordHash,
      role: input.role
    });

    const dto = toAuthUser(user);
    const tokens = signTokens(user);

    return { user: dto, tokens };
  },

  login: async (input: LoginInput): Promise<{ user: AuthUser; tokens: AuthTokens }> => {
    const email = normalizeEmail(input.email);
    const user = await authRepository.findByEmail(email);
    if (!user) {
      throw new ApiError('Invalid email or password', 401, { code: 'INVALID_CREDENTIALS' });
    }

    const isMatch = await bcrypt.compare(input.password, user.passwordHash);
    if (!isMatch) {
      throw new ApiError('Invalid email or password', 401, { code: 'INVALID_CREDENTIALS' });
    }

    const dto = toAuthUser(user);
    const tokens = signTokens(user);

    return { user: dto, tokens };
  },

  getUserById: async (id: string): Promise<AuthUser | null> => {
    const user = await authRepository.findById(id);
    if (!user) return null;
    return toAuthUser(user);
  }
};

