'use client';

import { UploadIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button, buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { canShowPhotos } from '@/lib/images/cloudinary-url';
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

  const inputRef = useRef<HTMLInputElement>(null);
  // Numbers the selections. Only the newest one may change anything: a slow
  // older photo must not replace a newer choice, or switch the busy state off
  // while the newer one is still being made smaller.
  const latest = useRef(0);

  /** Forgets the selection, also in the native input (see `clear`). */
  const resetInput = () => {
    if (inputRef.current) inputRef.current.value = '';
  };

  const choose = async (picked: File | undefined) => {
    const request = ++latest.current;
    setUnreadable(false);
    if (!picked) {
      // The picker was emptied or canceled: the input shows no file, so the
      // form must not keep one either, and work in flight is dropped.
      setBusy(false);
      onBusyChange(false);
      onFileChange(null);
      return;
    }
    setBusy(true);
    onBusyChange(true);
    try {
      const small = await shrink(picked);
      if (request !== latest.current) return;
      onFileChange(small);
    } catch {
      if (request !== latest.current) return;
      // An unknown format, or a file that is not a picture at all.
      onFileChange(null);
      setUnreadable(true);
      resetInput();
    }
    setBusy(false);
    onBusyChange(false);
  };

  /**
   * Clears the photo and drops any work in flight. The native input is reset
   * too: it would keep the old file, and choosing that same file again would
   * not fire `change`, so the form would send no photo.
   */
  const clear = () => {
    latest.current++;
    setBusy(false);
    onBusyChange(false);
    onFileChange(null);
    resetInput();
  };

  const showCurrent =
    currentPublicId !== null && !removeCurrent && !file && canShowPhotos();

  return (
    <fieldset className="min-w-0 space-y-2">
      <legend className="mb-2 text-sm leading-none font-medium">
        {t('photo')}
      </legend>
      <p id="photo-hint" className="text-sm text-muted-foreground">
        {t('photoHint')}
      </p>

      {previewUrl && (
        <div className="relative aspect-4/3 max-w-sm overflow-hidden rounded-lg border bg-muted">
          {/* A temporary local address, which `next/image` cannot optimize. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewUrl}
            alt={t('photoPreviewAlt')}
            className="size-full object-contain"
          />
        </div>
      )}
      {showCurrent && (
        <div className="relative aspect-4/3 max-w-sm overflow-hidden rounded-lg border bg-muted">
          <RecipeImage
            publicId={currentPublicId}
            alt={recipeName}
            sizes="384px"
          />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        {/* The real file input is hidden: a bare one looks like a text field.
            The button next to it is its label, so a click or a tap opens the
            picker, and the input still takes the keyboard focus. */}
        <input
          ref={inputRef}
          id="photo"
          type="file"
          // Sent only as a fallback; the form replaces it with the small copy.
          name="image"
          accept={IMAGE_ACCEPT}
          aria-describedby="photo-hint"
          aria-invalid={unreadable ? true : undefined}
          onChange={event => void choose(event.target.files?.[0])}
          className="peer sr-only"
        />
        <label
          htmlFor="photo"
          className={cn(
            buttonVariants(),
            'cursor-pointer peer-focus-visible:border-ring peer-focus-visible:ring-[3px] peer-focus-visible:ring-ring/50'
          )}
        >
          <UploadIcon aria-hidden="true" />
          {file || showCurrent ? t('photoChooseAnother') : t('photoChoose')}
        </label>

        {file && (
          <Button type="button" variant="destructive" onClick={clear}>
            {t('photoClear')}
          </Button>
        )}
        {currentPublicId !== null && !file && !removeCurrent && (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button type="button" variant="destructive">
                {t('photoDelete')}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{t('photoDeleteTitle')}</AlertDialogTitle>
                <AlertDialogDescription>
                  {t('photoDeleteDescription')}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t('photoDeleteCancel')}</AlertDialogCancel>
                {/* Only marks the photo; it is deleted when the form is saved. */}
                <AlertDialogAction
                  variant="destructive"
                  onClick={() => onRemoveCurrentChange(true)}
                >
                  {t('photoDelete')}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
        {currentPublicId !== null && !file && removeCurrent && (
          <>
            <output className="text-sm text-muted-foreground">
              {t('photoRemovalNote')}
            </output>
            <Button type="button" onClick={() => onRemoveCurrentChange(false)}>
              {t('photoRemovalUndo')}
            </Button>
          </>
        )}
      </div>

      {busy && (
        <output className="block text-sm text-muted-foreground">
          {t('photoPreparing')}
        </output>
      )}
      {unreadable && (
        <p role="alert" className="text-sm text-destructive">
          {t('photoUnreadable')}
        </p>
      )}
      {removeCurrent && !file && (
        <input type="hidden" name="removeImage" value="1" />
      )}
    </fieldset>
  );
};
