import { type ArgumentsHost, Catch, PayloadTooLargeException } from '@nestjs/common';
import { AllExceptionsFilter } from '../common/filters/all-exceptions.filter.js';
import { PHOTO_TOO_LARGE } from './photo-validation.js';

/**
 * Multer rejects very large uploads itself with "File too large"; give the client
 * the same message as the regular 2 MB check.
 */
@Catch(PayloadTooLargeException)
export class PhotoTooLargeFilter extends AllExceptionsFilter {
  override catch(_exception: PayloadTooLargeException, host: ArgumentsHost): void {
    super.catch(new PayloadTooLargeException(PHOTO_TOO_LARGE), host);
  }
}
