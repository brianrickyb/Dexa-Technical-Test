import { ApiProperty } from '@nestjs/swagger';
import { AuthUserDto } from './auth-user.dto.js';

export class MyEmployeeProfileDto {
  @ApiProperty({ example: 'EMP-0002' })
  employeeCode: string;

  @ApiProperty({ example: 'Budi Santoso' })
  fullName: string;

  @ApiProperty({ example: 'Engineering' })
  department: string;

  @ApiProperty({ example: 'Software Engineer' })
  position: string;

  @ApiProperty({ nullable: true, type: String })
  phone: string | null;

  @ApiProperty({ format: 'date' })
  joinDate: string;
}

export class MeResponseDto extends AuthUserDto {
  @ApiProperty({
    type: MyEmployeeProfileDto,
    nullable: true,
    description: 'null if the employee record could not be found',
  })
  employee: MyEmployeeProfileDto | null;
}
