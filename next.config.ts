import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    // Every photo is a Cloudinary public id; Cloudinary resizes it, so Vercel's
    // own image optimizer (and its quota) is not used.
    loader: 'custom',
    loaderFile: './lib/images/cloudinary-loader.ts',
  },
  experimental: {
    serverActions: {
      // The browser shrinks a photo to a few hundred kilobytes first; the
      // server accepts up to 2 MB of photo plus the rest of the form.
      bodySizeLimit: '3mb',
    },
  },
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

// Points next-intl at i18n/request.ts.
const withNextIntl = createNextIntlPlugin();

export default withNextIntl(nextConfig);
