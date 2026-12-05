import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { RecipeImage } from './RecipeImage';

describe('RecipeImage', () => {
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
