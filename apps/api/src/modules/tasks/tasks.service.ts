import type { TaskDifficulty, TaskStatus, UserRole } from '@prisma/client';
import { ApiError } from '../../errors/ApiError';
import { tracksRepository } from '../tracks/tracks.repository';
import { tasksRepository } from './tasks.repository';
import type { TaskDetailDto, TaskListItemDto, TaskRubricCriterionDto } from './tasks.types';
import type { CreateTaskBody, TaskListQuery, UpdateTaskBody } from './tasks.validation';

function toListItemDto(row: Awaited<ReturnType<typeof tasksRepository.list>>[number]): TaskListItemDto {
  return {
    id: row.id,
    trackId: row.trackId,
    title: row.title,
    slug: row.slug,
    description: row.description,
    difficulty: row.difficulty,
    status: row.status,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  };
}

function toDetailDto(
  row: NonNullable<Awaited<ReturnType<typeof tasksRepository.findById>>>
): TaskDetailDto {
  const rubricCriteria: TaskRubricCriterionDto[] | undefined = 'rubricCriteria' in row && Array.isArray(row.rubricCriteria)
    ? row.rubricCriteria.map((r) => ({
        id: r.id,
        order: r.order,
        title: r.title,
        description: r.description,
        maxScore: r.maxScore
      }))
    : undefined;
  return {
    id: row.id,
    trackId: row.trackId,
    title: row.title,
    slug: row.slug,
    description: row.description,
    difficulty: row.difficulty,
    status: row.status,
    instructions: row.instructions,
    expectedOutput: row.expectedOutput,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    ...(rubricCriteria && { rubricCriteria })
  };
}

export const tasksService = {
  listTasks: async (role: UserRole | undefined, query: TaskListQuery): Promise<TaskListItemDto[]> => {
    let trackId: string | undefined = query.trackId;
    if (query.trackSlug && !query.trackId) {
      const track = await tracksRepository.findBySlug(query.trackSlug);
      if (!track) throw new ApiError('Track not found', 404, { code: 'NOT_FOUND' });
      trackId = track.id;
    }
    const status: TaskStatus | undefined =
      role === 'ADMIN' ? (query.status as TaskStatus | undefined) : 'PUBLISHED';
    const rows = await tasksRepository.list({
      trackId,
      difficulty: query.difficulty as TaskDifficulty | undefined,
      status
    });
    return rows.map(toListItemDto);
  },

  getTaskById: async (taskId: string, role: UserRole | undefined): Promise<TaskDetailDto> => {
    const row = await tasksRepository.findById(taskId, true);
    if (!row) throw new ApiError('Task not found', 404, { code: 'NOT_FOUND' });
    if (role !== 'ADMIN' && row.status !== 'PUBLISHED') {
      throw new ApiError('Task not found', 404, { code: 'NOT_FOUND' });
    }
    return toDetailDto(row);
  },

  createTask: async (input: CreateTaskBody): Promise<TaskDetailDto> => {
    const track = await tracksRepository.findById(input.trackId);
    if (!track) throw new ApiError('Track not found', 404, { code: 'NOT_FOUND' });
    const slugTaken = await tasksRepository.findByTrackIdAndSlug(input.trackId, input.slug);
    if (slugTaken) {
      throw new ApiError('A task with this slug already exists in this track', 409, {
        code: 'SLUG_TAKEN'
      });
    }
    const row = await tasksRepository.create({
      trackId: input.trackId,
      title: input.title,
      slug: input.slug,
      description: input.description,
      difficulty: input.difficulty as TaskDifficulty,
      instructions: input.instructions,
      expectedOutput: input.expectedOutput ?? null,
      status: input.status as TaskStatus
    });
    return toDetailDto(row);
  },

  updateTask: async (taskId: string, input: UpdateTaskBody): Promise<TaskDetailDto> => {
    const existing = await tasksRepository.findById(taskId, false);
    if (!existing) throw new ApiError('Task not found', 404, { code: 'NOT_FOUND' });
    if (input.slug !== undefined && input.slug !== existing.slug) {
      const slugTaken = await tasksRepository.findByTrackIdAndSlug(existing.trackId, input.slug);
      if (slugTaken) {
        throw new ApiError('A task with this slug already exists in this track', 409, {
          code: 'SLUG_TAKEN'
        });
      }
    }
    const row = await tasksRepository.update(taskId, {
      title: input.title,
      slug: input.slug,
      description: input.description,
      difficulty: input.difficulty as TaskDifficulty | undefined,
      instructions: input.instructions,
      expectedOutput: input.expectedOutput,
      status: input.status as TaskStatus | undefined
    });
    return toDetailDto(row as NonNullable<Awaited<ReturnType<typeof tasksRepository.findById>>>);
  }
};
