export const authColors = {
    primary: '#84cc16',
    text: '#18181b',
    subtext: '#52525b',
  } as const;
  
  export const clerkAuthAppearance = {
    variables: {
      colorPrimary: authColors.primary,
      borderRadius: '12px',
    },
    elements: {
      card: 'shadow-none border-0 bg-transparent p-0 w-full max-w-[420px]',
      headerTitle: 'hidden',
      headerSubtitle: 'hidden',
      socialButtonsBlockButton:
        'rounded-xl border border-zinc-200 py-3 text-sm font-semibold',
      formButtonPrimary:
        'rounded-xl py-3.5 text-[15px] font-semibold shadow-[0_8px_24px_rgba(132,204,22,0.35)]',
      footerAction: 'hidden',
    },
  } as const;