import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RecipeImage } from './RecipeImage';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('RecipeImage', () => {
  it('shows nothing, not a broken image, while the cloud name is not set', () => {
    vi.stubEnv('NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME', '');

    render(<RecipeImage publicId="folder/abc" alt="Soup" sizes="100vw" />);

    // A public id used as `src` would be an application-relative address.
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('shows the whole photo, never cropped to fill its box', () => {
    render(<RecipeImage publicId="folder/abc" alt="Soup" sizes="100vw" />);

    const photo = screen.getByRole('img', { name: 'Soup' });
    // A portrait photo must not lose its top and bottom.
    expect(photo).toHaveClass('object-contain');
    expect(photo).not.toHaveClass('object-cover');
  });

  it('lets the caller add classes', () => {
    render(
      <RecipeImage
        publicId="folder/abc"
        alt="Soup"
        sizes="100vw"
        className="rounded-lg"
      />
    );

    expect(screen.getByRole('img', { name: 'Soup' })).toHaveClass(
      'object-contain',
      'rounded-lg'
    );
  });
});
