import {
  AUTH_PATTERNS,
  AUTH_SERVICE,
  type AuthUser,
  EMPLOYEE_PATTERNS,
  EMPLOYEE_SERVICE,
  type EmployeeRecord,
  isRpcErrorPayload,
  type LoginResult,
} from '@dexa/shared';
import { Body, Controller, Get, HttpCode, HttpStatus, Inject, Post } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ErrorResponseDto } from '../common/dto/error-response.dto.js';
import { RpcClient } from '../common/rpc/rpc-client.service.js';
import { CurrentUser } from './decorators/current-user.decorator.js';
import { Public } from './decorators/public.decorator.js';
import { LoginRequestDto } from './dto/login-request.dto.js';
import { LoginResponseDto } from './dto/login-response.dto.js';
import { MeResponseDto } from './dto/me-response.dto.js';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly rpc: RpcClient,
    @Inject(AUTH_SERVICE) private readonly authClient: ClientProxy,
    @Inject(EMPLOYEE_SERVICE) private readonly employeeClient: ClientProxy,
  ) {}

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Log in with email and password; returns a JWT' })
  @ApiOkResponse({ type: LoginResponseDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto, description: 'Invalid request body' })
  @ApiUnauthorizedResponse({ type: ErrorResponseDto, description: 'Wrong email or password' })
  @ApiForbiddenResponse({ type: ErrorResponseDto, description: 'Account deactivated' })
  login(@Body() dto: LoginRequestDto): Promise<LoginResult> {
    return this.rpc.send<LoginResult>(this.authClient, AUTH_PATTERNS.LOGIN, dto);
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'The logged-in user, with their employee profile' })
  @ApiOkResponse({ type: MeResponseDto })
  @ApiUnauthorizedResponse({ type: ErrorResponseDto })
  async me(@CurrentUser() user: AuthUser): Promise<MeResponseDto> {
    // Composed at the gateway: the account comes from auth-service (via the guard),
    // the profile from employee-service.
    let employee: EmployeeRecord | null = null;
    try {
      employee = await this.rpc.send<EmployeeRecord>(
        this.employeeClient,
        EMPLOYEE_PATTERNS.FIND_ONE,
        { id: user.employeeId },
      );
    } catch (error) {
      if (!(isRpcErrorPayload(error) && error.statusCode === 404)) throw error;
    }
    return {
      ...user,
      employee: employee && {
        employeeCode: employee.employeeCode,
        fullName: employee.fullName,
        department: employee.department,
        position: employee.position,
        phone: employee.phone,
        joinDate: employee.joinDate,
      },
    };
  }
}
