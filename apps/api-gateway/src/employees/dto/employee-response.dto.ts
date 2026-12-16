import { Role } from '@dexa/shared';
import { ApiProperty } from '@nestjs/swagger';
import { PageMetaDto } from '../../common/dto/page.dto.js';

/** Employee master data (employee-service) combined with its login account (auth-service). */
export class EmployeeDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'EMP-0002' })
  employeeCode: string;

  @ApiProperty({ example: 'Budi Santoso' })
  fullName: string;

  @ApiProperty({ example: 'budi.santoso@example.com' })
  email: string;

  @ApiProperty({ example: '+62 812-1000-0002', nullable: true, type: String })
  phone: string | null;

  @ApiProperty({ example: 'Engineering' })
  department: string;

  @ApiProperty({ example: 'Software Engineer' })
  position: string;

  @ApiProperty({ example: '2021-07-12', format: 'date' })
  joinDate: string;

  @ApiProperty()
  isActive: boolean;

  @ApiProperty({
    enum: Role,
    enumName: 'Role',
    nullable: true,
    description: 'null if the employee has no login account',
  })
  role: Role | null;

  @ApiProperty({ nullable: true, type: String, format: 'date-time' })
  lastLoginAt: string | null;

  @ApiProperty({ format: 'date-time' })
  createdAt: string;

  @ApiProperty({ format: 'date-time' })
  updatedAt: string;
}

export class PaginatedEmployeesDto {
  @ApiProperty({ type: [EmployeeDto] })
  items: EmployeeDto[];

  @ApiProperty({ type: PageMetaDto })
  meta: PageMetaDto;
}
