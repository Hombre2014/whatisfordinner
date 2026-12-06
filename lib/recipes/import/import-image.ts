import { detectImageType } from '@/lib/images/image-file';
import { safeFetch } from '@/lib/net/safe-fetch';
import { storeImage } from '../recipe-photo';
import type { StoredImage } from '../recipe-store';

/** The largest picture taken from a page. */
export const MAX_IMPORT_IMAGE_BYTES = 5 * 1024 * 1024;

/**
 * Cloudinary shrinks a picture to fit in this many pixels before it stores it
 * (it never enlarges one), so a huge original is not kept.
 */
export const IMPORT_IMAGE_TRANSFORMATION = 'c_limit,w_1600,h_1600';

/**
 * Copies the picture of an imported recipe into our own Cloudinary folder.
 * The address comes from the page, so it is fetched like the page itself (no
 * private addresses, limited size and time), and what arrives must really be a
 * JPEG, PNG or WebP by its first bytes, not by what the server says. Returns
 * `null` when anything fails: a recipe is still worth importing without its
 * picture, and the user can add one later.
 */
export const copyRecipeImage = async (
  imageUrl: string
): Promise<StoredImage | null> => {
  const fetched = await safeFetch(imageUrl, {
    maxBytes: MAX_IMPORT_IMAGE_BYTES,
    contentTypes: ['image/'],
    accept: 'image/jpeg,image/png,image/webp;q=0.9,*/*;q=0.1',
  });
  if (!fetched.ok) return null;

  const type = detectImageType(fetched.body);
  if (type === null) return null;

  // Copied, so the bytes sit in a plain `ArrayBuffer` for the upload.
  const stored = await storeImage(
    new Uint8Array(fetched.body),
    type,
    IMPORT_IMAGE_TRANSFORMATION
  );
  return stored.ok ? stored.image : null;
};
