import { redirect } from 'next/navigation';
import { ROUTES } from '@veriloom/shared-config';

export default function LoginPage() {
  redirect(ROUTES.login);
}
