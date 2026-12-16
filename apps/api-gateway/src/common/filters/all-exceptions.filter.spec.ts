import { NotFoundException } from '@nestjs/common';
import { TimeoutError } from 'rxjs';
import { toHttpErrorPayload } from './all-exceptions.filter.js';

describe('toHttpErrorPayload', () => {
  it('keeps the status a microservice sent back', () => {
    const rpcError = { statusCode: 409, error: 'Conflict', message: 'Already clocked in today' };
    expect(toHttpErrorPayload(rpcError)).toEqual(rpcError);
  });

  it('keeps gateway HTTP exceptions as they are', () => {
    expect(toHttpErrorPayload(new NotFoundException('Cannot GET /api/nope'))).toMatchObject({
      statusCode: 404,
      message: 'Cannot GET /api/nope',
    });
  });

  it('maps an RPC timeout to 504', () => {
    expect(toHttpErrorPayload(new TimeoutError()).statusCode).toBe(504);
  });

  it('maps an unreachable service to 503, including dual-stack AggregateErrors', () => {
    const refused = Object.assign(new Error('connect ECONNREFUSED'), { code: 'ECONNREFUSED' });
    expect(toHttpErrorPayload(refused).statusCode).toBe(503);
    expect(toHttpErrorPayload(new AggregateError([refused], '')).statusCode).toBe(503);
  });

  it('hides unexpected errors behind a 500', () => {
    expect(toHttpErrorPayload(new Error('boom'))).toEqual({
      statusCode: 500,
      error: 'Internal Server Error',
      message: 'Internal server error',
    });
  });
});
