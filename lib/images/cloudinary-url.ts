/**
 * The Cloudinary cloud name the browser may use (it is in every image
 * address, so it is not a secret), or `null` when it is not set. Without it a
 * photo has no address at all, so nothing may try to show one.
 */
export const publicCloudName = (): string | null =>
  process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME?.trim() || null;

/** Whether photos can be shown: the public cloud name is set. */
export const canShowPhotos = (): boolean => publicCloudName() !== null;

/**
 * The address of a recipe photo, made from the public id. Cloudinary shrinks
 * it on delivery (`f_auto` picks the format, `q_auto` the quality, `w_` the
 * width), so one stored file serves every screen.
 */
export const cloudinaryImageUrl = (
  cloudName: string,
  publicId: string,
  width = 1200
): string =>
  `https://res.cloudinary.com/${cloudName}/image/upload/f_auto,q_auto,w_${width}/${publicId}`;
