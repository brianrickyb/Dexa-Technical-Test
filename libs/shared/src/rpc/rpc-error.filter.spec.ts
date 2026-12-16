import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { RpcException } from '@nestjs/microservices';
import { toErrorPayload } from './rpc-error.filter.js';

describe('toErrorPayload', () => {
  it('keeps the status and message of Nest HTTP exceptions', () => {
    expect(toErrorPayload(new NotFoundException('Employee not found'))).toEqual({
      statusCode: 404,
      error: 'Not Found',
      message: 'Employee not found',
    });
  });

  it('keeps validation message arrays', () => {
    const payload = toErrorPayload(new BadRequestException(['email must be an email']));
    expect(payload).toEqual({
      statusCode: 400,
      error: 'Bad Request',
      message: ['email must be an email'],
    });
  });

  it('passes through RpcException payloads that are already well-formed', () => {
    const body = { statusCode: 409, error: 'Conflict', message: 'Already clocked in today' };
    expect(toErrorPayload(new RpcException(body))).toEqual(body);
    expect(toErrorPayload(new ConflictException('x')).statusCode).toBe(409);
  });

  it('maps MySQL duplicate-key errors to 409', () => {
    const error = Object.assign(new Error('Duplicate entry'), { code: 'ER_DUP_ENTRY' });
    expect(toErrorPayload(error).statusCode).toBe(409);
  });

  it('hides unknown errors behind a generic 500', () => {
    expect(toErrorPayload(new Error('connection lost: password=secret'))).toEqual({
      statusCode: 500,
      error: 'Internal Server Error',
      message: 'Internal server error',
    });
  });
});
