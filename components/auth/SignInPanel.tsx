import { SignIn } from '@clerk/nextjs';
import { useLocale } from 'next-intl';
import { Suspense } from 'react';

/**
 * Clerk's ready-made sign-in form, mounted under the current language
 * (`/en/sign-in`). The `<Suspense>` is required by Cache Components.
 */
export const SignInPanel = () => {
  const locale = useLocale();

  return (
    <div className="flex justify-center px-4 py-12">
      <Suspense>
        <SignIn
          path={`/${locale}/sign-in`}
          signUpUrl={`/${locale}/sign-up`}
          fallbackRedirectUrl={`/${locale}`}
        />
      </Suspense>
    </div>
  );
};
