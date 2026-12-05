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
