import Image from 'next/image';
import { canShowPhotos } from '@/lib/images/cloudinary-url';
import { cn } from '@/lib/utils';

type RecipeImageProps = {
  /** The Cloudinary public id (the loader turns it into an address). */
  publicId: string;
  alt: string;
  /** How wide the photo is shown, so the browser picks the right size. */
  sizes: string;
  /** Load at once: the main photo at the top of a page. */
  priority?: boolean;
  className?: string;
};

/**
 * A recipe photo that fits inside its parent, whole: a portrait photo gets empty bars at the sides instead of losing its top and bottom. The parent must be `relative` and have
 * a size (for example an `aspect-*` box); Cloudinary resizes it for each
 * screen (see `lib/images/cloudinary-loader.ts`). Shows nothing while the
 * public cloud name is not set, since a photo then has no address; callers show
 * their placeholder for the same condition (`canShowPhotos`).
 */
export const RecipeImage = ({
  publicId,
  alt,
  sizes,
  priority = false,
  className,
}: RecipeImageProps) =>
  canShowPhotos() ? (
    <Image
      src={publicId}
      alt={alt}
      fill
      sizes={sizes}
      priority={priority}
      className={cn('object-contain', className)}
    />
  ) : null;
