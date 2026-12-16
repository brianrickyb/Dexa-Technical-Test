/** Mirrors the gateway's checks (photo-validation.ts) so users get instant feedback. */
export const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
export const ACCEPTED_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export function validatePhoto(file: File): string | null {
  if (!ACCEPTED_PHOTO_TYPES.includes(file.type)) {
    return 'Use a JPEG, PNG or WebP image.';
  }
  if (file.size > MAX_PHOTO_BYTES) {
    return `This photo is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is 2 MB.`;
  }
  return null;
}
