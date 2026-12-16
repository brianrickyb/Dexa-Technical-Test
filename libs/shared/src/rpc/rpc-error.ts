/**
 * Error body that crosses the TCP boundary. Services produce it (see RpcErrorFilter)
 * and the gateway turns it back into an HTTP response with the same status.
 */
export interface RpcErrorPayload {
  statusCode: number;
  error: string;
  message: string | string[];
}

export function isRpcErrorPayload(value: unknown): value is RpcErrorPayload {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Partial<RpcErrorPayload>;
  return (
    typeof candidate.statusCode === 'number' &&
    candidate.statusCode >= 400 &&
    candidate.statusCode < 600 &&
    (typeof candidate.message === 'string' || Array.isArray(candidate.message))
  );
}
