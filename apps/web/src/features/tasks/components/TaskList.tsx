import { useEffect, useState } from 'react';
import type { Task } from '@skillproof/shared-types';
import { useTasks } from '../hooks/useTasks';

export function TaskList() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const { fetchTasks } = useTasks();

  useEffect(() => {
    fetchTasks().then(setTasks).catch(() => {
      setTasks([]);
    });
  }, [fetchTasks]);

  if (!tasks.length) {
    return <p>No tasks yet.</p>;
  }

  return (
    <ul>
      {tasks.map((task) => (
        <li key={task.id}>
          <strong>{task.title}</strong> – {task.difficulty.toLowerCase()} ({task.estimatedDurationMinutes}{' '}
          min)
        </li>
      ))}
    </ul>
  );
}

