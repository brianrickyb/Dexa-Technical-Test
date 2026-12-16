import { ATTENDANCE_SERVICE, AUTH_SERVICE, EMPLOYEE_SERVICE } from '@dexa/shared';
import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { type ClientsProviderAsyncOptions, ClientsModule, Transport } from '@nestjs/microservices';
import { RpcClient } from '../common/rpc/rpc-client.service.js';

/** Builds a TCP client whose address comes from `<prefix>_HOST` / `<prefix>_PORT`. */
function tcpClient(
  name: string,
  envPrefix: string,
  defaultPort: number,
): ClientsProviderAsyncOptions {
  return {
    name,
    inject: [ConfigService],
    useFactory: (config: ConfigService) => ({
      transport: Transport.TCP,
      options: {
        host: config.get<string>(`${envPrefix}_HOST`, 'localhost'),
        port: Number(config.get(`${envPrefix}_PORT`, defaultPort)),
      },
    }),
  };
}

/**
 * Registers one ClientProxy per microservice, injectable anywhere in the gateway
 * with `@Inject(AUTH_SERVICE)` etc., plus RpcClient to call them with a timeout.
 */
@Global()
@Module({
  imports: [
    ClientsModule.registerAsync([
      tcpClient(AUTH_SERVICE, 'AUTH_SERVICE', 4001),
      tcpClient(EMPLOYEE_SERVICE, 'EMPLOYEE_SERVICE', 4002),
      tcpClient(ATTENDANCE_SERVICE, 'ATTENDANCE_SERVICE', 4003),
    ]),
  ],
  providers: [RpcClient],
  exports: [ClientsModule, RpcClient],
})
export class MicroservicesModule {}
