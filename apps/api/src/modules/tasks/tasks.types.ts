import type { TaskDifficulty, TaskStatus } from '@prisma/client';

export type TaskListItemDto = {
  id: string;
  trackId: string;
  title: string;
  slug: string;
  description: string;
  difficulty: TaskDifficulty;
  status: TaskStatus;
  createdAt: Date;
  updatedAt: Date;
};

export type TaskRubricCriterionDto = {
  id: string;
  order: number;
  title: string;
  description: string | null;
  maxScore: number;
};

export type TaskDetailDto = TaskListItemDto & {
  instructions: string;
  expectedOutput: string | null;
  rubricCriteria?: TaskRubricCriterionDto[];
};
