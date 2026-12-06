import {
  deleteImage,
  getCloudinaryConfig,
  uploadImage,
} from '@/lib/images/cloudinary';
import { cloudinaryImageUrl } from '@/lib/images/cloudinary-url';
import { checkImageFile } from '@/lib/images/image-file';
import type { PhotoError } from './recipe-form-state';
import { userHasImage, type StoredImage } from './recipe-store';

/** The result of reading the photo from a submitted form. */
export type PhotoResult =
  { ok: true; image: StoredImage | null } | { ok: false; error: PhotoError };

/**
 * Uploads checked image bytes and returns the stored photo. The public id is
 * made on the server. `incomingTransformation` is applied by Cloudinary before
 * the image is stored (the importer uses it to limit the size).
 */
export const storeImage = async (
  bytes: Uint8Array<ArrayBuffer>,
  type: string,
  incomingTransformation?: string
): Promise<PhotoResult> => {
  const config = getCloudinaryConfig();
  if (!config) return { ok: false, error: 'imageUnavailable' };

  try {
    const { publicId } = await (incomingTransformation === undefined
      ? uploadImage(config, bytes, type)
      : uploadImage(config, bytes, type, incomingTransformation));
    return {
      ok: true,
      image: { publicId, url: cloudinaryImageUrl(config.cloudName, publicId) },
    };
  } catch {
    // Never log the error: it can carry details of the Cloudinary account.
    return { ok: false, error: 'imageUploadFailed' };
  }
};

/**
 * Checks the photo of a submitted recipe form and uploads it. No file (or an
 * empty file input) is not an error: `image` is then `null`. The file's type
 * comes from its first bytes, never from its name or the browser's claim. The
 * public id is made on the server, so nothing from the form decides where the
 * photo lives. Call this only after the text of the form was validated, so a
 * rejected form uploads nothing.
 */
export const prepareRecipePhoto = async (
  formData: FormData
): Promise<PhotoResult> => {
  const file = formData.get('image');
  if (!(file instanceof File) || file.size === 0) {
    return { ok: true, image: null };
  }

  const checked = await checkImageFile(file);
  if (!checked.ok) return { ok: false, error: checked.error };

  return storeImage(checked.bytes, checked.type);
};

/** Whether the form asks to remove the recipe's current photo. */
export const readRemovePhoto = (formData: FormData): boolean =>
  formData.get('removeImage') === '1';

/**
 * Deletes a photo from Cloudinary after the database no longer points at it.
 * It never throws: a photo that could not be deleted is only an unused file.
 */
export const discardPhoto = async (publicId: string | null): Promise<void> => {
  if (publicId === null) return;
  const config = getCloudinaryConfig();
  if (config) await deleteImage(config, publicId);
};

/**
 * Deletes a photo whose recipe save threw. A thrown save is not proof that
 * nothing was stored: the commit can succeed and the answer get lost. So the
 * database is asked first, and the photo is deleted only when no recipe of the
 * user points at it. When that question cannot be answered the photo is kept:
 * an unused file costs nothing, a recipe with a missing picture does.
 */
export const discardUnsavedPhoto = async (
  userId: string,
  publicId: string | null
): Promise<void> => {
  if (publicId === null) return;
  try {
    if (await userHasImage(userId, publicId)) return;
  } catch {
    return;
  }
  await discardPhoto(publicId);
};
