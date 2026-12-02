'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useFormStatus } from 'react-dom';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';

type DeleteRecipeButtonProps = {
  /** The server action that deletes the recipe (passed in so tests can fake it). */
  action: (formData: FormData) => void | Promise<void>;
  recipeId: string;
  recipeName: string;
};

/** The red button inside the dialog; it reads whether the form is sending. */
const ConfirmDeleteButton = () => {
  const t = useTranslations('Recipes.delete');
  const { pending } = useFormStatus();

  return (
    <Button type="submit" variant="destructive" disabled={pending}>
      {pending ? t('deleting') : t('confirm')}
    </Button>
  );
};

/**
 * "Delete" with a confirmation. Nothing is deleted until the user confirms in
 * the dialog; the dialog opens with the cancel button focused.
 */
export const DeleteRecipeButton = ({
  action,
  recipeId,
  recipeName,
}: DeleteRecipeButtonProps) => {
  const t = useTranslations('Recipes.delete');
  const locale = useLocale();

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="destructive">{t('button')}</Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <form action={action} className="grid gap-4">
          <input type="hidden" name="recipeId" value={recipeId} />
          <input type="hidden" name="locale" value={locale} />
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t('title', { name: recipeName })}
            </AlertDialogTitle>
            <AlertDialogDescription>{t('description')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('cancel')}</AlertDialogCancel>
            <ConfirmDeleteButton />
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
};
