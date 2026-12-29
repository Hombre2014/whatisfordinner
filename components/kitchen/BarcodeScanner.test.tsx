import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithIntl } from '@/__tests__/render-with-intl';
import { BarcodeScanner } from './BarcodeScanner';

const reader = vi.hoisted(() => ({ read: vi.fn(), load: vi.fn() }));
vi.mock('@/lib/barcode/detector', () => ({
  loadBarcodeReader: reader.load,
}));

const stop = vi.fn();
const getUserMedia = vi.fn();
const found = { status: 'notFound', barcode: '96385074' } as const;

const renderScanner = (lookup = vi.fn().mockResolvedValue(found)) => {
  const props = { lookup, onResult: vi.fn(), onCancel: vi.fn() };
  return { ...renderWithIntl(<BarcodeScanner {...props} />), ...props };
};

beforeEach(() => {
  vi.resetAllMocks();
  reader.load.mockResolvedValue(reader.read);
  getUserMedia.mockResolvedValue({ getTracks: () => [{ stop }] });
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: { getUserMedia },
  });
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
});
afterEach(() => vi.restoreAllMocks());

const field = () => screen.getByLabelText(/type the number/);
const press = (name: string) =>
  userEvent.click(screen.getByRole('button', { name }));

describe('BarcodeScanner', () => {
  it('looks up a typed number', async () => {
    const { lookup, onResult } = renderScanner();

    await userEvent.type(field(), '96385074');
    await press('Look up');

    await waitFor(() => expect(onResult).toHaveBeenCalledWith(found));
    expect(lookup).toHaveBeenCalledWith('96385074', 'en');
  });

  it('refuses a wrong number without asking the server', async () => {
    const { lookup } = renderScanner();

    await userEvent.type(field(), '123');
    await press('Look up');

    expect(screen.getByRole('alert')).toHaveTextContent('not a barcode');
    expect(field()).toHaveAttribute('aria-invalid', 'true');
    expect(lookup).not.toHaveBeenCalled();
  });

  it('says so when the lookup fails', async () => {
    renderScanner(vi.fn().mockRejectedValue(new Error('offline')));

    await userEvent.type(field(), '96385074');
    await press('Look up');

    expect(await screen.findByRole('alert')).toHaveTextContent('Try again');
  });

  it('looks up what the camera reads and turns the camera off', async () => {
    reader.read
      .mockRejectedValueOnce(new Error('bad frame'))
      .mockResolvedValue('96385074');
    const { onResult } = renderScanner();

    await press('Use the camera');

    await waitFor(() => expect(onResult).toHaveBeenCalledWith(found));
    await waitFor(() => expect(stop).toHaveBeenCalled());
    expect(screen.queryByLabelText('Camera view')).not.toBeInTheDocument();
  });

  it('accepts no camera reading while a typed number is looked up', async () => {
    let finishFrame: (code: string) => void = () => {};
    reader.read.mockReturnValue(
      new Promise<string>(resolve => (finishFrame = resolve))
    );
    const lookup = vi.fn().mockReturnValue(new Promise(() => {}));
    renderScanner(lookup);

    await press('Use the camera');
    await waitFor(() => expect(reader.read).toHaveBeenCalled());
    await userEvent.type(field(), '96385074');
    await press('Look up');
    await act(async () => finishFrame('4006381333931'));

    expect(lookup).toHaveBeenCalledExactlyOnceWith('96385074', 'en');
    expect(stop).toHaveBeenCalled();
    expect(screen.queryByLabelText('Camera view')).not.toBeInTheDocument();
  });

  it('turns the camera off when stopped', async () => {
    reader.read.mockResolvedValue(null);
    renderScanner();

    await press('Use the camera');
    await waitFor(() => expect(reader.read).toHaveBeenCalled());
    await press('Stop the camera');

    expect(stop).toHaveBeenCalled();
  });

  it('says so when the camera cannot be opened', async () => {
    getUserMedia.mockRejectedValue(new Error('denied'));
    renderScanner();

    await press('Use the camera');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'camera could not be opened'
    );
  });

  it('drops an answer that arrives after the scanner is closed', async () => {
    let answer: (result: typeof found) => void = () => {};
    const lookup = vi
      .fn()
      .mockReturnValue(
        new Promise<typeof found>(resolve => (answer = resolve))
      );
    const { onResult, unmount } = renderScanner(lookup);

    await userEvent.type(field(), '96385074');
    await press('Look up');
    unmount();
    await act(async () => answer(found));

    expect(onResult).not.toHaveBeenCalled();
  });

  it('says so when the barcode reader cannot be loaded', async () => {
    reader.load.mockRejectedValue(new Error('no wasm'));
    renderScanner();

    await press('Use the camera');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'reader could not be loaded'
    );
    await waitFor(() => expect(stop).toHaveBeenCalled());
  });

  it('can be canceled', async () => {
    const { onCancel } = renderScanner();

    await press('Cancel');

    expect(onCancel).toHaveBeenCalled();
  });
});
