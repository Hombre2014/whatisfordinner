import { HeartIcon } from 'lucide-react';
import { cn } from 'cn';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';

type FavoriteButtonProps = {
  /** The server action that saves the mark (passed in so tests can fake it). */
  action: (formData: FormData) => void | Promise<void>;
  recipeId: string;
  recipeName: string;
  isFavorite: boolean;
  /** Show the word next to the heart; without it the button is only the heart. */
  showText?: boolean;
  className?: string;
};

/**
 * The heart that marks a recipe as a favorite. It is a plain form, so it works
 * without client-side JavaScript. The button keeps one name and says whether it
 * is on with `aria-pressed`; the form sends the state the click should set.
 */
export const FavoriteButton = ({
  action,
  recipeId,
  recipeName,
  isFavorite,
  showText = false,
  className,
}: FavoriteButtonProps) => {
  const t = useTranslations('Recipes.favorite');
  const locale = useLocale();

  return (
    <form action={action} className={className}>
      <input type="hidden" name="recipeId" value={recipeId} />
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="favorite" value={String(!isFavorite)} />
      <Button
        type="submit"
        variant="ghost"
        size={showText ? 'default' : 'icon'}
        aria-pressed={isFavorite}
        aria-label={t('label', { name: recipeName })}
      >
        <HeartIcon className={cn(isFavorite && 'fill-current text-primary')} />
        {showText && t('text')}
      </Button>
    </form>
  );
};
