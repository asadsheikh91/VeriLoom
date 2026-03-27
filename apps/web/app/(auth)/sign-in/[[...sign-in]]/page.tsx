import { SignIn } from '@clerk/nextjs';
import { ROUTES } from '@skillproof/shared-config';
import { AuthShell } from '@/components/auth/auth-shell';
import { AuthDecorations } from '@/components/auth/auth-decorations';
import { clerkAuthAppearance } from '@/lib/auth-theme';

const fallbackRedirectUrl =
  process.env.NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL ?? ROUTES.dashboard;

export default function SignInPage() {
  return (
    <AuthShell
      title="Welcome Back"
      subtitle="Log in to your SkillProof account and continue proving your skills."
      footerText="Don’t have an account?"
      footerLinkText="Sign Up"
      footerHref={ROUTES.register}
      decorations={<AuthDecorations />}
    >
      <SignIn
        routing="path"
        path={ROUTES.login}
        signUpUrl={ROUTES.register}
        fallbackRedirectUrl={fallbackRedirectUrl}
        appearance={clerkAuthAppearance}
      />
    </AuthShell>
  );
}
