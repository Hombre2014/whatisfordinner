import { getLocale, getTranslations } from 'next-intl/server';
import { loadIngredientPicker } from '@/lib/kitchen/ingredient-picker';
import { ingredientLocaleOf } from '@/lib/kitchen/kitchen-query';
import { loadProfileValues } from '@/lib/profile/profile-store';
import type { ProfileFormState } from '@/lib/profile/profile-values';
import { requireCurrentUser } from '@/lib/users/require-user';
import { ProfileForm } from './ProfileForm';

/**
 * The signed-in user's profile. It reads the session, so the page wraps it in
 * `<Suspense>`.
 */
export const ProfileContent = async ({
  saveAction,
}: {
  saveAction: (
    previous: ProfileFormState,
    formData: FormData
  ) => Promise<ProfileFormState>;
}) => {
  const [user, locale, t] = await Promise.all([
    requireCurrentUser(),
    getLocale(),
    getTranslations('Pages'),
  ]);
  const language = ingredientLocaleOf(locale);
  const [values, groups] = await Promise.all([
    loadProfileValues(user.id, user.locale, language),
    loadIngredientPicker(language),
  ]);

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10 sm:px-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold">{t('profile.heading')}</h1>
        <p className="text-muted-foreground">{t('profile.description')}</p>
      </header>
      <ProfileForm initial={values} groups={groups} action={saveAction} />
    </div>
  );
};
