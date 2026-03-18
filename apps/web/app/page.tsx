import Link from 'next/link';
import { ROUTES } from '@skillproof/shared-config';

export default function HomePage() {
  return (
    <main style={{ padding: '2rem' }}>
      <h1>SkillProof</h1>
      <p>Proof-of-skill platform for fair, practical hiring.</p>
      <nav style={{ marginTop: '1rem', display: 'flex', gap: '1rem' }}>
        <Link href={ROUTES.login}>Login</Link>
        <Link href={ROUTES.register}>Register</Link>
        <Link href={ROUTES.tasks}>Browse Tasks</Link>
      </nav>
    </main>
  );
}

