// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getCloudinaryConfig: vi.fn(),
  uploadImage: vi.fn(),
  deleteImage: vi.fn(),
  userHasImage: vi.fn(),
}));

vi.mock('@/lib/images/cloudinary', () => ({
  getCloudinaryConfig: mocks.getCloudinaryConfig,
  uploadImage: mocks.uploadImage,
  deleteImage: mocks.deleteImage,
}));

vi.mock('./recipe-store', () => ({ userHasImage: mocks.userHasImage }));

const {
  discardPhoto,
  discardUnsavedPhoto,
  prepareRecipePhoto,
  readRemovePhoto,
  storeImage,
} = await import('./recipe-photo');

const config = { cloudName: 'demo', apiKey: 'k', apiSecret: 's' };
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10]);

const formWith = (image?: File | string) => {
  const data = new FormData();
  if (image !== undefined) data.set('image', image);
  return data;
};

beforeEach(() => {
  vi.resetAllMocks();
  mocks.getCloudinaryConfig.mockReturnValue(config);
  mocks.uploadImage.mockResolvedValue({ publicId: 'folder/abc' });
  mocks.deleteImage.mockResolvedValue(true);
  mocks.userHasImage.mockResolvedValue(false);
});

describe('prepareRecipePhoto', () => {
  it.each([
    ['no file field', formWith()],
    ['an empty file input', formWith(new File([], ''))],
    ['text where a file should be', formWith('not a file')],
  ])('is fine with %s and uploads nothing', async (_name, data) => {
    expect(await prepareRecipePhoto(data)).toEqual({ ok: true, image: null });
    expect(mocks.uploadImage).not.toHaveBeenCalled();
  });

  it('uploads a real picture and returns its id and address', async () => {
    const result = await prepareRecipePhoto(
      formWith(new File([JPEG], 'photo.jpg'))
    );

    expect(result).toEqual({
      ok: true,
      image: {
        publicId: 'folder/abc',
        url: 'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_1200/folder/abc',
      },
    });
    expect(mocks.uploadImage).toHaveBeenCalledWith(
      config,
      expect.any(Uint8Array),
      'image/jpeg'
    );
  });

  it('refuses a file that is not a picture, whatever it is called', async () => {
    const liar = new File(['<script>'], 'photo.jpg', { type: 'image/jpeg' });

    expect(await prepareRecipePhoto(formWith(liar))).toEqual({
      ok: false,
      error: 'imageInvalid',
    });
    expect(mocks.uploadImage).not.toHaveBeenCalled();
  });

  it('refuses a file that is too large', async () => {
    const big = new File([new Uint8Array(3 * 1024 * 1024)], 'big.jpg');

    expect(await prepareRecipePhoto(formWith(big))).toEqual({
      ok: false,
      error: 'imageTooLarge',
    });
    expect(mocks.uploadImage).not.toHaveBeenCalled();
  });

  it('says photos are unavailable when Cloudinary is not set up', async () => {
    mocks.getCloudinaryConfig.mockReturnValue(null);

    expect(
      await prepareRecipePhoto(formWith(new File([JPEG], 'photo.jpg')))
    ).toEqual({ ok: false, error: 'imageUnavailable' });
    expect(mocks.uploadImage).not.toHaveBeenCalled();
  });

  it('reports a failed upload without logging anything', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    mocks.uploadImage.mockRejectedValue(new Error('api_secret leaked here'));

    expect(
      await prepareRecipePhoto(formWith(new File([JPEG], 'photo.jpg')))
    ).toEqual({ ok: false, error: 'imageUploadFailed' });
    expect(log).not.toHaveBeenCalled();
    log.mockRestore();
  });
});

describe('storeImage', () => {
  it('uploads the bytes without a transformation unless one is given', async () => {
    await storeImage(JPEG, 'image/jpeg');

    expect(mocks.uploadImage).toHaveBeenCalledWith(config, JPEG, 'image/jpeg');
  });

  it('passes the incoming transformation to the upload', async () => {
    const result = await storeImage(JPEG, 'image/jpeg', 'c_limit,w_1600');

    expect(mocks.uploadImage).toHaveBeenCalledWith(
      config,
      JPEG,
      'image/jpeg',
      'c_limit,w_1600'
    );
    expect(result).toMatchObject({
      ok: true,
      image: { publicId: 'folder/abc' },
    });
  });

  it('says imageUnavailable without an account', async () => {
    mocks.getCloudinaryConfig.mockReturnValue(null);

    expect(await storeImage(JPEG, 'image/jpeg')).toEqual({
      ok: false,
      error: 'imageUnavailable',
    });
  });

  it('says imageUploadFailed when the upload throws', async () => {
    mocks.uploadImage.mockRejectedValue(new Error('boom'));

    expect(await storeImage(JPEG, 'image/jpeg')).toEqual({
      ok: false,
      error: 'imageUploadFailed',
    });
  });
});

describe('readRemovePhoto', () => {
  it('is on only for removeImage=1', () => {
    const data = (value?: string) => {
      const form = new FormData();
      if (value !== undefined) form.set('removeImage', value);
      return form;
    };

    expect(readRemovePhoto(data('1'))).toBe(true);
    expect(readRemovePhoto(data('true'))).toBe(false);
    expect(readRemovePhoto(data('0'))).toBe(false);
    expect(readRemovePhoto(data())).toBe(false);
  });
});

describe('discardPhoto', () => {
  it('deletes the photo from the account', async () => {
    await discardPhoto('folder/abc');

    expect(mocks.deleteImage).toHaveBeenCalledWith(config, 'folder/abc');
  });

  it('does nothing without a photo or without Cloudinary', async () => {
    await discardPhoto(null);
    mocks.getCloudinaryConfig.mockReturnValue(null);
    await discardPhoto('folder/abc');

    expect(mocks.deleteImage).not.toHaveBeenCalled();
  });
});

describe('discardUnsavedPhoto', () => {
  it('deletes the photo when no recipe of the user points at it', async () => {
    await discardUnsavedPhoto('user-1', 'folder/abc');

    expect(mocks.userHasImage).toHaveBeenCalledWith('user-1', 'folder/abc');
    expect(mocks.deleteImage).toHaveBeenCalledWith(config, 'folder/abc');
  });

  it('keeps the photo when the save was committed after all', async () => {
    mocks.userHasImage.mockResolvedValue(true);

    await discardUnsavedPhoto('user-1', 'folder/abc');

    expect(mocks.deleteImage).not.toHaveBeenCalled();
  });

  it('keeps the photo when the database cannot say', async () => {
    mocks.userHasImage.mockRejectedValue(new Error('connection lost'));

    await expect(
      discardUnsavedPhoto('user-1', 'folder/abc')
    ).resolves.toBeUndefined();

    expect(mocks.deleteImage).not.toHaveBeenCalled();
  });

  it('does nothing without a photo', async () => {
    await discardUnsavedPhoto('user-1', null);

    expect(mocks.userHasImage).not.toHaveBeenCalled();
    expect(mocks.deleteImage).not.toHaveBeenCalled();
  });
});
