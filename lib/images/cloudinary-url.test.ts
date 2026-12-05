import { afterEach, describe, expect, it, vi } from 'vitest';
import cloudinaryLoader from './cloudinary-loader';
import { cloudinaryImageUrl } from './cloudinary-url';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('cloudinaryImageUrl', () => {
  it('builds the delivery address with automatic format and quality', () => {
    expect(cloudinaryImageUrl('demo', 'whatisfordinner/recipes/abc')).toBe(
      'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_1200/whatisfordinner/recipes/abc'
    );
  });

  it('takes the width', () => {
    expect(cloudinaryImageUrl('demo', 'a/b', 640)).toContain('w_640/a/b');
  });
});

describe('cloudinaryLoader', () => {
  it('turns a public id and a width into the delivery address', () => {
    vi.stubEnv('NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME', 'demo');

    expect(cloudinaryLoader({ src: 'a/b', width: 750 })).toBe(
      'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_750/a/b'
    );
  });

  it('gives the id back when the cloud name is not set', () => {
    vi.stubEnv('NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME', '');

    expect(cloudinaryLoader({ src: 'a/b', width: 750 })).toBe('a/b');
  });
});
