'use client';

import { cloudinaryImageUrl, publicCloudName } from './cloudinary-url';

/**
 * The loader `next/image` uses for every image (`images.loaderFile` in
 * `next.config.ts`). The `src` is a Cloudinary public id, and Cloudinary does
 * the resizing, so Vercel's own image optimizer is not used. The cloud name is
 * not a secret; it is in every image address. Without it there is no address
 * to give: returning the public id would be an application-relative path and a
 * broken image, so this throws instead. `RecipeImage` never reaches that case,
 * because it shows nothing while `canShowPhotos()` is false.
 */
export default function cloudinaryLoader({
  src,
  width,
}: {
  src: string;
  width: number;
}): string {
  const cloudName = publicCloudName();
  if (!cloudName)
    throw new Error('NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME is not set');
  return cloudinaryImageUrl(cloudName, src, width);
}
