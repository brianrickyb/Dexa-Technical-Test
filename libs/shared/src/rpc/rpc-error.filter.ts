import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import { RpcException } from '@nestjs/microservices';
import { type Observable, throwError } from 'rxjs';
import { isRpcErrorPayload, type RpcErrorPayload } from './rpc-error.js';

const STATUS_NAMES: Record<number, string> = {
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  413: 'Payload Too Large',
  415: 'Unsupported Media Type',
  422: 'Unprocessable Entity',
  500: 'Internal Server Error',
  503: 'Service Unavailable',
  504: 'Gateway Timeout',
};

/**
 * Normalizes any thrown value into an {@link RpcErrorPayload} ({ statusCode, error, message }).
 * Used by microservices (RpcErrorFilter below) and by the gateway's HTTP exception filter,
 * so both layers agree on one error shape.
 *
 * Services can therefore throw the usual Nest HTTP exceptions (NotFoundException,
 * ConflictException, ValidationPipe's BadRequestException...) and the gateway
 * receives a plain object carrying the right status code. Unknown errors become
 * a 500 without leaking internals.
 */
export function toErrorPayload(exception: unknown, logger?: Logger): RpcErrorPayload {
  if (exception instanceof HttpException) {
    const statusCode = exception.getStatus();
    const response = exception.getResponse();
    const body =
      typeof response === 'object' && response !== null
        ? (response as Record<string, unknown>)
        : {};
    const message = body.message ?? (typeof response === 'string' ? response : exception.message);
    return {
      statusCode,
      error: typeof body.error === 'string' ? body.error : (STATUS_NAMES[statusCode] ?? 'Error'),
      message: Array.isArray(message) ? message.map(String) : String(message),
    };
  }

  if (exception instanceof RpcException) {
    const error = exception.getError();
    if (isRpcErrorPayload(error)) return error;
    return {
      statusCode: 400,
      error: STATUS_NAMES[400],
      message: typeof error === 'string' ? error : 'Bad request',
    };
  }

  // A unique index tripped (e.g. two concurrent inserts racing past a service-level check).
  if ((exception as { code?: unknown } | null)?.code === 'ER_DUP_ENTRY') {
    return { statusCode: 409, error: STATUS_NAMES[409], message: 'Resource already exists' };
  }

  logger?.error(
    exception instanceof Error ? exception.message : String(exception),
    exception instanceof Error ? exception.stack : undefined,
  );
  return { statusCode: 500, error: STATUS_NAMES[500], message: 'Internal server error' };
}

/** Global exception filter for TCP microservices: `app.useGlobalFilters(new RpcErrorFilter())`. */
@Catch()
export class RpcErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(RpcErrorFilter.name);

  catch(exception: unknown, _host: ArgumentsHost): Observable<never> {
    return throwError(() => toErrorPayload(exception, this.logger));
  }
}
