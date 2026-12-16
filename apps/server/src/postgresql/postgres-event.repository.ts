import { Logger } from '@nestjs/common';
import { Pool } from 'pg';
import {
  DomainEvent,
  EventDto,
  IEventRepository,
  WithEventMetadata,
} from '../libs/cqrs-es';
import {
  TrueImpactError,
  TrueImpactRuntimeException,
} from '../libs/data-types';
import { Inject } from '../libs/framework';
import { EventFactory } from './event-factory';
import { PG_POOL_INJECTION_TOKEN } from './postgres.module';

export interface PostgresEventDocument {
  event_type: string;
  stream_id: string;
  payload: Record<string, unknown>;
  // TODO How do we deal with migrating MetaData
  // TODO Correlation and causation IDs
  metadata: Record<string, unknown>;
  revision: number;
}

export const mapPostgresEventRowToEventDto = (
  originalRow: PostgresEventDocument,
): EventDto => {
  // avoid side-effects on the original row
  const row = JSON.parse(JSON.stringify(originalRow)) as EventDto;

  const streamId = originalRow.stream_id;
  const type = originalRow.event_type;

  /**
   * TODO Should we just stick all extra props on `metadata`?
   */
  const revision = row.revision;

  row.meta = { streamId };

  row.type = type;

  row.revision = revision;

  // @ts-expect-error We modify this in-place to avoid cloning unnecessarily.
  delete row.stream_id;

  // @ts-expect-error We modify this in-place to avoid cloning unnecessarily.
  delete row.event_type;

  return row;
};

export class PostgresEventRepository implements IEventRepository {
  private readonly logger = new Logger(PostgresEventRepository.name);

  constructor(
    @Inject(PG_POOL_INJECTION_TOKEN)
    private readonly pool: Pool,
    private readonly eventFactory: EventFactory,
  ) {}

  async appendAt(
    revision: number,
    ...events: WithEventMetadata<DomainEvent>[]
    // necessary for optimistic concurrency
    // This should include the type \ id instead of stream ID as the outside world isn't aware of this implementation detail
  ): Promise<{ streamId: string; revision: number } | Error> {
    if (events.length === 0) {
      throw new TrueImpactRuntimeException([
        new TrueImpactError(`You cannot persist an empty list of events.`),
      ]);
    }

    const firstEvent = events[0];

    const streamId = `${firstEvent.payload.aggregateCompositeIdentifier.type}/${firstEvent.payload.aggregateCompositeIdentifier.id}`;

    if (
      !events.every(
        ({
          payload: {
            aggregateCompositeIdentifier: {
              type: aggregateType,
              id: aggregateId,
            },
          },
        }) =>
          aggregateType ===
            firstEvent.payload.aggregateCompositeIdentifier.type &&
          aggregateId === firstEvent.payload.aggregateCompositeIdentifier.id,
      )
    ) {
      return new TrueImpactError(
        `Invalid request. The Postgres Event Repository only supports appending to one stream. It is meant to support transactional writes inside one aggregate boundary at a time.`,
      );
    }

    /**
     * Ideally, we would declare the `stream_id` field as `NOT NULL` when creating the `events` table in Postgres.
     * For some yet undiagnosed reason, doing so causes the CI to hang when awaiting the server health check,
     * presumably due to the Postgres container hanging, even though there is no problem locally.
     */
    if (!streamId) {
      throw new TrueImpactRuntimeException([
        new TrueImpactError(
          `Missing streamID for event of type: ${firstEvent.type}`,
        ),
      ]);
    }

    const query = `
        INSERT INTO events (stream_id, event_type, payload, metadata, revision)
        SELECT 
          unpacked.stream_id,
          unpacked.type,
          unpacked.payload,
          unpacked.metadata,
          unpacked.revision
        FROM jsonb_to_recordset($1::jsonb) AS unpacked(stream_id text, type text, payload jsonb, metadata jsonb, revision int )
        ON CONFLICT (stream_id, revision) DO NOTHING
        RETURNING *;
    `;

    const client = await this.pool.connect().catch((postgresError: Error) => {
      return new TrueImpactError(`Failed to connect to the database`, [
        new TrueImpactError(postgresError.message),
      ]);
    });

    if (client instanceof Error) {
      return client;
    }

    const jsonPayload = JSON.stringify(
      events.map(({ type, payload, meta: metadata = {} }, index) => {
        const now = Date.now();

        /**
         * In the future, we may support back-dating \ multi-timeline. For now, there is no difference between the following 2 dates.
         */
        metadata.dateEffective = now;

        metadata.dateCreated = now;

        /**
         * WARNGING PostgreSQL will "case fold" keys when unpacking JSON leading to a mismatch when writing, so camel case is not an option here.
         */
        return {
          stream_id: streamId,
          type,
          payload,
          metadata,
          revision: revision + index + 1, // offset the 0th new event by 1 from the revision number at fetch time
        };
      }),
    );

    const result = await client
      .query(query, [jsonPayload])
      .catch((e: Error) => {
        return new TrueImpactError(`Database query failed in Postgres.`, [
          new TrueImpactError(e.message),
        ]);
      });

    if (result instanceof Error) {
      return result;
    }

    client.release();

    if (result.rowCount === 0) {
      return new Error(
        `Failed to persist update to event stream: [${firstEvent.streamId}]. Somone else has written data since revision [${revision}]`,
      );
    }

    return {
      streamId: firstEvent.streamId,
      revision: revision + events.length,
    };
  }

