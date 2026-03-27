import { redirect } from 'next/navigation';
import { ROUTES } from '@skillproof/shared-config';

export default function LoginPage() {
  redirect(ROUTES.login);
}
