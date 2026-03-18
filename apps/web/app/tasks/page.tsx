import { TaskList } from '@/src/features/tasks/components/TaskList';

export default function TasksPage() {
  return (
    <main style={{ padding: '2rem' }}>
      <h1>Tasks</h1>
      <TaskList />
    </main>
  );
}

