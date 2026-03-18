import type { TaskDifficulty, TaskStatus } from '@prisma/client';
import { prisma } from '../../db/prisma';

type ListTasksFilters = {
  trackId?: string;
  difficulty?: TaskDifficulty;
  status?: TaskStatus;
};

type CreateTaskInput = {
  trackId: string;
  title: string;
  slug: string;
  description: string;
  difficulty: TaskDifficulty;
  instructions: string;
  expectedOutput?: string | null;
  status: TaskStatus;
};

type UpdateTaskInput = {
  title?: string;
  slug?: string;
  description?: string;
  difficulty?: TaskDifficulty;
  instructions?: string;
  expectedOutput?: string | null;
  status?: TaskStatus;
};

export const tasksRepository = {
  findByTrackIdAndSlug: (trackId: string, slug: string) => {
    return prisma.task.findFirst({
      where: { trackId, slug }
    });
  },

  list: (filters: ListTasksFilters) => {
    return prisma.task.findMany({
      where: {
        ...(filters.trackId && { trackId: filters.trackId }),
        ...(filters.difficulty && { difficulty: filters.difficulty }),
        ...(filters.status && { status: filters.status })
      },
      orderBy: [{ trackId: 'asc' }, { createdAt: 'desc' }]
    });
  },

  findById: (id: string, includeRubric = false) => {
    return prisma.task.findUnique({
      where: { id },
      include: {
        rubricCriteria: includeRubric
          ? { orderBy: { order: 'asc' } }
          : false
      }
    });
  },

  create: (input: CreateTaskInput) => {
    return prisma.task.create({
      data: {
        trackId: input.trackId,
        title: input.title,
        slug: input.slug,
        description: input.description,
        difficulty: input.difficulty,
        instructions: input.instructions,
        expectedOutput: input.expectedOutput ?? undefined,
        status: input.status
      },
      include: { rubricCriteria: { orderBy: { order: 'asc' } } }
    });
  },

  update: (id: string, input: UpdateTaskInput) => {
    return prisma.task.update({
      where: { id },
      data: {
        ...(input.title !== undefined && { title: input.title }),
        ...(input.slug !== undefined && { slug: input.slug }),
        ...(input.description !== undefined && { description: input.description }),
        ...(input.difficulty !== undefined && { difficulty: input.difficulty }),
        ...(input.instructions !== undefined && { instructions: input.instructions }),
        ...(input.expectedOutput !== undefined && { expectedOutput: input.expectedOutput }),
        ...(input.status !== undefined && { status: input.status })
      },
      include: { rubricCriteria: { orderBy: { order: 'asc' } } }
    });
  }
};
