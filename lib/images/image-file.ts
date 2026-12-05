/** The largest photo the server accepts (the browser shrinks it far below). */
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

/** The file types a recipe photo can have. */
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export type ImageType = (typeof IMAGE_TYPES)[number];

/** The `accept` value of the file input. */
export const IMAGE_ACCEPT = IMAGE_TYPES.join(',');

const startsWith = (bytes: Uint8Array, signature: number[], offset = 0) =>
  signature.every((byte, index) => bytes[offset + index] === byte);

/**
 * The real type of an image, read from its first bytes. The type the browser
 * reports (`file.type`) and the file name come from the user and prove
 * nothing, so they are never used to decide.
 */
export const detectImageType = (bytes: Uint8Array): ImageType | null => {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return 'image/png';
  }
  // WebP is a RIFF container: "RIFF", four size bytes, then "WEBP".
  if (
    startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) &&
    startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)
  ) {
    return 'image/webp';
  }
  return null;
};

/** Why a photo was refused; the form turns this into a translated message. */
export type ImageError = 'imageInvalid' | 'imageTooLarge';

export type CheckedImage =
  | { ok: true; bytes: Uint8Array<ArrayBuffer>; type: ImageType }
  | { ok: false; error: ImageError };

/**
 * Checks an uploaded photo: not too big, and really a JPEG, PNG or WebP (no
 * SVG, which can carry scripts). The size is checked before the file is read
 * into memory.
 */
export const checkImageFile = async (file: File): Promise<CheckedImage> => {
  if (file.size > MAX_IMAGE_BYTES) return { ok: false, error: 'imageTooLarge' };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = detectImageType(bytes);
  return type === null
    ? { ok: false, error: 'imageInvalid' }
    : { ok: true, bytes, type };
};
