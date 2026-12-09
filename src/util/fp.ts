/**
 * The `key` value of each item in `list` that passes `cond`, in list order.
 * A Record is read as its values ( insertion order ).
 * `T` is inferred from `list` only, so `cond` may take a wider shape ( eg. hasTags' `{ tags }` ).
 *
 * eg. pluckWhere( 'id', hasTags( Tag.Consumer ), sketches )
 */
export function pluckWhere<T, K extends keyof T>(
    key: K,
    cond: ( item: NoInfer<T> ) => boolean,
    list: T[] | Record<string, T>,
): T[K][] {
    const items = Array.isArray( list ) ? list : Object.values( list )
    return items.filter( cond ).map( item => item[key] )
}
