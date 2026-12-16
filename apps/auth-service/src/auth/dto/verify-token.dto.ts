import type { VerifyTokenPayload } from '@dexa/shared';
import { IsJWT } from 'class-validator';

export class VerifyTokenDto implements VerifyTokenPayload {
  @IsJWT()
  token: string;
}
