import { ValidationPipe } from '@nestjs/common';
import { CreateEmployeeRequestDto, UpdateEmployeeRequestDto } from './employee-request.dto.js';

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
  stopAtFirstError: true,
});

async function messagesFor(metatype: new () => object, body: object): Promise<string[]> {
  try {
    await pipe.transform(body, { type: 'body', metatype });
    return [];
  } catch (error) {
    return (error as { getResponse(): { message: string[] } }).getResponse().message;
  }
}

describe('Employee request DTOs', () => {
  it('reports one clear message per missing field', async () => {
    expect(await messagesFor(CreateEmployeeRequestDto, {})).toEqual([
      'fullName is required',
      'email must be a valid email address',
      'department is required',
      'position is required',
      'joinDate must be a valid date (YYYY-MM-DD)',
      'password must be 8-72 characters and contain at least one letter and one number',
    ]);
  });

  it('normalizes email and phone', async () => {
    const dto = (await pipe.transform(
      {
        fullName: '  Putri  ',
        email: ' Putri@Example.COM ',
        phone: '   ',
        department: 'Engineering',
        position: 'Engineer',
        joinDate: '2026-12-01',
        password: 'Welcome2026',
      },
      { type: 'body', metatype: CreateEmployeeRequestDto },
    )) as CreateEmployeeRequestDto;
    expect(dto).toMatchObject({ fullName: 'Putri', email: 'putri@example.com', phone: null });
  });

  it('rejects weak passwords and impossible dates', async () => {
    const messages = await messagesFor(UpdateEmployeeRequestDto, {
      password: 'abcdefgh',
      joinDate: '2026-02-30',
    });
    expect(messages).toContain('joinDate must be a valid date (YYYY-MM-DD)');
    expect(messages).toContain(
      'password must be 8-72 characters and contain at least one letter and one number',
    );
  });

  it('does not let a request set fields it does not own', async () => {
    expect(await messagesFor(UpdateEmployeeRequestDto, { isActive: false, id: 'x' })).toEqual([
      'property isActive should not exist',
      'property id should not exist',
    ]);
  });
});
