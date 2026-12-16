import { isRpcErrorPayload, type RpcErrorPayload, toErrorPayload } from '@dexa/shared';
import { type ArgumentsHost, Catch, type ExceptionFilter, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import { TimeoutError } from 'rxjs';

const CONNECTION_ERROR_CODES = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'EHOSTUNREACH',
  'ENOTFOUND',
  'EAI_AGAIN',
  'EPIPE',
]);

function isConnectionError(error: unknown): boolean {
  if (error instanceof AggregateError) return error.errors.some(isConnectionError);
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === 'string' && CONNECTION_ERROR_CODES.has(code);
}

/** Maps anything thrown while handling an HTTP request to a status code and error body. */
export function toHttpErrorPayload(exception: unknown, logger?: Logger): RpcErrorPayload {
  // A microservice rejected the request: keep its status (404, 409, 401...).
  if (isRpcErrorPayload(exception)) return exception;

  if (exception instanceof TimeoutError) {
    return {
      statusCode: 504,
      error: 'Gateway Timeout',
      message: 'A backend service did not respond in time. Please try again.',
    };
  }
  if (isConnectionError(exception)) {
    logger?.error(`Backend service unreachable: ${String((exception as Error).message)}`);
    return {
      statusCode: 503,
      error: 'Service Unavailable',
      message: 'A backend service is unavailable. Please try again shortly.',
    };
  }
  return toErrorPayload(exception, logger);
}

/**
 * Every error response of the API has the same shape:
 * `{ statusCode, error, message, path, timestamp }` (`message` is a string, or a
 * list of strings for validation errors).
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('HttpError');

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();

    const payload = toHttpErrorPayload(exception, this.logger);
    response.status(payload.statusCode).json({
      ...payload,
      path: request.originalUrl,
      timestamp: new Date().toISOString(),
    });
  }
}
