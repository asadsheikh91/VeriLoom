'use client';

import Link from 'next/link';
import { ROUTES } from '@skillproof/shared-config';

export default function DashboardPage() {
  return (
    <main style={{ padding: '2rem' }}>
      <h1>Dashboard</h1>
      <ul>
        <li>
          <Link href={ROUTES.tasks}>Browse tasks</Link>
        </li>
      </ul>
    </main>
  );
}

