import type {
  IdPayload,
  IdsPayload,
  ListEmployeesPayload,
  SetEmployeeStatusPayload,
  UpdateEmployeePayload,
} from '@dexa/shared';
import { MAX_PAGE_SIZE } from '@dexa/shared';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { EmployeeChangesDto } from './employee-fields.dto.js';

export class IdDto implements IdPayload {
  @IsUUID()
  id: string;
}

export class IdsDto implements IdsPayload {
  @IsArray()
  @ArrayMaxSize(500)
  @IsUUID('all', { each: true })
  ids: string[];
}

export class UpdateEmployeeDto implements UpdateEmployeePayload {
  @IsUUID()
  id: string;

  @ValidateNested()
  @Type(() => EmployeeChangesDto)
  changes: EmployeeChangesDto;
}

export class SetEmployeeStatusDto implements SetEmployeeStatusPayload {
  @IsUUID()
  id: string;

  @IsBoolean()
  isActive: boolean;
}

export class ListEmployeesDto implements ListEmployeesPayload {
  @IsOptional()
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_PAGE_SIZE)
  limit?: number;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  department?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
