import { DeepPartial } from '../data-types';

// TODO Introduce a `QueryBuilder` api for building complex queries

// 2. Resolves the exact return type, preserving `| undefined` if any step was optional
export type PathValue<T, P extends string> = T extends null | undefined
  ? PathValue<NonNullable<T>, P> | undefined
  : P extends `${infer Key}.${infer Rest}`
    ? Key extends keyof T
      ? PathValue<T[Key], Rest>
      : Key extends `${number}`
        ? T extends readonly (infer U)[]
          ? PathValue<U, Rest> | undefined // Array index lookup can be out-of-bounds
          : never
        : never
    : P extends keyof T
      ? T[P]
      : P extends `${number}`
        ? T extends readonly (infer U)[]
          ? U | undefined
          : never
        : never;

export interface UniquelyIdentifiable {
  id: string;
}

export interface IQueryRepository<
  TView extends UniquelyIdentifiable = UniquelyIdentifiable,
> {
  fetchById(hasId: UniquelyIdentifiable): Promise<TView | null>;

  // TODO filters, user in, count, page, etc. out
  fetchMany(): Promise<TView[]>;

  /**
   * Creates a new view document in the database.
   * @param view the view to create
   */
  create(view: TView): Promise<void>;

  // How do we handle arrays here?
  // i.e. the ID is required so we know which document (row) to update.
  /**
   * Merges new data into an existing view document.
   * @param delta a partial with all properties to merge into the existing view document.
   */
  upsert(delta: DeepPartial<TView> & UniquelyIdentifiable): Promise<void>;

  append<V>(
    identifiablePartial: UniquelyIdentifiable,
    updates: { path: string[]; valuesToAppend: V[] },
  ): Promise<void>;

  /**
   * This is a hard delete from the point of the view of the query database, although the transaction history
   * is still preserved in the event store.
   *
   * @param identifiablePartial identifies the document that is being completely deleted
   */
  delete(identifiablePartial: UniquelyIdentifiable): Promise<void>;

  /**
   * Unlike `delete`, this method only removes nested properties (possibly array elements or properties thereon) from a document in the database.
   *
   * @param identifiablePartial identifies the document that is subject of the property removal
   * @param paths a list specifying each path to a property to be removed a dot separated path with bracketed indices for specific array elements
   */
  remove(
    identifiablePartial: UniquelyIdentifiable,
    paths: string[][],
  ): Promise<void>;

  replace(
    identifiablePartial: UniquelyIdentifiable,
    pathsAndReplacement: { path: string[]; newValue: unknown },
  ): Promise<void>;
}
