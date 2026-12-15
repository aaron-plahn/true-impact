import {
  Inject,
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from '@nestjs/common';
import { Pool } from 'pg';
import { FLAG_AGGREGATE_TYPE } from 'src/features/flags/constants';
import { EventFactory } from 'src/postgresql/event-factory';
import {
  mapPostgresEventRowToEventDto,
  PostgresEventDocument,
} from 'src/postgresql/postgres-event.repository';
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
    const client = await this.pgPool.connect();

    let numberOfEventsProcessed = 0;

    let hasError = false;

    try {
      await client.query('BEGIN');

      const { rows } = await client.query<PostgresEventDocument>(
        `
        WITH next_events AS (
            SELECT DISTINCT ON (stream_id) stream_id, revision
            FROM events
            WHERE is_published = FALSE
            ORDER BY stream_id, revision ASC
            LIMIT $1
        )
        SELECT e.*
        FROM events e
        JOIN next_events ne ON e.stream_id = ne.stream_id AND e.revision = ne.revision
        FOR UPDATE OF e SKIP LOCKED;
        `,
        [EVENT_CAPTURE_BATCH_SIZE],
      );

      numberOfEventsProcessed = rows.length;

      if (numberOfEventsProcessed > 0) {
        await this.kafkaProducer.publishBatch(
          /**
           * This is not right. We need to group messages by aggreate type before we get here.
           */
          FLAG_AGGREGATE_TYPE,
          /**
           * TODO We have to pipe the rows through the event factory
           */
          rows.map((rawRow) =>
            this.eventFactory.build(mapPostgresEventRowToEventDto(rawRow)),
          ),
        );

        const streamIds = rows.map(
          // TODO is PostgreSQL converting to camel case automatically via pg?
          (r) => (r as unknown as { streamId: string }).streamId,
        );
        const revisions = rows.map((r) => r.revision);

        await client.query(
          `
            UPDATE events AS e 
            SET is_published = TRUE
            FROM unnest($1::text[], $2::int[]) AS updated(stream_id, revision)
            WHERE e.stream_id = updated.stream_id
            AND e.revision = updated.revision;
            `,
          [streamIds, revisions],
        );
      }

      await client.query('COMMIT');
    } catch (error) {
      hasError = true;

      this.logger.log(
        `Failed to set batch of events as published in PostgreSQL polling hook`,
        error,
      );

      await client.query('ROLLBACK');

      this.logger.error(`Failed to publish events`, error);
    } finally {
      client.release(hasError);

      // TODO remove magic numbers here
      const nextDelay =
        numberOfEventsProcessed === EVENT_CAPTURE_BATCH_SIZE
          ? 0
          : EVENT_CAPTURE_POLLING_INTERVAL_MS; // if we had a full batch, process the next batch, otherwise wait 250 ms

      this.scheduleNextPoll(nextDelay);
    }
  }
}