  /**
   * We may want our stream IDs to be of form `${type}/${id}`.
   *
   * We need to normalize the relationship between streamID and aggregateCompositeIdentifier
   *
   * We may want to include an offset revision
   */
  async read(aggregateCompositeIdentifier?: {
    type?: string;
    id?: string;
  }): Promise<WithEventMetadata<DomainEvent>[]> {
    const hasSearchFilters =
      typeof (
        aggregateCompositeIdentifier?.type || aggregateCompositeIdentifier?.id
      ) !== 'undefined';

    // The `pg` driver safely serializes the object. Note that users can't choose IDs or types, so there isn't much risk to being with here.
    const selectAllEvents = `
    SELECT * FROM events
    ${hasSearchFilters ? 'WHERE payload @> $1' : ''}
    ORDER BY stream_id, revision ASC;
    `;

    const bindVars = hasSearchFilters
      ? [
          {
            aggregateCompositeIdentifier,
          },
        ]
      : [];

    const rawResult = await this.pool
      .query<PostgresEventDocument>(selectAllEvents, bindVars)
      .catch((e) => {
        // TODO return errors
        throw e;
      });

    const eventInstances = rawResult.rows.map((row) => {
      const plainEvent = this.eventFactory.build(
        mapPostgresEventRowToEventDto(row),
      );

      const { metadata } = row;

      const eventWithMetadata = Object.assign(plainEvent, {
        meta: metadata,
        revision: row.revision,
        streamId: row.stream_id,
      });

      return eventWithMetadata;
    });

    return eventInstances;
  }

  async publish(
    batchSize: number,
    onBatchLocked: (events: DomainEvent[]) => Promise<void>,
  ): Promise<{ numberOfEventsProcessed: number }> {
    let hasError = false;

    let numberOfEventsProcessed = 0;

    const streamIds: string[] = [];

    const revisions: number[] = [];

    const client = await this.pool.connect();

    try {
      // begin transaction
      // read batch
      // IoC -> callback
      // commit

      await client.query('BEGIN');

      console.log('BEGAN TRANSACTION-----------------');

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
        [batchSize],
      );

      numberOfEventsProcessed = rows.length;

      console.log({ foundResults: numberOfEventsProcessed });

      if (numberOfEventsProcessed > 0) {
        const events = rows.map((row) =>
          this.eventFactory.build(mapPostgresEventRowToEventDto(row)),
        );

        if (typeof onBatchLocked === 'function') {
          console.log('CALLBACK-----------------------');
          await onBatchLocked(events);
        }

        console.log({
          attemptingToCommitTransaction:
            'HERRRRRRRRRRRRRRRRRRRRRRRRRRRREEEEEEEEEEEEEEEEEEEEEEEe',
        });
        await client.query('COMMIT');

        console.log('RELEASING CLIENTTTTTTTTTTTTTTTtt---------------');
      }

      streamIds.push(...rows.map((r) => r.stream_id));

      revisions.push(...rows.map((r) => r.revision));
    } catch (error) {
      hasError = true;

      this.logger.log(
        `Failed to set batch of events as published in PostgreSQL polling hook`,
        error,
      );

      await client.query('ROLLBACK');
    } finally {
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

      client.release(hasError);
    }

    return {
      numberOfEventsProcessed,
    };
  }

  /**
   * TODO We need to design a way to clear test data that is external to our persistence layer implementation
   * for better confidence that this could never happen outside of a test environment.
   */
  async clear(aggregateType: string) {
    if (!['test', 'e2e'].includes(process.env.NODE_ENV || '**never**')) {
      throw new TrueImpactRuntimeException([
        new TrueImpactError(
          `You can't clear an event store outside of a test environment.`,
        ),
      ]);
    }

    // const truncateQuery = `
    //   TRUNCATE TABLE events RESTART IDENTITY;
    // `;

    const clearQuery = `
    DELETE FROM events
    WHERE payload @> $1;
    `;

    await this.pool.query(clearQuery, [
      JSON.stringify({ aggregateCompositeIdentifier: { type: aggregateType } }),
    ]);
  }
}
