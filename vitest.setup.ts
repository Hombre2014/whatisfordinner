import '@testing-library/jest-dom/vitest';
import { createElement } from 'react';
import { vi } from 'vitest';

// Photos are only shown when the public cloud name is set (`canShowPhotos`).
process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME = 'demo';

// `next/image` needs the Next.js runtime (and our Cloudinary loader). Tests
// only care which picture is shown and its alt text, so it becomes a plain
// <img> whose `src` is what was passed in (a Cloudinary public id).
vi.mock('next/image', () => ({
  default: ({
    src,
    alt,
    sizes,
    className,
    priority,
  }: {
    src: string;
    alt: string;
    sizes?: string;
    className?: string;
    priority?: boolean;
  }) =>
    createElement('img', {
      src,
      alt,
      sizes,
      className,
      'data-priority': priority ? 'true' : undefined,
    }),
}));
