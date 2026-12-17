/* eslint-disable @typescript-eslint/no-unsafe-return */
/* eslint-disable @typescript-eslint/no-unnecessary-type-assertion */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { Pool } from 'pg';
import { NotificationService, ReplaceOperation } from 'src/libs/framework';
import { IQueryRepository, UniquelyIdentifiable } from '../libs/cqrs-es';
import { Ctor, DeepPartial } from '../libs/data-types/utility-types';

export const buildTableNameFromViewModelCtor = (
  ViewModelCtor: Ctor<UniquelyIdentifiable>,
): string => {
  const tablePrefix = ViewModelCtor.name
    .replace('ViewModel', '')
    .replace(/[A-Z]/g, (letter, index) =>
      index === 0 ? letter : `_${letter.toLowerCase()}`,
    );

  return `${tablePrefix}__views`;
};

interface PostgresViewDocument<
  TView extends UniquelyIdentifiable = UniquelyIdentifiable,
> {
  id: string;
  // This propery would be redundant
  data: Omit<TView, 'id'>;
}

/**
 * This is tested thoroughly via its use in feature modules (especially scenario tests).
 * It's not worth our time to maintain an integration test.
 */
export class PostgresQueryRepository<
  TView extends UniquelyIdentifiable = UniquelyIdentifiable,
> implements IQueryRepository<TView> {
  private readonly tableName: string;

  constructor(
    private readonly ViewModelCtor: Ctor<TView>,
    private readonly pool: Pool,
    private readonly updateNotificationService: NotificationService,
  ) {
    // TODO camel case to snake case? Right now WidgetRatingViewModel -> widgetrating__views
    this.tableName = buildTableNameFromViewModelCtor(ViewModelCtor);
  }

  async fetchById({ id }: UniquelyIdentifiable): Promise<TView | null> {
    const query = `
    SELECT * from ${this.tableName}
    WHERE id = $1;
    `;

    const rawResult = await this.pool
      .query<PostgresViewDocument>(query, [id])
      .catch((e) => {
        throw e;
      });

    if (rawResult.rows.length === 0) {
      return null;
    }

    if (rawResult.rows.length > 1) {
      throw new Error(`Found multiple views with the same ID.`);
    }

    const { data } = rawResult.rows[0];

    const result = this.buildViewFromDoc(id, data);

    return result;
  }

  async fetchMany(): Promise<TView[]> {
    const query = `
    SELECT * FROM ${this.tableName};
    `;
    // WHERE -> CompileWhereFilters(userQuery)

    const rawResult = await this.pool.query<PostgresViewDocument>(query);

    return rawResult.rows.map((row) => {
      return this.buildViewFromDoc(row.id, row.data);
    });
  }

  async create(view: TView): Promise<void> {
    const query = `
      INSERT INTO ${this.tableName} (id,data)
      VALUES ($1,$2::jsonb);
      `;

    const replacer = (_, value) => {
      if (value instanceof Set) {
        return {
          $type: 'set',
          data: Array.from(value),
        };
      }

      return value;
    };

    const reviver = (_, value) => {
      const test = value as { $type: string; data: unknown[] };

      if (test?.$type === 'set') {
        return new Set(test.data);
      }

      return test;
    };

    // TODO can we move this into our low-level utils lib?
    const dto = JSON.parse(
      JSON.stringify(view, replacer),
      reviver,
    ) as PostgresViewDocument<TView>['data'];

    delete dto['id'];

    await this.pool.query(query, [view.id, dto]).catch((e) => {
      /**
       * This should land in a dead-letter-queue if it happens repeatedly.
       */
      throw e;
    });
  }

  // TODO rename this update? mergeUpdate?
  async upsert(
    delta: DeepPartial<TView> & UniquelyIdentifiable,
  ): Promise<void> {
    const query = `
      UPDATE ${this.tableName}
      SET data = data || $1::jsonb
      WHERE id = $2;
    `;

    await this.pool.query(query, [JSON.stringify(delta), delta.id]);
  }

  async append<V>(
    { id }: UniquelyIdentifiable,
    { path, valuesToAppend }: { path: string[]; valuesToAppend: V[] },
  ): Promise<void> {
    const query = `
      UPDATE ${this.tableName}
      SET data = jsonb_set(
        COALESCE(data, '{}'::jsonb),
        $1::text[],
        CASE
          WHEN jsonb_typeof(data #> $1::text[]) = 'array'
            THEN (data #> $1::text[]) || $2::jsonb
          ELSE $2::jsonb
        END,
        true -- create the property if missing
      )
      WHERE id = $3;
    `;

    await this.pool.query(query, [path, JSON.stringify(valuesToAppend), id]);

    // TODO publish to client updates channel
  }

  delete(_identifiablePartial: UniquelyIdentifiable): Promise<void> {
    throw new Error('Method not implemented.');
  }

  remove(
    _identifiablePartial: UniquelyIdentifiable,
    _paths: string[][],
  ): Promise<void> {
    throw new Error('Method not implemented.');
  }

  async replace(
    { id }: UniquelyIdentifiable,
    { path, newValue }: { path: string[]; newValue: unknown },
  ): Promise<void> {
    const query = `
    UPDATE ${this.tableName}
    SET data = jsonb_set(data,$1, $2::jsonb,false)
    WHERE id = $3;
    `;

    await this.pool.query(query, [path, JSON.stringify(newValue), id]);

    const jsonPatch: ReplaceOperation = {
      op: 'replace',
      path: `/${path.join('/')}`,
      value: newValue,
    };

    this.updateNotificationService.publish(`${this.tableName}/${id}`, {
      updates: [jsonPatch],
    });
  }

  private async clear() {
    const query = `
    TRUNCATE TABLE ${this.tableName};
    `;

    await this.pool.query(query);
  }

  private buildViewFromDoc(id: string, doc: object): TView {
    Object.assign(doc, { id });

    return new this.ViewModelCtor(doc); // plainToInstance(this.ViewModelCtor, doc);
  }
}
