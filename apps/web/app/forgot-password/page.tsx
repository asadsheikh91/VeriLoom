import Link from 'next/link';
import { ROUTES } from '@skillproof/shared-config';

export default function ForgotPasswordPage() {
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-16">
      <h1 className="text-2xl font-bold text-[#18181b]">Forgot password</h1>
      <p className="mt-2 text-[#52525b]">
        SkillProof uses Clerk for sign-in. Open the sign-in page and use the &quot;Forgot password&quot;
        link on the Clerk form, or contact support if you still need help.
      </p>
      <Link
        href={ROUTES.login}
        className="mt-8 text-sm font-semibold text-[#84cc16] hover:text-[#65a30d] hover:underline"
      >
        Back to Log In
      </Link>
    </div>
  );
}
