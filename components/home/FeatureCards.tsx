import { BookOpen, Refrigerator, Users } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Link } from '@/i18n/navigation';

// `key` is the entry in messages/*.json (`Home.features`).
const FEATURES = [
  {
    key: 'kitchen',
    href: '/kitchen',
    icon: Refrigerator,
    band: 'from-primary/30 to-primary/5',
    iconClass: 'text-primary',
  },
  {
    key: 'recipes',
    href: '/recipes',
    icon: BookOpen,
    // In dark mode a faint tomato tint over the dark green card turns brown,
    // so the band is a stronger coral there and the icon switches to dark.
    band: 'from-highlight/30 to-highlight/5 dark:from-highlight/85 dark:to-highlight/60',
    iconClass: 'text-primary dark:text-highlight-foreground',
  },
  {
    key: 'friends',
    href: '/friends',
    icon: Users,
    band: 'from-secondary to-primary/10',
    iconClass: 'text-primary',
  },
] as const;

/** Three entry points to the main areas of the app. */
export const FeatureCards = () => {
  const t = useTranslations('Home');

  return (
    <section
      aria-labelledby="features-heading"
      className="mx-auto max-w-6xl px-4 pb-20 sm:px-6"
    >
      <h2 id="features-heading" className="sr-only">
        {t('featuresHeading')}
      </h2>
      <ul className="grid gap-5 md:grid-cols-3">
        {FEATURES.map(({ key, href, icon: Icon, band, iconClass }) => (
          <li key={key}>
            <Link
              href={href}
              className="group block h-full rounded-xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              <Card className="h-full pt-0 transition-shadow group-hover:shadow-lg">
                <div
                  className={`flex h-28 items-center justify-center bg-linear-to-br ${band}`}
                  aria-hidden
                >
                  <Icon className={`size-10 ${iconClass}`} />
                </div>
                <CardHeader>
                  <CardTitle className="font-heading text-lg font-semibold">
                    <h3>{t(`features.${key}.title`)}</h3>
                  </CardTitle>
                  <CardDescription>
                    {t(`features.${key}.description`)}
                  </CardDescription>
                </CardHeader>
                <CardContent className="mt-auto text-sm font-semibold text-primary group-hover:underline">
                  {t('open')}
                </CardContent>
              </Card>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
};
