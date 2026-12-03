import { ClientsModule, KafkaOptions, Transport } from '@nestjs/microservices';
import { ConfigModule, ConfigService, Module } from '../libs/framework';

@Module({
  imports: [
    ClientsModule.registerAsync([
      {
        // This is the injection token. TODO export a const
        name: 'KAFKA_SERVICE',
        imports: [ConfigModule],
        useFactory: (configService: ConfigService) => {
          const dynamicOptions: KafkaOptions = {
            transport: Transport.KAFKA,
            options: {
              client: {
                // TODO rename this
                clientId: 'nestjs-producer',
                brokers: [configService.getOrThrow<string>('KAFKA_BROKERS')],
              },
              /**
               * If we ever deploy event consumers independently from the producer
               * (i.e. use CQRS to independently scale the read from the write layer),
               * we will want this option in the command deployment and a separate
               * consumer application on each query deployment.
               */
              // producerOnlyMode: true
            },
          };

          return dynamicOptions;
        },
        inject: [ConfigService],
      },
    ]),
  ],
  //   TODO We should alias this to avoid confusion with our internal `ClientModule`, or else rename the latter.
  exports: [ClientsModule],
})
export class KafkaModule {}
