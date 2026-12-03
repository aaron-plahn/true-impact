import { ClientsModule, KafkaOptions, Transport } from '@nestjs/microservices';
import { ConfigModule, ConfigService, Module } from '../libs/framework';
import { KafkaAdminService } from './kafka-admin.service';

export const KAFKA_SERVICE_INJECTION_TOKEN = 'KAFKA_SERVICE';

@Module({
  imports: [
    ClientsModule.registerAsync([
      {
        name: KAFKA_SERVICE_INJECTION_TOKEN,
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
              producer: {
                allowAutoTopicCreation: true,
              },
              consumer: {
                groupId: 'app-consumer-group',
                allowAutoTopicCreation: true,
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
  providers: [KafkaAdminService],
  //   TODO We should alias this to avoid confusion with our internal `ClientModule`, or else rename the latter.
  exports: [ClientsModule, KafkaAdminService],
})
export class KafkaModule {}
