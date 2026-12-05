/** The longest side of a shrunken photo, in pixels. */
export const MAX_IMAGE_EDGE = 1600;
/** JPEG quality of a shrunken photo. */
const JPEG_QUALITY = 0.85;

/**
 * Makes a photo small enough to send: scaled down to `MAX_IMAGE_EDGE` on its
 * longest side (never up), turned upright the way the camera held it, and
 * saved as a JPEG. Drawing it again also drops the camera's metadata, such as
 * where the photo was taken. Browser only. Throws when the browser cannot read
 * the file (for example a format it does not know).
 */
export const shrinkImage = async (file: File): Promise<File> => {
  const bitmap = await createImageBitmap(file, {
    imageOrientation: 'from-image',
  });
  try {
    const scale = Math.min(
      1,
      MAX_IMAGE_EDGE / Math.max(bitmap.width, bitmap.height)
    );
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));

    const context = canvas.getContext('2d');
    if (!context) throw new Error('No canvas');
    // JPEG has no transparency; a transparent PNG would turn black.
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob | null>(resolve =>
      canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY)
    );
    if (!blob) throw new Error('Could not save the image');
    return new File([blob], 'photo.jpg', { type: 'image/jpeg' });
  } finally {
    bitmap.close();
  }
};
