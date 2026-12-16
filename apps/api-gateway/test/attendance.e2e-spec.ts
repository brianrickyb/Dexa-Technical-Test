import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

/**
 * Login -> submit WFH attendance, through the real gateway, TCP microservices and MySQL.
 *
 * To be repeatable it does not use a seeded employee (they could already have clocked
 * in today): HR creates a throw-away employee, the test logs in as them, and HR deletes
 * (soft) the employee at the end.
 */
const BASE_URL = (process.env.E2E_BASE_URL ?? 'http://localhost:3000/api').replace(/\/$/, '');
const HR = { email: 'hr.admin@example.com', password: 'Admin@123' };
const PHOTO_PATH = join(import.meta.dirname, '..', 'src', 'assets', 'seed', 'wfh-1.jpg');

type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

async function call(path: string, init: RequestInit & { token?: string } = {}) {
  const headers = new Headers(init.headers);
  if (init.token) headers.set('Authorization', `Bearer ${init.token}`);
  if (typeof init.body === 'string') headers.set('Content-Type', 'application/json');
  const response = await fetch(`${BASE_URL}${path}`, { ...init, headers });
  const type = response.headers.get('content-type') ?? '';
  const body = type.includes('application/json') ? ((await response.json()) as Json) : null;
  return { status: response.status, body, response };
}

async function login(email: string, password: string): Promise<string> {
  const { status, body } = await call('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  expect(status, JSON.stringify(body)).toBe(200);
  return body!.accessToken as string;
}

function clockInForm(photo: Blob | null, fields: Record<string, string> = {}): FormData {
  const form = new FormData();
  if (photo) form.append('photo', photo, 'wfh.jpg');
  for (const [key, value] of Object.entries(fields)) form.append(key, value);
  return form;
}

describe('E2E: employee logs in and submits WFH attendance', () => {
  const stamp = Date.now();
  const employee = {
    fullName: `E2E Tester ${stamp}`,
    email: `e2e.${stamp}@example.com`,
    department: 'Quality Assurance',
    position: 'E2E Bot',
    joinDate: '2026-12-01',
    password: 'E2e-pass-123',
  };
  let hrToken: string;
  let employeeId: string | undefined;
  let token: string;
  let photo: Blob;
  let photoBytes: Buffer;
  let attendanceId: string;

  beforeAll(async () => {
    const health = await fetch(`${BASE_URL}/health`).catch(() => null);
    if (!health?.ok) {
      throw new Error(
        `Stack not reachable at ${BASE_URL}. Start it with: docker compose up -d --build`,
      );
    }
    photoBytes = await readFile(PHOTO_PATH);
    photo = new Blob([new Uint8Array(photoBytes)], { type: 'image/jpeg' });

    hrToken = await login(HR.email, HR.password);
    const created = await call('/employees', {
      method: 'POST',
      token: hrToken,
      body: JSON.stringify(employee),
    });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    employeeId = created.body!.id;
  });

  afterAll(async () => {
    if (employeeId && hrToken) {
      await call(`/employees/${employeeId}`, { method: 'DELETE', token: hrToken });
    }
  });

  it('logs in and sees the profile', async () => {
    token = await login(employee.email, employee.password);
    const me = await call('/auth/me', { token });
    expect(me.status).toBe(200);
    expect(me.body).toMatchObject({
      email: employee.email,
      role: 'EMPLOYEE',
      employee: { fullName: employee.fullName },
    });
  });

  it('has not clocked in yet today', async () => {
    const today = await call('/attendance/me/today', { token });
    expect(today.status).toBe(200);
    expect(today.body).toMatchObject({ attended: false, attendance: null });
  });

  it('cannot clock in without a photo, with a fake image, or with a client-chosen time', async () => {
    const noPhoto = await call('/attendance', { method: 'POST', token, body: clockInForm(null) });
    expect(noPhoto.status).toBe(400);

    const fake = new Blob(['definitely not an image'], { type: 'image/jpeg' });
    const notImage = await call('/attendance', { method: 'POST', token, body: clockInForm(fake) });
    expect(notImage.status).toBe(415);

    const spoofed = await call('/attendance', {
      method: 'POST',
      token,
      body: clockInForm(photo, { clockInAt: '2020-01-01T08:00:00Z' }),
    });
    expect(spoofed.status).toBe(400);
    expect(spoofed.body!.message).toContain('property clockInAt should not exist');
  });

  it('clocks in with a photo; date and time come from the server', async () => {
    const before = await call('/attendance/me/today', { token });
    const submitted = await call('/attendance', {
      method: 'POST',
      token,
      body: clockInForm(photo, { notes: 'E2E: working from home' }),
    });

    expect(submitted.status, JSON.stringify(submitted.body)).toBe(201);
    expect(submitted.body).toMatchObject({
      employeeId,
      attendanceDate: before.body!.date,
      notes: 'E2E: working from home',
    });
    const skewMs = Math.abs(
      Date.parse(submitted.body!.clockInAt) - Date.parse(before.body!.serverTime),
    );
    expect(skewMs).toBeLessThan(60_000);
    attendanceId = submitted.body!.id;
  });

  it("shows today's attendance and rejects a second clock-in with 409", async () => {
    const today = await call('/attendance/me/today', { token });
    expect(today.body).toMatchObject({ attended: true, attendance: { id: attendanceId } });

    const again = await call('/attendance', { method: 'POST', token, body: clockInForm(photo) });
    expect(again.status).toBe(409);
    expect(again.body!.message).toMatch(/already clocked in today at \d{2}:\d{2} WIB/);
  });

  it('lists it in the employee history and serves the photo back to its owner', async () => {
    const history = await call('/attendance/me', { token });
    expect(history.status).toBe(200);
    expect(history.body!.items.map((item: Json) => item.id)).toEqual([attendanceId]);

    const photoResponse = await fetch(`${BASE_URL}/attendance/${attendanceId}/photo`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(photoResponse.status).toBe(200);
    expect(photoResponse.headers.get('content-type')).toBe('image/jpeg');
    expect(Buffer.from(await photoResponse.arrayBuffer()).equals(photoBytes)).toBe(true);
  });

  it('keeps the HR monitoring view for HR only, read-only', async () => {
    const forbidden = await call('/attendance', { token });
    expect(forbidden.status).toBe(403);

    const monitoring = await call(`/attendance?employeeId=${employeeId}`, { token: hrToken });
    expect(monitoring.status).toBe(200);
    expect(monitoring.body!.items).toHaveLength(1);
    expect(monitoring.body!.items[0]).toMatchObject({
      id: attendanceId,
      employee: { fullName: employee.fullName, deleted: false },
    });

    const hrPhoto = await fetch(`${BASE_URL}/attendance/${attendanceId}/photo`, {
      headers: { Authorization: `Bearer ${hrToken}` },
    });
    expect(hrPhoto.status).toBe(200);

    const hrClockIn = await call('/attendance', {
      method: 'POST',
      token: hrToken,
      body: clockInForm(photo),
    });
    expect(hrClockIn.status).toBe(403);
    const edit = await call(`/attendance/${attendanceId}`, {
      method: 'PATCH',
      token: hrToken,
      body: '{}',
    });
    expect(edit.status).toBe(404); // no such route: attendance cannot be edited
  });
});
