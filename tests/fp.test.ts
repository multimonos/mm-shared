import { describe, expect, test } from 'vitest'
import { pluckWhere } from '../src/util/fp'

type Item = { id: string, tags: string[], n: number }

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

    test( 'returns an empty list when nothing matches', () => {
        expect( pluckWhere( 'id', () => false, [ a, b, c ] ) ).toEqual( [] )
        expect( pluckWhere( 'id', hasX, [] ) ).toEqual( [] )
    } )
} )
