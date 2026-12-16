/** Reply every microservice returns for its `<service>.ping` pattern. */
export interface PingResponse {
  service: string;
  status: 'ok';
  timestamp: string;
  uptimeSeconds: number;
}

export function createPingResponse(service: string): PingResponse {
  return {
    service,
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
  };
}
