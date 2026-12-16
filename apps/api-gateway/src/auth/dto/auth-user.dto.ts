import { type AuthUser, Role } from '@dexa/shared';
import { ApiProperty } from '@nestjs/swagger';

export class AuthUserDto implements AuthUser {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'uuid' })
  employeeId: string;

  @ApiProperty({ example: 'budi.santoso@example.com' })
  email: string;

  @ApiProperty({ enum: Role, enumName: 'Role' })
  role: Role;
}
