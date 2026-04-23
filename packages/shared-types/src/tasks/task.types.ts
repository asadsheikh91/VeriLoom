export type TaskDifficulty = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
export type TaskStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

/**
 * Matches TaskListItemDto returned by GET /api/tasks
 */
export interface Task {
  id: string;
  trackId: string;
  title: string;
  slug: string;
  description: string;
  difficulty: TaskDifficulty;
  status: TaskStatus;
  createdAt: string;
  updatedAt: string;
}

export interface TaskRubricCriterion {
  id: string;
  order: number;
  title: string;
  description: string | null;
  maxScore: number;
}

/**
 * Matches TaskDetailDto returned by GET /api/tasks/:taskId
 */
export interface TaskDetail extends Task {
  instructions: string;
  expectedOutput: string | null;
  rubricCriteria?: TaskRubricCriterion[];
}
