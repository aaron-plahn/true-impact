import { DynamicModule, forwardRef, OnModuleDestroy } from '@nestjs/common';
import { Client, Pool } from 'pg';
import { UniquelyIdentifiable } from 'src/libs/cqrs-es';
import { Ctor, TrueImpactError } from '../libs/data-types';
import { ConfigService, Global, Module, ModuleRef } from '../libs/framework';
import { EventFactory } from './event-factory';
import { PostgresEventRepository } from './postgres-event.repository';
import { PostgresQueryRepository } from './postgres-query-repository';
import { PostgresTestHelper } from './postgres-test-helper';

export const PG_POOL_INJECTION_TOKEN = 'PG_POOL';

export const getQueryRepositoryInjectionToken = (
  ViewModelCtor: Ctor<UniquelyIdentifiable>,
) => {
  return `${ViewModelCtor.name}_QUERY_REPOSITORY_INJECTION_TOKEN`;
};

@Global()
@Module({})
export class PostgresModule implements OnModuleDestroy {
  constructor(private readonly moduleRef: ModuleRef) {}

  static forFeatureQueries(
    ViewModelCtors: Ctor<UniquelyIdentifiable>[],
  ): DynamicModule {
    const providers = ViewModelCtors.map((ViewModelCtor) => ({
      provide: getQueryRepositoryInjectionToken(ViewModelCtor),
      useFactory: async (pool: Pool) => {
        const tableName = `${ViewModelCtor.name.toLowerCase()}__VIEWS`;

        await pool.query(`
          CREATE TABLE IF NOT EXISTS ${tableName} (
          id TEXT PRIMARY KEY,
          data JSONB DEFAULT '{}'::jsonb 
        );`);

        return Promise.resolve(
          new PostgresQueryRepository(ViewModelCtor, pool),
        );
      },
      inject: [PG_POOL_INJECTION_TOKEN],
    }));

    console.log('FOR_FEATUREEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE');

    return {
      module: PostgresModule,
      // Is this necessary or could we just put `PostgresModule` here and do away with the static field?
      imports: [forwardRef(() => PostgresModule)],
      providers,
      exports: providers,
    };
  }

