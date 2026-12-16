import { type AuthUser, type Paginated, Role } from '@dexa/shared';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { ErrorResponseDto } from '../common/dto/error-response.dto.js';
import {
  CreateEmployeeRequestDto,
  ListEmployeesQueryDto,
  UpdateEmployeeRequestDto,
  UpdateEmployeeStatusDto,
} from './dto/employee-request.dto.js';
import { EmployeeDto, PaginatedEmployeesDto } from './dto/employee-response.dto.js';
import { EmployeesService } from './employees.service.js';

const uuid = new ParseUUIDPipe();

@ApiTags('employees (HR admin)')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: ErrorResponseDto })
@ApiForbiddenResponse({ type: ErrorResponseDto, description: 'Not an HR admin' })
@Roles(Role.HR_ADMIN)
@Controller('employees')
export class EmployeesController {
  constructor(private readonly employeesService: EmployeesService) {}

  @Get()
  @ApiOperation({ summary: 'List employees (search, filter, paginate)' })
  @ApiOkResponse({ type: PaginatedEmployeesDto })
  findAll(@Query() query: ListEmployeesQueryDto): Promise<Paginated<EmployeeDto>> {
    return this.employeesService.findAll(query);
  }

  @Get('departments')
  @ApiOperation({ summary: 'Distinct departments, for filters and form suggestions' })
  @ApiOkResponse({ type: [String] })
  listDepartments(): Promise<string[]> {
    return this.employeesService.listDepartments();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get one employee' })
  @ApiOkResponse({ type: EmployeeDto })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  findOne(@Param('id', uuid) id: string): Promise<EmployeeDto> {
    return this.employeesService.findOne(id);
  }

  @Post()
  @ApiOperation({ summary: 'Create an employee and their login account' })
  @ApiCreatedResponse({ type: EmployeeDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  @ApiConflictResponse({ type: ErrorResponseDto, description: 'Email or employee code taken' })
  create(@Body() dto: CreateEmployeeRequestDto): Promise<EmployeeDto> {
    return this.employeesService.create(dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update employee data (and login email, role or password)' })
  @ApiOkResponse({ type: EmployeeDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  @ApiConflictResponse({ type: ErrorResponseDto })
  update(
    @Param('id', uuid) id: string,
    @Body() dto: UpdateEmployeeRequestDto,
    @CurrentUser() actor: AuthUser,
  ): Promise<EmployeeDto> {
    return this.employeesService.update(id, dto, actor);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Activate or deactivate an employee (deactivated = cannot log in)' })
  @ApiOkResponse({ type: EmployeeDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto, description: 'e.g. deactivating yourself' })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  setStatus(
    @Param('id', uuid) id: string,
    @Body() dto: UpdateEmployeeStatusDto,
    @CurrentUser() actor: AuthUser,
  ): Promise<EmployeeDto> {
    return this.employeesService.setStatus(id, dto.isActive, actor);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Delete an employee (soft delete)',
    description:
      'Hides the employee and disables their login. Rows are kept so attendance history stays readable.',
  })
  @ApiNoContentResponse()
  @ApiBadRequestResponse({ type: ErrorResponseDto, description: 'e.g. deleting yourself' })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  remove(@Param('id', uuid) id: string, @CurrentUser() actor: AuthUser): Promise<void> {
    return this.employeesService.remove(id, actor);
  }
}
