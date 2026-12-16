import {
  Inject,
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from '@nestjs/common';
import { Pool } from 'pg';
import { FLAG_AGGREGATE_TYPE } from 'src/features/flags/constants';
import {
  DomainEvent,
  EVENT_REPOSITORY_INJECTION_TOKEN,
  type IEventRepository,
} from 'src/libs/cqrs-es';
import { EventFactory } from 'src/postgresql/event-factory';
import { PG_POOL_INJECTION_TOKEN } from 'src/postgresql/postgres.module';
import { KafkaEventProducer } from './kafka-event-producer';

const EVENT_CAPTURE_BATCH_SIZE = 500;

const EVENT_CAPTURE_POLLING_INTERVAL_MS = 250;

/**
 * We could eventually move to using Debezium (built on Kafka connect), which uses PostgreSQL's Write Ahead Logs
 * for Change Data Capture. This comes with an operational overhead.
 */
export class KafkaOutboxPollerService
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly logger = new Logger(KafkaOutboxPollerService.name);

  private isRunning = false;

  private timer: NodeJS.Timeout | null = null;

  constructor(
    private readonly kafkaProducer: KafkaEventProducer,
    @Inject(PG_POOL_INJECTION_TOKEN)
    private readonly pgPool: Pool,
    private readonly eventFactory: EventFactory,
    @Inject(EVENT_REPOSITORY_INJECTION_TOKEN)
    private readonly eventRepository: IEventRepository,
  ) {}

  onApplicationBootstrap() {
    this.isRunning = true;

    this.scheduleNextPoll(0);
  }

  onModuleDestroy() {
    this.isRunning = false;

    if (this.timer) {
      clearTimeout(this.timer);
    }
  }

  private scheduleNextPoll(delayMs: number) {
    if (!this.isRunning) {
      return;
    }

    // eslint-disable-next-line @typescript-eslint/no-misused-promises
    this.timer = setTimeout(() => this.pollAndPublish(), delayMs);
  }

  private async pollAndPublish(): Promise<void> {
    let numberOfEventsProcessed = 0;

    try {
      console.log('KAFKA OUTBOX: ATTEMPT PUBLICATION');

      const publicationResult = await this.eventRepository.publish(
        EVENT_CAPTURE_BATCH_SIZE,
        async (events) => {
          await this.kafkaProducer.publishBatch(
            FLAG_AGGREGATE_TYPE,
            // TODO How do we handle the typing of metadata?
            events as (DomainEvent & { revision: number })[],
          );
        },
      );

      numberOfEventsProcessed = publicationResult.numberOfEventsProcessed;

      console.log({
        kafkaOutBoxEventsProcessed: numberOfEventsProcessed,
      });
    } catch (error) {
      console.log({
        kafkaOutboxError: JSON.stringify(error),
      });
      this.logger.log(
        `Failed to set batch of events as published in PostgreSQL polling hook`,
        error,
      );

      this.logger.error(`Failed to publish events`, error);
    } finally {
      const nextDelay =
        numberOfEventsProcessed === EVENT_CAPTURE_BATCH_SIZE
          ? 0
          : EVENT_CAPTURE_POLLING_INTERVAL_MS; // if we had a full batch, process the next batch, otherwise wait 250 ms

      console.log('KAFKA OUTBOX: SCHEDULE NEXT POLL!!');

      this.scheduleNextPoll(nextDelay);
    }
  }
}
