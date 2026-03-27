import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';
import type { UserRole } from '@skillproof/shared-types';

const isPublicRoute = createRouteMatcher([
  '/',
  '/sign-in(.*)',
  '/sign-up(.*)',
  // Legacy auth routes retained as redirects.
  '/login(.*)',
  '/register(.*)'
]);

const isProtectedAppRoute = createRouteMatcher(['/dashboard(.*)', '/onboarding(.*)']);
const completeProfilePath = '/onboarding/complete-profile';

const roleToDashboard: Record<UserRole, string> = {
  INDIVIDUAL: '/dashboard/individual',
  COMPANY: '/dashboard/company',
  ADMIN: '/dashboard/admin'
};

const extractRoleFromClaims = (claims: unknown): UserRole | null => {
  if (!claims || typeof claims !== 'object') return null;
  const c = claims as Record<string, unknown>;
  const metadataRole =
    ((c.metadata as Record<string, unknown> | undefined)?.role as string | undefined) ??
    ((c.public_metadata as Record<string, unknown> | undefined)?.role as string | undefined) ??
    ((c.publicMetadata as Record<string, unknown> | undefined)?.role as string | undefined);
  if (metadataRole === 'INDIVIDUAL' || metadataRole === 'COMPANY' || metadataRole === 'ADMIN') {
    return metadataRole;
  }
  return null;
};

export default clerkMiddleware(async (auth, req) => {
  if (isPublicRoute(req)) {
    return;
  }
  if (!isProtectedAppRoute(req)) {
    await auth().protect();
    return;
  }

  const authState = auth();
  await authState.protect();

  const role = extractRoleFromClaims(authState.sessionClaims);
  const path = req.nextUrl.pathname;
  console.info('[auth-middleware] decision:start', { path, hasRoleClaim: Boolean(role) });

  if (!role) {
    // Role claim can be stale immediately after onboarding completion.
    // Allow request to continue and let DB-backed /api/auth/me guards decide.
    console.info('[auth-middleware] allow:no-role-claim', { path });
    return;
  }

  if (path === completeProfilePath) {
    console.info('[auth-middleware] redirect:onboarding-to-dashboard', { role });
    const url = req.nextUrl.clone();
    url.pathname = roleToDashboard[role];
    url.search = '';
    return NextResponse.redirect(url);
  }

  if (path.startsWith('/dashboard/individual') && role !== 'INDIVIDUAL') {
    console.info('[auth-middleware] redirect:wrong-individual-dashboard', { role });
    const url = req.nextUrl.clone();
    url.pathname = roleToDashboard[role];
    url.search = '';
    return NextResponse.redirect(url);
  }
  if (path.startsWith('/dashboard/company') && role !== 'COMPANY') {
    console.info('[auth-middleware] redirect:wrong-company-dashboard', { role });
    const url = req.nextUrl.clone();
    url.pathname = roleToDashboard[role];
    url.search = '';
    return NextResponse.redirect(url);
  }
  if (path.startsWith('/dashboard/admin') && role !== 'ADMIN') {
    console.info('[auth-middleware] redirect:wrong-admin-dashboard', { role });
    const url = req.nextUrl.clone();
    url.pathname = roleToDashboard[role];
    url.search = '';
    return NextResponse.redirect(url);
  }
});

export const config = {
  matcher: [
    // Skip Next.js internals and static assets.
    '/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)',
    '/(api|trpc)(.*)',
  ],
};