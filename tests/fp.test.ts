import { describe, expect, test } from 'vitest'
import { pluckWhere } from '../src/util/fp'

type Item = { id: string, tags: string[], n: number }

/** A named Record alias, like mm-trx's SketchCatalog. Must stay at module level: that's what triggers the inference bug. */
type Catalog = Record<string, Item>

const a: Item = { id: 'a', tags: [ 'x', 'y' ], n: 1 }
const b: Item = { id: 'b', tags: [ 'y' ], n: 2 }
const c: Item = { id: 'c', tags: [ 'x' ], n: 3 }

const hasX = ( item: Item ) => item.tags.includes( 'x' )

describe( 'pluckWhere', () => {
    test( 'plucks the key of the matching items of an array, in order', () => {
        expect( pluckWhere( 'id', hasX, [ a, b, c ] ) ).toEqual( [ 'a', 'c' ] )
    } )

    test( 'reads a Record as its values, in insertion order', () => {
        expect( pluckWhere( 'id', hasX, { c, b, a } ) ).toEqual( [ 'c', 'a' ] )
    } )

    test( 'plucks any key', () => {
        expect( pluckWhere( 'n', hasX, [ a, b, c ] ) ).toEqual( [ 1, 3 ] )
    } )

    test( 'cond may accept a wider shape than the items ( T comes from the list )', () => {
        // A named Record alias ( Catalog, above ) plus a cond typed on a wider shape. Without NoInfer on cond, T is
        // inferred as { tags } and 'id' is rejected ( TS2345 ). This is a type-level guard: tsc fails here.
        const catalog: Catalog = { a, b, c }
        const hasTag = ( tag: string ) => ( item: { tags: string[] } ) => item.tags.includes( tag )
        const ids: string[] = pluckWhere( 'id', hasTag( 'x' ), catalog )
        expect( ids ).toEqual( [ 'a', 'c' ] )
    } )

    test( 'returns an empty list when nothing matches', () => {
        expect( pluckWhere( 'id', () => false, [ a, b, c ] ) ).toEqual( [] )
        expect( pluckWhere( 'id', hasX, [] ) ).toEqual( [] )
    } )
} )
