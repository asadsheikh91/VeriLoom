import { SignIn } from '@clerk/nextjs';
import { ROUTES } from '@veriloom/shared-config';
import { AuthShell } from '@/components/auth/auth-shell';
import { AuthDecorations } from '@/components/auth/auth-decorations';
import { clerkAuthAppearance } from '@/lib/auth-theme';
import { DEMO_MODE } from '@/lib/demo';
import { DemoPersonaPicker } from '@/components/demo/demo-ui';

const fallbackRedirectUrl =
  process.env.NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL ?? ROUTES.dashboard;

export default function SignInPage() {
  if (DEMO_MODE) return <DemoPersonaPicker />;
  return (
    <AuthShell
      title="Welcome Back"
      subtitle="Log in to your VeriLoom account and continue proving your skills."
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
