// Helper to prevent infinite recursion on deeply nested/circular types
type Prev = [never, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

// Types that shouldn't be traversed as plain objects
type Primitive = string | number | boolean | bigint | symbol | undefined | null;
// eslint-disable-next-line @typescript-eslint/no-unsafe-function-type
type BuiltIn = Date | RegExp | Function | Error | Map<any, any> | Set<any>;

// Helper to handle array/tuple bracket paths (e.g., "[0]" or "[0].name")
type ArrayBracketPath<
  T extends readonly any[],
  D extends number,
> = number extends T['length']
  ? T extends readonly (infer U)[]
    ? NonNullable<U> extends Primitive | BuiltIn
      ? `[${number}]`
      : `[${number}]` | `[${number}].${Path<NonNullable<U>, Prev[D]>}`
    : never
  : {
      [K in keyof T & `${number}`]: NonNullable<T[K]> extends
        Primitive | BuiltIn
        ? `[${K}]`
        : `[${K}]` | `[${K}].${Path<NonNullable<T[K]>, Prev[D]>}`;
    }[keyof T & `${number}`];

/**
 * We aren't using this because:
 * 1. there were apparent performance issues on our first attempt
 * 2. we are using `string[]` not `{.,.,.,.}` as the former is already supported by
 * `pg` and the latter is an implementation detail thereof.
 */
// 1. Generates all valid paths (both whole arrays and bracket-indexed elements)
export type Path<T, D extends number = 5> = [D] extends [never]
  ? never
  : T extends Primitive | BuiltIn
    ? never
    : T extends readonly any[]
      ? ArrayBracketPath<T, D>
      : {
          [K in keyof T & (string | number)]: NonNullable<T[K]> extends
            Primitive | BuiltIn
            ? `${K}`
            : NonNullable<T[K]> extends readonly any[]
              ? `${K}` | `${K}${ArrayBracketPath<NonNullable<T[K]>, D>}`
              : `${K}` | `${K}.${Path<NonNullable<T[K]>, Prev[D]>}`;
        }[keyof T & (string | number)];
