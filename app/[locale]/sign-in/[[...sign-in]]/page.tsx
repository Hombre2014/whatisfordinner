import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { SignInPanel } from '@/components/auth/SignInPanel';

export const generateMetadata = async (): Promise<Metadata> => {
  const t = await getTranslations('Auth');
  return { title: t('signIn') };
};

export default function SignInPage() {
  return <SignInPanel />;
}
