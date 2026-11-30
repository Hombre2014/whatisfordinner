import { SignUp } from '@clerk/nextjs';
import { useLocale } from 'next-intl';
import { Suspense } from 'react';

/**
 * Clerk's ready-made sign-up form, mounted under the current language
 * (`/en/sign-up`). The `<Suspense>` is required by Cache Components.
 */
export const SignUpPanel = () => {
  const locale = useLocale();

  return (
    <div className="flex justify-center px-4 py-12">
      <Suspense>
        <SignUp
          path={`/${locale}/sign-up`}
          signInUrl={`/${locale}/sign-in`}
          fallbackRedirectUrl={`/${locale}`}
        />
      </Suspense>
    </div>
  );
};
