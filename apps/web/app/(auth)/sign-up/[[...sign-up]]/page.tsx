import { SignUp } from '@clerk/nextjs';
import { ROUTES } from '@skillproof/shared-config';
import { AuthShell } from '@/components/auth/auth-shell';
import { AuthDecorations } from '@/components/auth/auth-decorations';
import { clerkAuthAppearance } from '@/lib/auth-theme';

const fallbackRedirectUrl =
  process.env.NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL ?? ROUTES.dashboard;

export default function SignUpPage() {
  return (
    <AuthShell
      title="Create your account"
      subtitle="Sign up with email or Google / GitHub when those providers are enabled in Clerk."
      footerText="Already registered?"
      footerLinkText="Sign in"
      footerHref={ROUTES.login}
      decorations={<AuthDecorations />}
    >
      <SignUp
        routing="path"
        path={ROUTES.register}
        signInUrl={ROUTES.login}
        fallbackRedirectUrl={fallbackRedirectUrl}
        appearance={clerkAuthAppearance}
      />
    </AuthShell>
  );
}
