import type { Task } from '@veriloom/shared-types';
import { getApiBaseUrl } from '@/lib/api-client';

export function useTasks() {
  const fetchTasks = async (): Promise<Task[]> => {
    const res = await fetch(`${getApiBaseUrl()}/api/tasks`);
    if (!res.ok) {
      throw new Error('Failed to fetch tasks');
    }
    const body = (await res.json()) as { success: boolean; data: Task[] };
    return body.data;
  };

  return { fetchTasks };
}

