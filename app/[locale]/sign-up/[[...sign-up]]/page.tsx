import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { SignUpPanel } from '@/components/auth/SignUpPanel';

export const generateMetadata = async (): Promise<Metadata> => {
  const t = await getTranslations('Auth');
  return { title: t('signUp') };
};

export default function SignUpPage() {
  return <SignUpPanel />;
}
