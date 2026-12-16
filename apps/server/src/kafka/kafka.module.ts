import { DiscoveryModule } from '@nestjs/core';
import {
  KafkaOptions,
  // Not to be confused with our (domain) `ClientModule`
  ClientsModule as MicroserviceClientsModule,
  Transport,
} from '@nestjs/microservices';
import { ConfigModule, ConfigService, Module } from '../libs/framework';
import { KAFKA_CLIENT_INJECTION_TOKEN } from './constants';
import { KafkaAdminService } from './kafka-admin.service';
import { EventDispatchController } from './kafka-event-bus.controller';
import { KafkaEventProducer } from './kafka-event-producer';
import { KafkaOutboxPollerService } from './kafka-outbox-poller.service';

@Module({
  controllers: [EventDispatchController],
  imports: [
    DiscoveryModule,
    MicroserviceClientsModule.registerAsync([
      {
        name: KAFKA_CLIENT_INJECTION_TOKEN,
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
  providers: [KafkaAdminService, KafkaEventProducer, KafkaOutboxPollerService],
  exports: [MicroserviceClientsModule, KafkaAdminService],
})
export class KafkaModule {}
