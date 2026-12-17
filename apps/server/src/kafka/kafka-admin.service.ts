import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import { ClientKafka } from '@nestjs/microservices';
import { Kafka } from 'kafkajs';
import { CLIENT_AGGREGATE_TYPE } from 'src/features/clients/client.composite-identifier';
import { FLAG_AGGREGATE_TYPE } from 'src/features/flags/constants';
import { USER_AGGREGATE_TYPE } from 'src/features/users/constants';
import { KAFKA_CLIENT_INJECTION_TOKEN } from './constants';

@Injectable()
export class KafkaAdminService implements OnModuleInit {
  constructor(
    @Inject(KAFKA_CLIENT_INJECTION_TOKEN)
    // TODO should we program to a minimal interface here?
    readonly clientKafka: ClientKafka,
  ) {}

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
           * Using `AggregateType` as the topic ensures that all events are played in order for a given aggregate are replayed in order.
           * It's overly restricted as all events for this type of aggregate are played in order. We can introduce a promise queue per-aggregate-root
           * in the `KafkaController` if we need parallelization of event consumers for performance.
           *
           * TODO We need to use a plug-in pattern so that each feature module can register its own topic.
           */
          topic: FLAG_AGGREGATE_TYPE,
        },
        {
          topic: USER_AGGREGATE_TYPE,
        },
        {
          topic: CLIENT_AGGREGATE_TYPE,
        },
      ],
    });

    await admin.disconnect();
  }
}
