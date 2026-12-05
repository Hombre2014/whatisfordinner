import { screen, waitFor, within } from '@testing-library/react';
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

    const input = screen.getByLabelText('Choose photo');
    expect(input).toHaveAttribute('type', 'file');
    expect(input).toHaveAttribute('accept', 'image/jpeg,image/png,image/webp');
    expect(input).toHaveAttribute('name', 'image');
    expect(input).toHaveAccessibleDescription(/JPEG, PNG or WebP/);
    expect(screen.getByRole('group', { name: 'Photo' })).toContainElement(
      input
    );
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('shows a button, not a bare file input that looks like a text field', () => {
    renderWithIntl(<Harness shrink={vi.fn()} />);

    // The native input is visually hidden; its label is the visible button.
    expect(screen.getByLabelText('Choose photo')).toHaveClass('sr-only');
    const button = screen.getByText('Choose photo').closest('label');
    expect(button).toHaveAttribute('for', 'photo');
    expect(button).toHaveClass('bg-primary');
  });

  it('offers to choose another photo once there is one', async () => {
    const user = userEvent.setup();
    renderWithIntl(<Harness shrink={async () => small} />);

    await user.upload(screen.getByLabelText('Choose photo'), picked);

    expect(
      await screen.findByLabelText('Choose another photo')
    ).toHaveAttribute('type', 'file');
  });

  it('makes the clear button red, like the other delete buttons', async () => {
    const user = userEvent.setup();
    renderWithIntl(<Harness shrink={async () => small} />);
    await user.upload(screen.getByLabelText('Choose photo'), picked);

    expect(
      await screen.findByRole('button', { name: 'Clear the chosen photo' })
    ).toHaveClass('text-destructive');
    expect(
      screen.queryByRole('button', { name: 'Delete photo' })
    ).not.toBeInTheDocument();
  });

  it('makes the picked photo smaller and previews the small copy', async () => {
    const user = userEvent.setup();
    const shrink = vi.fn(async () => small);
    const onFileChange = vi.fn();
    renderWithIntl(<Harness shrink={shrink} onFileChange={onFileChange} />);

    await user.upload(screen.getByLabelText('Choose photo'), picked);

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

    await user.upload(screen.getByLabelText('Choose photo'), picked);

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

    await user.upload(screen.getByLabelText('Choose photo'), picked);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This picture could not be read'
    );
    expect(onFileChange).toHaveBeenLastCalledWith(null);
    expect(screen.getByLabelText('Choose photo')).toHaveAttribute(
      'aria-invalid',
      'true'
    );
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('clears the chosen photo', async () => {
    const user = userEvent.setup();
    renderWithIntl(<Harness shrink={async () => small} />);
    await user.upload(screen.getByLabelText('Choose photo'), picked);

    await user.click(
      await screen.findByRole('button', { name: 'Clear the chosen photo' })
    );

    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview');
  });

  it('resets the native input, so the same file can be chosen again', async () => {
    const user = userEvent.setup();
    const onFileChange = vi.fn();
    renderWithIntl(
      <Harness shrink={async () => small} onFileChange={onFileChange} />
    );
    const input = screen.getByLabelText<HTMLInputElement>('Choose photo');
    await user.upload(input, picked);
    await user.click(
      await screen.findByRole('button', { name: 'Clear the chosen photo' })
    );

    expect(input.files).toHaveLength(0);
    expect(input.value).toBe('');

    // The same file again: it must arrive as a new choice.
    await user.upload(input, picked);
    expect(
      await screen.findByRole('img', { name: 'The photo you chose' })
    ).toBeInTheDocument();
    expect(onFileChange).toHaveBeenLastCalledWith(small);
  });

  describe('photos chosen one after the other', () => {
    const first = new File(['a'], 'a.jpg', { type: 'image/jpeg' });
    const second = new File(['b'], 'b.jpg', { type: 'image/jpeg' });
    const smallFirst = new File(['sa'], 'small-a.jpg', { type: 'image/jpeg' });
    const smallSecond = new File(['sb'], 'small-b.jpg', { type: 'image/jpeg' });

    /** A shrink whose answers the test releases by hand, per file name. */
    const manualShrink = () => {
      const release: Record<string, (file: File) => void> = {};
      const shrink = (file: File) =>
        new Promise<File>(resolve => {
          release[file.name] = resolve;
        });
      return { shrink, release };
    };

    it('keeps the newest choice when an older photo finishes later', async () => {
      const user = userEvent.setup();
      const { shrink, release } = manualShrink();
      const onFileChange = vi.fn();
      const onBusyChange = vi.fn();
      renderWithIntl(
        <Harness
          shrink={shrink}
          onFileChange={onFileChange}
          onBusyChange={onBusyChange}
        />
      );
      const input = screen.getByLabelText('Choose photo');
      await user.upload(input, first);
      await user.upload(input, second);

      release[second.name](smallSecond);
      await waitFor(() =>
        expect(onFileChange).toHaveBeenCalledWith(smallSecond)
      );
      onBusyChange.mockClear();

      // The old photo is late: it must neither replace the new one nor touch
      // the busy state.
      release[first.name](smallFirst);
      await new Promise(resolve => setTimeout(resolve, 0));

      expect(onFileChange).toHaveBeenCalledTimes(1);
      expect(onBusyChange).not.toHaveBeenCalled();
      expect(
        vi.mocked(URL.createObjectURL).mock.calls.map(call => call[0])
      ).not.toContain(smallFirst);
    });

    it('stays busy until the newest photo is ready', async () => {
      const user = userEvent.setup();
      const { shrink, release } = manualShrink();
      const onBusyChange = vi.fn();
      renderWithIntl(<Harness shrink={shrink} onBusyChange={onBusyChange} />);
      const input = screen.getByLabelText('Choose photo');
      await user.upload(input, first);
      await user.upload(input, second);

      // The older photo finishing first must not end the waiting.
      release[first.name](smallFirst);
      await new Promise(resolve => setTimeout(resolve, 0));
      expect(onBusyChange).toHaveBeenLastCalledWith(true);
      expect(screen.getByRole('status')).toBeInTheDocument();

      release[second.name](smallSecond);
      await waitFor(() => expect(onBusyChange).toHaveBeenLastCalledWith(false));
      expect(
        await screen.findByRole('img', { name: 'The photo you chose' })
      ).toBeInTheDocument();
      expect(
        vi.mocked(URL.createObjectURL).mock.calls.map(call => call[0])
      ).toEqual([smallSecond]);
    });

    it('drops the photo in flight when the selection is cleared', async () => {
      const user = userEvent.setup();
      const { shrink, release } = manualShrink();
      const onFileChange = vi.fn();
      const onBusyChange = vi.fn();
      renderWithIntl(
        <Harness
          shrink={shrink}
          onFileChange={onFileChange}
          onBusyChange={onBusyChange}
        />
      );
      const input = screen.getByLabelText<HTMLInputElement>('Choose photo');
      await user.upload(input, first);
      // A photo is chosen and then the selection is emptied (the picker was
      // opened again and canceled).
      await user.upload(input, []);
      onFileChange.mockClear();

      release[first.name](smallFirst);
      await new Promise(resolve => setTimeout(resolve, 0));

      expect(onFileChange).not.toHaveBeenCalled();
      expect(onBusyChange).toHaveBeenLastCalledWith(false);
      expect(screen.queryByRole('img')).not.toBeInTheDocument();
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
    });
  });

  describe('a recipe that has a photo', () => {
    it('shows it with the recipe name as the alt text', () => {
      renderWithIntl(<Harness shrink={vi.fn()} currentPublicId="folder/abc" />);

      expect(screen.getByRole('img', { name: 'Tomato soup' })).toHaveAttribute(
        'src',
        'folder/abc'
      );
      expect(
        screen.getByRole('button', { name: 'Delete photo' })
      ).toBeInTheDocument();
    });

    it('shows no broken picture while the public cloud name is not set, but can still delete the photo', () => {
      vi.stubEnv('NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME', '');
      try {
        renderWithIntl(
          <Harness shrink={vi.fn()} currentPublicId="folder/abc" />
        );

        expect(screen.queryByRole('img')).not.toBeInTheDocument();
        expect(
          screen.getByRole('button', { name: 'Delete photo' })
        ).toBeInTheDocument();
      } finally {
        vi.unstubAllEnvs();
      }
    });

    const removeField = () =>
      screen.getByTestId('form').querySelector('input[name="removeImage"]');

    it('asks before it deletes, and marks nothing until confirmed', async () => {
      const user = userEvent.setup();
      renderWithIntl(<Harness shrink={vi.fn()} currentPublicId="folder/abc" />);

      await user.click(screen.getByRole('button', { name: 'Delete photo' }));

      const dialog = await screen.findByRole('alertdialog', {
        name: 'Delete the photo?',
      });
      expect(dialog).toHaveTextContent('when you save');
      expect(removeField()).toBeNull();

      await user.click(
        within(dialog).getByRole('button', { name: 'Keep photo' })
      );

      await waitFor(() =>
        expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
      );
      expect(removeField()).toBeNull();
      expect(
        screen.getByRole('img', { name: 'Tomato soup' })
      ).toBeInTheDocument();
    });

    it('marks the photo for removal once confirmed, with a note', async () => {
      const user = userEvent.setup();
      renderWithIntl(<Harness shrink={vi.fn()} currentPublicId="folder/abc" />);

      await user.click(screen.getByRole('button', { name: 'Delete photo' }));
      const dialog = await screen.findByRole('alertdialog');
      await user.click(
        within(dialog).getByRole('button', { name: 'Delete photo' })
      );

      expect(removeField()).toHaveValue('1');
      expect(screen.queryByRole('img')).not.toBeInTheDocument();
      expect(screen.getByRole('status')).toHaveTextContent(
        'The photo will be removed when you save.'
      );
      expect(
        screen.queryByRole('button', { name: 'Delete photo' })
      ).not.toBeInTheDocument();
    });

    it('can undo the removal before saving', async () => {
      const user = userEvent.setup();
      renderWithIntl(<Harness shrink={vi.fn()} currentPublicId="folder/abc" />);
      await user.click(screen.getByRole('button', { name: 'Delete photo' }));
      await user.click(
        within(await screen.findByRole('alertdialog')).getByRole('button', {
          name: 'Delete photo',
        })
      );

      // Green like Save, not an outlined button that looks like a text field.
      expect(screen.getByRole('button', { name: 'Undo' })).toHaveClass(
        'bg-primary'
      );
      await user.click(screen.getByRole('button', { name: 'Undo' }));

      expect(removeField()).toBeNull();
      expect(
        screen.getByRole('img', { name: 'Tomato soup' })
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: 'Delete photo' })
      ).toBeInTheDocument();
    });

    it('shows the new photo instead of the current one', async () => {
      const user = userEvent.setup();
      renderWithIntl(
        <Harness shrink={async () => small} currentPublicId="folder/abc" />
      );

      await user.upload(screen.getByLabelText('Choose another photo'), picked);

      expect(
        await screen.findByRole('img', { name: 'The photo you chose' })
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('img', { name: 'Tomato soup' })
      ).not.toBeInTheDocument();
      // Replacing is not removing.
      expect(
        screen.queryByRole('button', { name: 'Delete photo' })
      ).not.toBeInTheDocument();
    });
  });

  it('shows the Bulgarian texts', () => {
    renderWithIntl(
      <Harness shrink={vi.fn()} currentPublicId="folder/abc" />,
      'bg'
    );

    expect(screen.getByLabelText('Избери друга снимка')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Изтрий снимката' })
    ).toBeInTheDocument();
  });
});
