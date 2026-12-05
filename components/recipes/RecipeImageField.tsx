'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { IMAGE_ACCEPT } from '@/lib/images/image-file';
import { shrinkImage } from '@/lib/images/shrink-image';
import { RecipeImage } from './RecipeImage';

type RecipeImageFieldProps = {
  /** The photo the user picked, already made smaller, or `null`. */
  file: File | null;
  onFileChange: (file: File | null) => void;
  /** The photo the recipe has now (edit form), or `null`. */
  currentPublicId: string | null;
  /** Remove the current photo when saving. */
  removeCurrent: boolean;
  onRemoveCurrentChange: (remove: boolean) => void;
  /** Tells the form to wait while a big photo is being made smaller. */
  onBusyChange: (busy: boolean) => void;
  /** The recipe's name, as the alt text of the current photo. */
  recipeName: string;
  /** Makes a photo smaller; replaced in tests, which have no canvas. */
  shrink?: (file: File) => Promise<File>;
};

/**
 * The address of a picked photo, for the preview, released when the photo
 * changes or the field goes away. It is derived from the photo (not stored in
 * state), because the field is rebuilt after a submit with mistakes in it
 * while the form keeps the photo.
 */
const useObjectUrl = (file: File | null) => {
  const url = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url]
  );
  return url;
};

/**
 * Picks the recipe's one photo. The browser makes it smaller first (phone
 * photos are many megabytes) and the form sends the small copy; the server
 * checks it again. The choice is kept by the parent form, because the form's
 * fields are rebuilt after a submit with mistakes in it and a file input
 * cannot be filled in again.
 */
export const RecipeImageField = ({
  file,
  onFileChange,
  currentPublicId,
  removeCurrent,
  onRemoveCurrentChange,
  onBusyChange,
  recipeName,
  shrink = shrinkImage,
}: RecipeImageFieldProps) => {
  const t = useTranslations('Recipes.form');
  const [unreadable, setUnreadable] = useState(false);
  const [busy, setBusy] = useState(false);
  const previewUrl = useObjectUrl(file);

  const choose = async (picked: File | undefined, input: HTMLInputElement) => {
    setUnreadable(false);
    if (!picked) return;
    setBusy(true);
    onBusyChange(true);
    try {
      onFileChange(await shrink(picked));
    } catch {
      // An unknown format, or a file that is not a picture at all.
      onFileChange(null);
      setUnreadable(true);
      input.value = '';
    } finally {
      setBusy(false);
      onBusyChange(false);
    }
  };

  const showCurrent = currentPublicId !== null && !removeCurrent && !file;

  return (
    <div className="space-y-2">
      <Label htmlFor="photo">{t('photo')}</Label>
      <p id="photo-hint" className="text-sm text-muted-foreground">
        {t('photoHint')}
      </p>

      {previewUrl && (
        <div className="relative aspect-4/3 max-w-sm overflow-hidden rounded-lg border">
          {/* A temporary local address, which `next/image` cannot optimize. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewUrl}
            alt={t('photoPreviewAlt')}
            className="size-full object-cover"
          />
        </div>
      )}
      {showCurrent && (
        <div className="relative aspect-4/3 max-w-sm overflow-hidden rounded-lg border">
          <RecipeImage
            publicId={currentPublicId}
            alt={recipeName}
            sizes="384px"
          />
        </div>
      )}

      <Input
        id="photo"
        type="file"
        // Sent only as a fallback; the form replaces it with the small copy.
        name="image"
        accept={IMAGE_ACCEPT}
        aria-describedby="photo-hint"
        aria-invalid={unreadable ? true : undefined}
        onChange={event =>
          void choose(event.target.files?.[0], event.currentTarget)
        }
      />
      {busy && (
        <p role="status" className="text-sm text-muted-foreground">
          {t('photoPreparing')}
        </p>
      )}
      {unreadable && (
        <p role="alert" className="text-sm text-destructive">
          {t('photoUnreadable')}
        </p>
      )}

      {file && (
        <Button
          type="button"
          variant="outline"
          onClick={() => onFileChange(null)}
        >
          {t('photoClear')}
        </Button>
      )}
      {currentPublicId !== null && !file && (
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={removeCurrent}
            onChange={event => onRemoveCurrentChange(event.target.checked)}
            className="size-4 accent-primary"
          />
          {t('photoRemove')}
        </label>
      )}
      {removeCurrent && !file && (
        <input type="hidden" name="removeImage" value="1" />
      )}
    </div>
  );
};
