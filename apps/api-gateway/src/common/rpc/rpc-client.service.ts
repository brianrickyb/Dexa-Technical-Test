import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom, timeout } from 'rxjs';

/**
 * Request/response call to a microservice with a deadline.
 *
 * Errors are re-thrown untouched (an RPC error payload, a TimeoutError or a socket
 * error); AllExceptionsFilter turns each of them into the right HTTP status.
 */
@Injectable()
export class RpcClient {
  private readonly timeoutMs: number;

  constructor(config: ConfigService) {
    this.timeoutMs = Number(config.get('RPC_TIMEOUT_MS', 5000));
  }

  send<TResult, TPayload = unknown>(
    client: ClientProxy,
    pattern: string,
    payload: TPayload,
  ): Promise<TResult> {
    return firstValueFrom(
      client.send<TResult, TPayload>(pattern, payload).pipe(timeout(this.timeoutMs)),
    );
  }
}
