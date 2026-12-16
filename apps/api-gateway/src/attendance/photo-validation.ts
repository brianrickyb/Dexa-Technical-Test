import {
  BadRequestException,
  PayloadTooLargeException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';

export const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

/** Hard cap Multer enforces while receiving, before our own (friendlier) 2 MB check. */
export const MULTER_FILE_SIZE_LIMIT = 5 * 1024 * 1024;

export const PHOTO_REQUIRED = 'A photo is required as proof of working from home';
export const PHOTO_TOO_LARGE = 'The photo must be 2 MB or smaller';
export const PHOTO_WRONG_TYPE = 'The photo must be a JPG, PNG or WEBP image';

export type PhotoType = { extension: 'jpg' | 'png' | 'webp'; mimeType: string };

/**
 * Identifies the image by its first bytes (magic number). The file name and the
 * Content-Type header come from the client and prove nothing.
 */
export function detectImageType(bytes: Buffer): PhotoType | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { extension: 'jpg', mimeType: 'image/jpeg' };
  }
  if (
    bytes.length >= 8 &&
    bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return { extension: 'png', mimeType: 'image/png' };
  }
  if (
    bytes.length >= 12 &&
    bytes.toString('ascii', 0, 4) === 'RIFF' &&
    bytes.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return { extension: 'webp', mimeType: 'image/webp' };
  }
  return null;
}

/** Validates an uploaded photo: present, at most 2 MB, really a JPG/PNG/WEBP. */
export function validatePhoto(file: Express.Multer.File | undefined): PhotoType {
  if (!file || file.size === 0) throw new BadRequestException(PHOTO_REQUIRED);
  if (file.size > MAX_PHOTO_BYTES) throw new PayloadTooLargeException(PHOTO_TOO_LARGE);
  const type = detectImageType(file.buffer);
  if (!type) throw new UnsupportedMediaTypeException(PHOTO_WRONG_TYPE);
  return type;
}

export function mimeTypeForPath(path: string): string {
  if (path.endsWith('.png')) return 'image/png';
  if (path.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}
