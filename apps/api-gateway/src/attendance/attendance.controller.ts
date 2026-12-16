import { type AuthUser, type Paginated, Role } from '@dexa/shared';
import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  StreamableFile,
  UploadedFile,
  UseFilters,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiConsumes,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiPayloadTooLargeResponse,
  ApiProduces,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnsupportedMediaTypeResponse,
} from '@nestjs/swagger';
import { memoryStorage } from 'multer';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { ErrorResponseDto } from '../common/dto/error-response.dto.js';
import { AttendanceService } from './attendance.service.js';
import {
  AttendanceQueryDto,
  ClockInRequestDto,
  DateRangeQueryDto,
} from './dto/attendance-request.dto.js';
import {
  AttendanceDto,
  PaginatedAttendanceDto,
  TodayAttendanceDto,
} from './dto/attendance-response.dto.js';
import { PhotoTooLargeFilter } from './photo-too-large.filter.js';
import { MULTER_FILE_SIZE_LIMIT } from './photo-validation.js';

@ApiTags('attendance')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: ErrorResponseDto })
@Controller('attendance')
export class AttendanceController {
  constructor(private readonly attendanceService: AttendanceService) {}

  @Post()
  @Roles(Role.EMPLOYEE)
  @UseFilters(PhotoTooLargeFilter)
  @UseInterceptors(
    FileInterceptor('photo', {
      storage: memoryStorage(),
      limits: { fileSize: MULTER_FILE_SIZE_LIMIT, files: 1, fields: 5, fieldSize: 4096 },
    }),
  )
  @ApiOperation({
    summary: 'Clock in for today (employee)',
    description:
      'Multipart upload with the proof photo. The date and time are taken from the server ' +
      '(Asia/Jakarta day); one clock-in per day.',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['photo'],
      properties: {
        photo: { type: 'string', format: 'binary', description: 'JPG, PNG or WEBP, max 2 MB' },
        notes: { type: 'string', maxLength: 500 },
      },
    },
  })
  @ApiCreatedResponse({ type: AttendanceDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto, description: 'Photo missing' })
  @ApiConflictResponse({ type: ErrorResponseDto, description: 'Already clocked in today' })
  @ApiPayloadTooLargeResponse({ type: ErrorResponseDto, description: 'Photo over 2 MB' })
  @ApiUnsupportedMediaTypeResponse({ type: ErrorResponseDto, description: 'Not JPG/PNG/WEBP' })
  @ApiForbiddenResponse({ type: ErrorResponseDto, description: 'Not an employee account' })
  clockIn(
    @CurrentUser() user: AuthUser,
    @UploadedFile() photo: Express.Multer.File | undefined,
    @Body() body: ClockInRequestDto,
  ): Promise<AttendanceDto> {
    return this.attendanceService.clockIn(user, photo, body.notes);
  }

  @Get('me/today')
  @Roles(Role.EMPLOYEE)
  @ApiOperation({ summary: "Today's attendance status of the logged-in employee" })
  @ApiOkResponse({ type: TodayAttendanceDto })
  today(@CurrentUser() user: AuthUser): Promise<TodayAttendanceDto> {
    return this.attendanceService.today(user);
  }

  @Get('me')
  @Roles(Role.EMPLOYEE)
  @ApiOperation({ summary: 'Attendance history of the logged-in employee (newest first)' })
  @ApiOkResponse({ type: PaginatedAttendanceDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  myHistory(
    @CurrentUser() user: AuthUser,
    @Query() query: DateRangeQueryDto,
  ): Promise<Paginated<AttendanceDto>> {
    return this.attendanceService.myHistory(user, query);
  }

  @Get()
  @Roles(Role.HR_ADMIN)
  @ApiOperation({
    summary: "All employees' attendance (HR admin, read-only)",
    description: 'Filter by employee and date range. There is no endpoint to edit or delete.',
  })
  @ApiOkResponse({ type: PaginatedAttendanceDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  @ApiForbiddenResponse({ type: ErrorResponseDto, description: 'Not an HR admin' })
  findAll(@Query() query: AttendanceQueryDto): Promise<Paginated<AttendanceDto>> {
    return this.attendanceService.findAll(query);
  }

  @Get(':id/photo')
  @Header('Cache-Control', 'private, max-age=86400')
  @ApiOperation({ summary: 'Proof photo of an attendance (its employee or HR admin)' })
  @ApiProduces('image/jpeg', 'image/png', 'image/webp')
  @ApiOkResponse({ description: 'The image' })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  photo(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<StreamableFile> {
    return this.attendanceService.photo(user, id);
  }
}
