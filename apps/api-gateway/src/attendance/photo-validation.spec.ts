import {
  detectImageType,
  MAX_PHOTO_BYTES,
  PHOTO_REQUIRED,
  PHOTO_TOO_LARGE,
  PHOTO_WRONG_TYPE,
  validatePhoto,
} from './photo-validation.js';
import { JPEG_BYTES, multerFile, PNG_BYTES, WEBP_BYTES } from './__fixtures__/photos.js';

describe('photo validation', () => {
  it('recognises JPG, PNG and WEBP by their bytes', () => {
    expect(detectImageType(JPEG_BYTES)?.extension).toBe('jpg');
    expect(detectImageType(PNG_BYTES)?.extension).toBe('png');
    expect(detectImageType(WEBP_BYTES)?.extension).toBe('webp');
  });

  it('requires a photo', () => {
    expect(() => validatePhoto(undefined)).toThrow(PHOTO_REQUIRED);
    expect(() => validatePhoto(multerFile(Buffer.alloc(0)))).toThrow(PHOTO_REQUIRED);
  });

  it('rejects photos over 2 MB with 413', () => {
    const file = multerFile(JPEG_BYTES, { size: MAX_PHOTO_BYTES + 1 });
    expect(() => validatePhoto(file)).toThrow(PHOTO_TOO_LARGE);
    expect(() => validatePhoto(multerFile(JPEG_BYTES, { size: MAX_PHOTO_BYTES }))).not.toThrow();
  });

  it('ignores the claimed name and MIME type and checks the content (415)', () => {
    const disguised = multerFile(Buffer.from('MZ this is really an executable'), {
      originalname: 'selfie.jpg',
      mimetype: 'image/jpeg',
    });
    expect(() => validatePhoto(disguised)).toThrow(PHOTO_WRONG_TYPE);
    expect(() => validatePhoto(multerFile(Buffer.from('<svg onload=alert(1)>')))).toThrow(
      PHOTO_WRONG_TYPE,
    );
  });
});
