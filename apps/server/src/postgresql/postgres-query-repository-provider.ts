import { Inject } from '@nestjs/common';
import { Pool } from 'pg';
import { UniquelyIdentifiable } from 'src/libs/cqrs-es';
import { Ctor } from 'src/libs/data-types';
import { PostgresQueryRepository } from './postgres-query-repository';
import { PG_POOL_INJECTION_TOKEN } from './postgres.module';

export class PostgresQueryRepositoryProvider {
  constructor(
    @Inject(PG_POOL_INJECTION_TOKEN)
    private readonly pool: Pool,
  ) {}

  forFeature<T extends UniquelyIdentifiable = UniquelyIdentifiable>(
    ViewModelCtor: Ctor<T>,
  ): PostgresQueryRepository<T> {
    /**
     * The ViewModel should be used to help us specify the type as well as the thin mapping layer.
     */
    return new PostgresQueryRepository(ViewModelCtor, this.pool);
  }
}
