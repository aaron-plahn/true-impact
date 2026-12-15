import { Inject, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ClientKafka } from '@nestjs/microservices';
import { CompressionTypes, Producer } from 'kafkajs';
import { DomainEvent } from 'src/libs/cqrs-es';
import { KAFKA_CLIENT_INJECTION_TOKEN } from './constants';

export class KafkaEventProducer implements OnModuleInit, OnModuleDestroy {
  private producer: Producer;

  constructor(
    @Inject(KAFKA_CLIENT_INJECTION_TOKEN)
    private readonly kafkaClient: ClientKafka,
  ) {}

  async onModuleInit() {
    await this.kafkaClient.connect();

    this.producer = this.kafkaClient.producer;
  }

  async onModuleDestroy() {
    await this.producer.disconnect();
  }

  async publishBatch(topic: string, events: DomainEvent[]): Promise<void> {
    if (events.length === 0) {
      console.log(`AH NO EVENTS!`);

      return;
    }

    await this.producer.send({
      topic,
      acks: -1, // wait for in-sync replicas
      compression: CompressionTypes.GZIP,
      messages: events.map((event) => {
        const key = `${event.payload.aggregateCompositeIdentifier.type}/${event.payload.aggregateCompositeIdentifier.id}`;

        const revision = '1';

        return {
          key,
          // TODO be careful not to use maps \ sets on event payloads or they will be dropped
          value: JSON.stringify(event),
          headers: {
            'event-type': event.type,
            // expose the revision number \ metadata here!
            'aggregate-version': revision,
          },
        };
      }),
    });
  }
}
