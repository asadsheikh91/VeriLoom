export type TaskDifficulty = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';

export interface Task {
  id: string;
  title: string;
  description: string;
  difficulty: TaskDifficulty;
  trackId: string | null;
  estimatedDurationMinutes: number;
  createdAt: string;
  updatedAt: string;
}

