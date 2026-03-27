'use client';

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
    return (
      <p className="rounded-2xl border border-dashed border-border bg-elevated/50 px-4 py-8 text-center text-sm text-fg-muted">
        No tasks yet.
      </p>
    );
  }

  return (
    <ul className="space-y-3">
      {tasks.map((task) => (
        <li
          key={task.id}
          className="rounded-2xl border border-border bg-elevated p-4 shadow-sm transition hover:border-brand/30 dark:bg-elevated/80"
        >
          <strong className="text-fg">{task.title}</strong>
          <span className="mt-1 block text-sm text-fg-muted">
            {task.difficulty.toLowerCase()} · {task.estimatedDurationMinutes} min
          </span>
        </li>
      ))}
    </ul>
  );
}
