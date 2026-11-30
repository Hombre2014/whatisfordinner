import { Show, UserButton } from '@clerk/nextjs';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';

/**
 * Sign-in and sign-up links for visitors, Clerk's user menu for signed-in
 * users. `<Show>` reads the request, so the caller wraps this in `<Suspense>`.
 */
export const AuthControls = () => {
  const t = useTranslations('Auth');

  return (
    <>
      <Show when="signed-out">
        <Button asChild variant="ghost">
          <Link href="/sign-in">{t('signIn')}</Link>
        </Button>
        <Button asChild className="hidden sm:inline-flex">
          <Link href="/sign-up">{t('signUp')}</Link>
        </Button>
      </Show>
      <Show when="signed-in">
        <UserButton />
      </Show>
    </>
  );
};
