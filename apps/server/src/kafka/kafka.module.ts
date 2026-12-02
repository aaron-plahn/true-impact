import { ClientsModule, Transport } from '@nestjs/microservices';
import { Module } from '../libs/framework';

@Module({
  imports: [
    ClientsModule.register([
      {
        // This is the injection token. TODO export a const
        name: 'KAFKA_SERVICE',
        transport: Transport.KAFKA,
        options: {
          client: {
            clientId: 'nestjs-producer',
            // TODO Inject the config
            brokers: [process.env.KAFKA_BROKERS || 'localhost:9092'],
          },
          //   TODO Do we want this?
          //   producerOnlyMode: true,
        },
      },
    ]),
  ],
  //   TODO We should alias this to avoid confusion with our internal `ClientModule`, or else rename the latter.
  exports: [ClientsModule],
})
export class KafkaModule {}
