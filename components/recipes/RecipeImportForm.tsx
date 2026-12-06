'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useActionState, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Link } from '@/i18n/navigation';
import {
  EMPTY_IMPORT_FORM_STATE,
  type ImportFormError,
  type ImportFormState,
} from '@/lib/recipes/import/import-form';

type RecipeImportFormProps = {
  /** The server action that imports the recipe (passed in so tests can fake it). */
  action: (
    previous: ImportFormState,
    formData: FormData
  ) => Promise<ImportFormState>;
};

/** Errors after which pasting the page's HTML is the way forward. */
const PASTE_HELPS: ImportFormError[] = [
  'unreachable',
  'timeout',
  'refused',
  'noRecipe',
  'invalidRecipe',
];

/**
 * The form to add a recipe from a web page. The link is fetched by the server;
 * when a site refuses that, the user can paste the page's HTML instead.
 */
export const RecipeImportForm = ({ action }: RecipeImportFormProps) => {
  const [session, setSession] = useState(0);

  // With `cacheComponents`, Next keeps a page you left hidden and shows it
  // again on the way back, state included. Effects are cleaned up when a page
  // is hidden, so this starts a fresh form (no old error, empty fields).
  useEffect(() => () => setSession(value => value + 1), []);

  return <RecipeImportFormSession key={session} action={action} />;
};

const RecipeImportFormSession = ({ action }: RecipeImportFormProps) => {
  const [state, formAction, pending] = useActionState(
    action,
    EMPTY_IMPORT_FORM_STATE
  );
  // Kept here, outside the fields that are rebuilt after every submit, and not
  // sent back by the server: a pasted page is large, and the form state travels
  // with the next request, so a second copy could push it past the body limit.
  const [html, setHtml] = useState('');
  // Whether the paste section is open, kept for the same reason. It follows the
  // user (and the browser's own toggle), so clearing the text does not fold it.
  const [pasteOpened, setPasteOpened] = useState(false);

  return (
    <form
      action={formAction}
      // The server validates and answers in the page language.
      noValidate
      className="mx-auto max-w-3xl px-4 py-10 sm:px-6"
    >
      {/* Remounted on every submit, so the fields are filled in again. */}
      <RecipeImportFields
        key={state.attempt}
        state={state}
        pending={pending}
        html={html}
        onHtmlChange={setHtml}
        pasteOpened={pasteOpened}
        onPasteOpenedChange={setPasteOpened}
      />
    </form>
  );
};

const RecipeImportFields = ({
  state,
  pending,
  html,
  onHtmlChange,
  pasteOpened,
  onPasteOpenedChange,
}: {
  state: ImportFormState;
  pending: boolean;
  html: string;
  onHtmlChange: (html: string) => void;
  pasteOpened: boolean;
  onPasteOpenedChange: (open: boolean) => void;
}) => {
  const t = useTranslations('Recipes.import');
  const locale = useLocale();
  // An error is about what was sent. Once the user edits a field or sends it
  // again, it is out of date. A new answer remounts these fields (see the key
  // above), so its error shows again.
  const [edited, setEdited] = useState(false);
  const error = edited || pending ? null : state.error;

  const linkError = error === 'urlRequired' || error === 'invalidUrl';
  // With pasted HTML the page is not downloaded, so `tooLarge` is about it.
  const htmlError = error === 'tooLarge' && html.trim() !== '';
  // A folded section opens when the user opened it, it holds something, or an
  // error says pasting could help. Based on the answer, not on `error`, so the
  // section does not fold shut while the user types in it or the next import
  // runs.
  const pasteOpen =
    pasteOpened ||
    html !== '' ||
    (state.error !== null && PASTE_HELPS.includes(state.error));

  return (
    // Locked while importing, which can take several seconds.
    <fieldset
      disabled={pending}
      onChange={() => setEdited(true)}
      className="min-w-0 space-y-8"
    >
      <input type="hidden" name="locale" value={locale} />

      <div>
        <h1 className="text-3xl font-bold">{t('heading')}</h1>
        <p className="mt-2 text-muted-foreground">{t('intro')}</p>
      </div>

      {error !== null && !linkError && !htmlError && (
        <div
          role="alert"
          className="space-y-2 rounded-lg bg-destructive/10 p-3 text-destructive"
        >
          <p>{t(`errors.${error}`)}</p>
          {error === 'duplicate' && state.duplicateId && (
            <p>
              <Link
                href={`/recipes/${state.duplicateId}`}
                className="font-bold underline"
              >
                {t('openExisting')}
              </Link>
            </p>
          )}
        </div>
      )}

      <div className="space-y-2">
        <Label htmlFor="url">{t('url')}</Label>
        <Input
          id="url"
          name="url"
          type="url"
          inputMode="url"
          autoComplete="off"
          placeholder={t('urlPlaceholder')}
          defaultValue={state.url}
          aria-invalid={linkError ? true : undefined}
          aria-describedby={linkError ? 'url-error url-hint' : 'url-hint'}
        />
        <p id="url-hint" className="text-sm text-muted-foreground">
          {t('urlHint')}
        </p>
        {linkError && (
          <p id="url-error" role="alert" className="text-sm text-destructive">
            {t(`errors.${error}`)}
          </p>
        )}
      </div>

      <details
        open={pasteOpen}
        onToggle={event => onPasteOpenedChange(event.currentTarget.open)}
        className="rounded-lg border p-4"
      >
        <summary className="cursor-pointer font-bold">
          {t('pasteSummary')}
        </summary>
        <div className="mt-4 space-y-2">
          <p className="text-sm text-muted-foreground">{t('pasteIntro')}</p>
          <Label htmlFor="html">{t('html')}</Label>
          <Textarea
            id="html"
            name="html"
            rows={8}
            autoComplete="off"
            spellCheck={false}
            value={html}
            onChange={event => onHtmlChange(event.target.value)}
            aria-invalid={htmlError ? true : undefined}
            aria-describedby={htmlError ? 'html-error' : undefined}
          />
          {htmlError && (
            <p
              id="html-error"
              role="alert"
              className="text-sm text-destructive"
            >
              {t('errors.tooLarge')}
            </p>
          )}
        </div>
      </details>

      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? t('importing') : t('submit')}
        </Button>
        <Button asChild variant="outline">
          <Link href="/recipes">{t('cancel')}</Link>
        </Button>
      </div>
    </fieldset>
  );
};
