import { ApiProperty } from '@nestjs/swagger';

export class ErrorResponseDto {
  @ApiProperty({ example: 401 })
  statusCode: number;

  @ApiProperty({ example: 'Unauthorized' })
  error: string;

  @ApiProperty({
    oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
    example: 'Invalid email or password',
  })
  message: string | string[];

  @ApiProperty({ example: '/api/auth/login' })
  path: string;

  @ApiProperty({ example: '2026-12-16T08:00:00.000Z' })
  timestamp: string;
}
