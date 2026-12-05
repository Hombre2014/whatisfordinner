import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithIntl } from '@/__tests__/render-with-intl';
import { RecipeImageField } from './RecipeImageField';

const small = new File(['small'], 'photo.jpg', { type: 'image/jpeg' });
const picked = new File(['huge'], 'IMG_0001.jpg', { type: 'image/jpeg' });

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:preview');
  URL.revokeObjectURL = vi.fn();
});

/** The field with its state, the way the form holds it. */
const Harness = ({
  shrink,
  currentPublicId = null,
  onBusyChange = vi.fn(),
  onFileChange = vi.fn(),
}: {
  shrink: (file: File) => Promise<File>;
  currentPublicId?: string | null;
  onBusyChange?: (busy: boolean) => void;
  onFileChange?: (file: File | null) => void;
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [removeCurrent, setRemoveCurrent] = useState(false);
  return (
    <form data-testid="form">
      <RecipeImageField
        file={file}
        onFileChange={next => {
          setFile(next);
          onFileChange(next);
        }}
        currentPublicId={currentPublicId}
        removeCurrent={removeCurrent}
        onRemoveCurrentChange={setRemoveCurrent}
        onBusyChange={onBusyChange}
        recipeName="Tomato soup"
        shrink={shrink}
      />
    </form>
  );
};

describe('RecipeImageField', () => {
  it('offers a labeled file input for pictures only', () => {
    renderWithIntl(<Harness shrink={vi.fn()} />);

    const input = screen.getByLabelText('Photo');
    expect(input).toHaveAttribute('type', 'file');
    expect(input).toHaveAttribute('accept', 'image/jpeg,image/png,image/webp');
    expect(input).toHaveAttribute('name', 'image');
    expect(input).toHaveAccessibleDescription(/JPEG, PNG or WebP/);
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('makes the picked photo smaller and previews the small copy', async () => {
    const user = userEvent.setup();
    const shrink = vi.fn(async () => small);
    const onFileChange = vi.fn();
    renderWithIntl(<Harness shrink={shrink} onFileChange={onFileChange} />);

    await user.upload(screen.getByLabelText('Photo'), picked);

    expect(shrink).toHaveBeenCalledWith(picked);
    await waitFor(() => expect(onFileChange).toHaveBeenCalledWith(small));
    expect(URL.createObjectURL).toHaveBeenCalledWith(small);
    expect(
      screen.getByRole('img', { name: 'The photo you chose' })
    ).toHaveAttribute('src', 'blob:preview');
  });

  it('tells the form to wait while the photo is being prepared', async () => {
    const user = userEvent.setup();
    let finish: (file: File) => void = () => undefined;
    const shrink = () =>
      new Promise<File>(resolve => {
        finish = resolve;
      });
    const onBusyChange = vi.fn();
    renderWithIntl(<Harness shrink={shrink} onBusyChange={onBusyChange} />);

    await user.upload(screen.getByLabelText('Photo'), picked);

    expect(onBusyChange).toHaveBeenLastCalledWith(true);
    expect(screen.getByRole('status')).toHaveTextContent('Preparing the photo');

    finish(small);
    await waitFor(() => expect(onBusyChange).toHaveBeenLastCalledWith(false));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('explains a picture the browser cannot read, and keeps nothing', async () => {
    const user = userEvent.setup();
    const onFileChange = vi.fn();
    renderWithIntl(
      <Harness
        shrink={async () => {
          throw new Error('unknown format');
        }}
        onFileChange={onFileChange}
      />
    );

    await user.upload(screen.getByLabelText('Photo'), picked);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This picture could not be read'
    );
    expect(onFileChange).toHaveBeenLastCalledWith(null);
    expect(screen.getByLabelText('Photo')).toHaveAttribute(
      'aria-invalid',
      'true'
    );
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('clears the chosen photo', async () => {
    const user = userEvent.setup();
    renderWithIntl(<Harness shrink={async () => small} />);
    await user.upload(screen.getByLabelText('Photo'), picked);

    await user.click(
      await screen.findByRole('button', { name: 'Clear the chosen photo' })
    );

    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview');
  });

  describe('a recipe that has a photo', () => {
    it('shows it with the recipe name as the alt text', () => {
      renderWithIntl(<Harness shrink={vi.fn()} currentPublicId="folder/abc" />);

      expect(screen.getByRole('img', { name: 'Tomato soup' })).toHaveAttribute(
        'src',
        'folder/abc'
      );
      expect(
        screen.getByRole('checkbox', { name: 'Remove the current photo' })
      ).not.toBeChecked();
    });

    it('asks to remove it, and hides it, with a hidden field', async () => {
      const user = userEvent.setup();
      renderWithIntl(<Harness shrink={vi.fn()} currentPublicId="folder/abc" />);

      await user.click(
        screen.getByRole('checkbox', { name: 'Remove the current photo' })
      );

      expect(screen.queryByRole('img')).not.toBeInTheDocument();
      expect(
        screen.getByTestId('form').querySelector('input[name="removeImage"]')
      ).toHaveValue('1');
    });

    it('shows the new photo instead of the current one', async () => {
      const user = userEvent.setup();
      renderWithIntl(
        <Harness shrink={async () => small} currentPublicId="folder/abc" />
      );

      await user.upload(screen.getByLabelText('Photo'), picked);

      expect(
        await screen.findByRole('img', { name: 'The photo you chose' })
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('img', { name: 'Tomato soup' })
      ).not.toBeInTheDocument();
      // Replacing is not removing.
      expect(
        screen.queryByRole('checkbox', { name: 'Remove the current photo' })
      ).not.toBeInTheDocument();
    });
  });

  it('shows the Bulgarian texts', () => {
    renderWithIntl(
      <Harness shrink={vi.fn()} currentPublicId="folder/abc" />,
      'bg'
    );

    expect(screen.getByLabelText('Снимка')).toBeInTheDocument();
    expect(
      screen.getByRole('checkbox', { name: 'Махни текущата снимка' })
    ).toBeInTheDocument();
  });
});
