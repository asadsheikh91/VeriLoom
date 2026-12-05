export const authColors = {
  primary: '#12150D',
  text: '#12150D',
  subtext: '#3B4330',
} as const;

/** Clerk widget theme (real sign-in only). Ink primary, drafted 6px corners, no soft shadows. */
export const clerkAuthAppearance = {
  variables: {
    colorPrimary: authColors.primary,
    colorText: authColors.text,
    borderRadius: '6px',
  },
  elements: {
    card: 'shadow-none border-0 bg-transparent p-0 w-full max-w-[420px]',
    headerTitle: 'hidden',
    headerSubtitle: 'hidden',
    socialButtonsBlockButton: 'rounded-md border border-line py-3 text-sm font-semibold',
    formButtonPrimary: 'rounded-md py-3 text-[15px] font-semibold shadow-none',
    footerAction: 'hidden',
  },
} as const;
