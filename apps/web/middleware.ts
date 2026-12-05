import { NextResponse, type NextFetchEvent, type NextRequest } from 'next/server';
import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';

const isPublicRoute = createRouteMatcher([
  '/',
  '/sign-in(.*)',
  '/sign-up(.*)',
  '/forgot-password',
  '/login(.*)',
  '/register(.*)',
]);

const isProtectedRoute = createRouteMatcher(['/dashboard(.*)', '/onboarding(.*)']);

const clerkHandler = clerkMiddleware(async (auth, req) => {
  if (isPublicRoute(req)) {
    return;
  }
  if (isProtectedRoute(req)) {
    await auth().protect();
  }
});

// Demo mode: no Clerk session exists. Route protection is handled client-side by ProtectedRoute
// and server-side by the API (which validates the demo token against seeded users).
export default function middleware(req: NextRequest, evt: NextFetchEvent) {
  if (process.env.NEXT_PUBLIC_DEMO_MODE === 'true') return NextResponse.next();
  return clerkHandler(req, evt);
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|api/|trpc/|.*\\..*).*)',
  ],
};
