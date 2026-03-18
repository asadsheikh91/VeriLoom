import type { Task } from '@skillproof/shared-types';

const getApiBaseUrl = () => process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:4000';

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

