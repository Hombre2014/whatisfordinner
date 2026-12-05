import { afterEach, describe, expect, it, vi } from 'vitest';
import cloudinaryLoader from './cloudinary-loader';
import {
  canShowPhotos,
  cloudinaryImageUrl,
  publicCloudName,
} from './cloudinary-url';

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

  it('never hands back the public id as an address when the cloud name is not set', () => {
    vi.stubEnv('NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME', '');

    // The id would be an application-relative path, a broken image.
    expect(() => cloudinaryLoader({ src: 'a/b', width: 750 })).toThrow(
      'NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME is not set'
    );
  });
});

describe('publicCloudName and canShowPhotos', () => {
  it('read the public cloud name, trimmed', () => {
    vi.stubEnv('NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME', ' demo ');

    expect(publicCloudName()).toBe('demo');
    expect(canShowPhotos()).toBe(true);
  });

  it.each(['', '   '])('say there are no photos for %j', value => {
    vi.stubEnv('NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME', value);

    expect(publicCloudName()).toBeNull();
    expect(canShowPhotos()).toBe(false);
  });
});
