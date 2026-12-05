'use client';

import { cloudinaryImageUrl } from './cloudinary-url';

/**
 * The loader `next/image` uses for every image (`images.loaderFile` in
 * `next.config.ts`). The `src` is a Cloudinary public id, and Cloudinary does
 * the resizing, so Vercel's own image optimizer is not used. The cloud name is
 * not a secret; it is in every image address.
 */
export default function cloudinaryLoader({
  src,
  width,
}: {
  src: string;
  width: number;
}): string {
  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  return cloudName ? cloudinaryImageUrl(cloudName, src, width) : src;
}
