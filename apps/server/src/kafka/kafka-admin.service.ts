import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import { ClientKafka } from '@nestjs/microservices';
import { Kafka } from 'kafkajs';
import { KAFKA_SERVICE_INJECTION_TOKEN } from './constants';

@Injectable()
export class KafkaAdminService implements OnModuleInit {
  constructor(
    @Inject(KAFKA_SERVICE_INJECTION_TOKEN)
    // TODO should we program to a minimal interface here?
    private readonly clientKafka: ClientKafka,
  ) {
    console.log('here');
  }

  /**
   * TODO What we really want to do is have a `KafkaModule.forFeature` by which we
   * create the corresponding topic(s) for our feature module.
   */
  async onModuleInit() {
    await this.clientKafka.connect();

    const kafka = (this.clientKafka as unknown as { client: Kafka }).client;

    const admin = kafka.admin();

    await admin.createTopics({
      waitForLeaders: true,
      topics: [
        {
          /**
           * TODO We should change this to FLAG_AGGREGATE_TYPE to ensure that all flag
           * events are received in-order.
           *
           * Also, we will have to handle event handler registration per-feature, pattern-matching, and routing.
           */
          topic: 'FLAG_CREATED',
        },
      ],
    });

    await admin.disconnect();
  }
}
