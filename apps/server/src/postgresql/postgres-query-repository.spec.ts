import { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { plainToClass } from 'class-transformer';
import { Pool } from 'pg';
import { clonePlainObject } from '../libs/data-types';
import { PostgresQueryRepository } from './postgres-query-repository';
import { PostgresQueryRepositoryProvider } from './postgres-query-repository-provider';
import { PG_POOL_INJECTION_TOKEN, PostgresModule } from './postgres.module';

class WidgetViewModel {
  id: string;

  name: {
    primary: string;
    secondary?: string;
  };

  rating: number;

  bar: {
    foo: { baz: { text: string; limit?: number }[] };
  };
}

describe(`PostgresQueryRepository`, () => {
  let app: INestApplication;

  let testRepository: PostgresQueryRepository<WidgetViewModel>;

  beforeAll(async () => {
    const testModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          envFilePath: ['../../.env.jest-integration'],
        }),
        PostgresModule.forRootAsync(),
      ],
    })
      .compile()
      .catch((e) => {
        throw e;
      });

    app = testModule.createNestApplication();

    testRepository = app
      .get(PostgresQueryRepositoryProvider)
      .forFeature(WidgetViewModel);
  });

  beforeEach(async () => {
    await app
      .get<Pool>(PG_POOL_INJECTION_TOKEN)
      .query(`TRUNCATE TABLE widgetviewmodel__views;`);
  });

  afterAll(async () => {
    // Avoid memory leaks in tests
    await app.get<Pool>(PG_POOL_INJECTION_TOKEN).end();
  });

  describe(`when the View model has been registered`, () => {
    describe(`create`, () => {
      describe(`when creating a first widget`, () => {
        it(`should create the expected widget`, async () => {
          const testWidget = plainToClass(WidgetViewModel, {
            id: '123',
            name: { primary: 'Widget', secondary: 'Le Widget' },
            bar: {
              foo: {
                baz: [
                  {
                    text: 'Baz wuz here!',
                    limit: 5,
                  },
                ],
              },
            },
          });

          await testRepository.create(testWidget);

          const fetchResult = await testRepository.fetchById({
            id: testWidget.id,
          });

          expect(fetchResult).toBeTruthy();

          expect(clonePlainObject(fetchResult || {}, {})).toEqual(
            clonePlainObject(testWidget, {}),
          );
        });
      });
    });
  });
});