  static forRootAsync(): DynamicModule {
    const poolProvider = {
      provide: PG_POOL_INJECTION_TOKEN,
      useFactory: async (configService: ConfigService) => {
        // TODO build the connection string in the config service
        const POSTGRES_HOST = configService.get<string>('POSTGRES_HOST');

        // TODO parse int in the config service
        const POSTGRES_PORT = configService.get<string>('POSTGRES_PORT');

        const port = Number.parseInt(POSTGRES_PORT || '');

        const POSTGRES_USER = configService.get<string>('POSTGRES_USER');

        const POSTGRES_PASSWORD =
          configService.get<string>('POSTGRES_PASSWORD');

        const POSTGRES_EVENT_STORE_DB = configService.get<string>(
          'EVENT_STORE_DB_NAME',
        );

        const POSTGRES_DB = configService.get<string>('POSTGRES_DB');

        const POSTGRES_CONNECTION_STRING = `postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@${POSTGRES_HOST}:${POSTGRES_PORT}/${POSTGRES_EVENT_STORE_DB}`;

        const adminClientOptions = {
          host: POSTGRES_HOST,
          port,
          user: POSTGRES_USER,
          password: POSTGRES_PASSWORD,
          database: POSTGRES_DB,
          connectionTimeoutMillis: 6000,
        };

        const adminClient = new Client(adminClientOptions);

        await adminClient.connect().catch((e: Error) => {
          throw new TrueImpactError(
            `Failed to connect as an admin to create the events table in database: ${POSTGRES_EVENT_STORE_DB}\n${e}`,
          );
        });

        const dbsWithNameQuery = `SELECT 1 from pg_catalog.pg_database WHERE datname = $1;`;

        const res = await adminClient
          .query(dbsWithNameQuery, [POSTGRES_EVENT_STORE_DB])
          .catch(async (e) => {
            await adminClient.end();

            throw e;
          });

        if (res.rowCount === 0) {
          // the database does not yet exist
          // Note that CREATE DATABASE cannot be run in a parametrized query. It is important that the user is never able to inject the database name
          // TODO can we sanitize \ validate the name just as an extra safe guard?
          await adminClient.query(
            `CREATE DATABASE "${POSTGRES_EVENT_STORE_DB}"`,
          );
        }

        await adminClient.end();

        // Create tables if not exist
        const client = new Client({
          host: POSTGRES_HOST,
          port,
          user: POSTGRES_USER,
          password: POSTGRES_PASSWORD,
          database: POSTGRES_EVENT_STORE_DB,
          connectionTimeoutMillis: 1500,
        });

        await client.connect().catch((e) => {
          throw e;
        });

        /**
         * Ideally, we would declare `stream_id` as `NOT NULL` when creating the `events` table in Postgres.
         * For some yet undiagnosed reason, doing so causes the CI to hang when awaiting the server health check,
         * presumably due to the Postgres container hanging, even though there is no problem locally.
         */
        const createTableQuery = `
      CREATE TABLE IF NOT EXISTS events (
        stream_id TEXT,
        revision INT NOT NULL,
        event_type VARCHAR(64) NOT NULL,
        payload JSONB DEFAULT '{}'::jsonb,
        metadata JSONB DEFAULT '{}'::jsonb,
        CONSTRAINT uq_stream_version UNIQUE (stream_id, revision)
        );
      `;

        await client.query(createTableQuery);

        /**
         * This doesn't belong here. Move this before merging.
         *
         * In the long run, we want to dynamically register views
         * and initialize the query DB for a given feature in its own
         * feature module setup.
         *
         * Also, we want a potentially separate database connection
         * for the query DB (maybe even per feature) so that we can scale
         * queries independent of commands if we choose to.
         */
        // const createWidgetViewTable = `
        //   CREATE TABLE IF NOT EXISTS widgetviewmodel__views (
        //   id TEXT PRIMARY KEY,
        //   data JSONB DEFAULT '{}'::jsonb
        //   );
        // `;

        // await client.query(createWidgetViewTable);

        // await client.end();

        const pool = new Pool({
          connectionString: POSTGRES_CONNECTION_STRING,
          max: 20, // Max concurrent connections
          idleTimeoutMillis: 30000, // 30 s
        });

        return pool;
      },
      inject: [ConfigService],
    };

    const shouldIncludeTestHelper = ['test', 'e2e'].includes(
      process.env.NODE_ENV || '**NEVER**',
    );

    const postgresTestHelperProvider = {
      provide: PostgresTestHelper,
      useFactory: (configService: ConfigService, pool: Pool) => {
        return new PostgresTestHelper(configService, pool);
      },
      inject: [ConfigService, PG_POOL_INJECTION_TOKEN],
    };

    console.log('FOR ROOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOT');

    return {
      module: PostgresModule,
      imports: [],
      // Makes the pool injectable in feature module contexts
      global: true,
      providers: [
        poolProvider,
        /**
         * We provide and export a singleton event factory so that clients can dynamically
         * register their individual event factory functions for use in the event repository.
         */
        EventFactory,
        {
          provide: 'EVENT_REPOSITORY_INJECTION_TOKEN',
          useFactory: (pool: Pool, eventFactory: EventFactory) => {
            return new PostgresEventRepository(pool, eventFactory);
          },
          inject: [PG_POOL_INJECTION_TOKEN, EventFactory],
        },
        ...(shouldIncludeTestHelper ? [postgresTestHelperProvider] : []),
      ],
      exports: [
        EventFactory,
        PG_POOL_INJECTION_TOKEN,
        // TODO double check that circular deps checks are running
        // TODO const DO THIS
        'EVENT_REPOSITORY_INJECTION_TOKEN',
        ...(shouldIncludeTestHelper ? [postgresTestHelperProvider] : []),
      ],
    };
  }

  async onModuleDestroy() {
    // avoid memory leaks
    await this.moduleRef
      .get<Pool>(PG_POOL_INJECTION_TOKEN)
      .end()
      .catch((e) => {
        throw e;
      });
  }
}
