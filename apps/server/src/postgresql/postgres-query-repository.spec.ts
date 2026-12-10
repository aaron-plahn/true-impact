import { INestApplication, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { plainToClass } from 'class-transformer';
import { Pool } from 'pg';
import { clonePlainObject } from '../libs/data-types';
import { getQueryRepositoryInjectionToken } from './get-query-repository-injection-token';
import { PostgresQueryRepository } from './postgres-query-repository';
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

@Module({
  imports: [PostgresModule.forFeatureQueries([WidgetViewModel])],
})
class WidgetModule {}

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['../../.env.jest-integration'],
    }),
    PostgresModule.forRootAsync(),
    WidgetModule,
  ],
})
class TestAppModule {}

/**
 * This integration test helped with getting the implementation right, but we don't want to pay the cost of maintaining it.
 */
describe.skip(`PostgresQueryRepository`, () => {
  let app: INestApplication;

  let testRepository: PostgresQueryRepository<WidgetViewModel>;

  beforeAll(async () => {
    const testModule = await Test.createTestingModule({
      imports: [TestAppModule],
    })
      .compile()
      .catch((e) => {
        throw e;
      });

    app = testModule.createNestApplication();

    testRepository = app.get(getQueryRepositoryInjectionToken(WidgetViewModel));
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
