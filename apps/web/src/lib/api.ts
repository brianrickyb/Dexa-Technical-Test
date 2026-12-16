import axios, { AxiosError } from 'axios';
import type { ApiErrorBody } from './types.ts';
import { clearSession, readSession } from './session.ts';

/** Fired when the API rejects our token, so the auth layer can sign the user out. */
export const SESSION_EXPIRED_EVENT = 'dexa:session-expired';

/** Relative base URL: Vite (dev) and nginx (Docker) both proxy /api to the gateway. */
export const api = axios.create({ baseURL: '/api', timeout: 20_000 });

api.interceptors.request.use((config) => {
  const session = readSession();
  if (session) config.headers.Authorization = `Bearer ${session.accessToken}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (
      error instanceof AxiosError &&
      error.response?.status === 401 &&
      // A failed sign-in is a wrong password, not an expired session.
      !error.config?.url?.startsWith('/auth/login') &&
      readSession()
    ) {
      clearSession();
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    }
    return Promise.reject(error);
  },
);

export function getErrorStatus(error: unknown): number | undefined {
  return error instanceof AxiosError ? error.response?.status : undefined;
}

/** Turns any thrown value into one sentence a user can act on. */
export function getErrorMessage(error: unknown): string {
  if (error instanceof AxiosError) {
    if (error.code === AxiosError.ECONNABORTED || error.code === 'ETIMEDOUT') {
      return 'The server took too long to answer. Try again in a moment.';
    }
    const body = error.response?.data as Partial<ApiErrorBody> | undefined;
    if (!error.response) {
      return "Can't reach the server. Check your connection and try again.";
    }
    if (body?.message) {
      return Array.isArray(body.message) ? body.message.join('. ') : body.message;
    }
    if (error.response.status >= 500) {
      return 'Something went wrong on the server. Try again in a moment.';
    }
    return error.message;
  }
  return error instanceof Error ? error.message : 'Something went wrong.';
}
