import { assert, describe, it } from 'vitest'
import { CodecLayout, Format, pack, unpack } from '../src/streams/codec/codec'
import { decode, decodeU16 } from "../src/streams/codec/decode";
import { type CodecReader, createCodecReader } from "../src/streams/codec/reader";
import { createCodecWriter } from "../src/streams/codec/writer";

describe.only( 'Codec', () => {

    it( 'should round-trip U16 data correctly', () => {
        // 6 u16 components * 2 bytes = 12 bytes
        const input = new Uint16Array( [ 1000, 2000, 3000, 4000, 5000, 6000 ] )
        const format = Format.u16vec

        const packed = pack( format, input )

        // Header assertions (Manual byte checks)
        assert.equal( packed[0], 1, 'Version should be 1' )
        assert.equal( packed[1], format, 'Format byte should match enum' )
        assert.equal( packed[2], 2, 'Stride should be 2 bytes for U16' )
        assert.equal( packed.byteLength, 16, 'Total length should be 4 (header) + 12 (data)' )

        // Unpack and Verify
        const um: CodecLayout = {}
        const bytes = unpack( packed, um )

        assert.isNotNull( bytes, 'Unpack should return a result object' )

        if ( bytes ) {
            assert.strictEqual( um.format, format )
            assert.strictEqual( um.stride, 2 )

            // Validate data integrity without a full copy
            const output = new Uint16Array(
                bytes.buffer,
                bytes.byteOffset,
                bytes.byteLength / 2
            )

            assert.deepEqual( Array.from( output ), [ 1000, 2000, 3000, 4000, 5000, 6000 ] )
        }
    } )

    it( 'should handle small Raw_U8 data', () => {
        const input = new Uint8Array( [ 255, 128, 0 ] )
        const packed = pack( Format.u8vec, input )
        const um: CodecLayout = {}
        const bytes = unpack( packed, um )

        assert.isNotNull( bytes )
        assert.strictEqual( um.stride, 1 )
        assert.deepEqual( Array.from( bytes ), [ 255, 128, 0 ] )
    } )

    it( 'should return null for buffers smaller than header size', () => {
        const tiny = new Uint8Array( [ 0, 1, 2 ] )
        assert.isNull( unpack( tiny ) )
    } )

    // 0xff used to be Format.unknown, and passed as a real format
    it.each( [ 0x0, 0x7, 0xff ] )( 'should return null for an unrecognised format byte ( %i )', ( format ) => {
        const packed = pack( Format.u8vec, new Uint8Array( [ 1, 2 ] ) )
        packed[1] = format
        assert.isNull( unpack( packed ) )
        assert.isNull( decode( packed ) )
    } )

    it( 'should throw when creating a writer for an unrecognised format', () => {
        assert.throws( () => createCodecWriter( 0xff as Format ), 'CodecFormat not found' )
    } )

    describe( 'Reader', () => {

        const good = pack( Format.u16vec, new Uint16Array( [ 1000, 2000 ] ) )
        const badFormat = good.slice()
        badFormat[1] = 0xff
        const tooShort = new Uint8Array( [ 0, 1, 2 ] )

        const assertEmpty = ( reader: CodecReader ) => {
            assert.strictEqual( reader.dim, 0 )
            assert.strictEqual( reader.nth( 0 ), 0 )
            assert.strictEqual( reader.buf.length, 0 )
            assert.strictEqual( reader.width, 0 )
            assert.strictEqual( reader.format, 'UNKNOWN' )
        }

        it( 'should be empty before the first packet', () => {
            assertEmpty( createCodecReader() )
        } )

        it( 'should be empty after destroy', () => {
            const reader = createCodecReader()
            reader.unpack( good )
            reader.destroy()
            assertEmpty( reader )
        } )

        it.each( [
            [ 'unrecognised format', badFormat ],
            [ 'too short', tooShort ],
        ] )( 'should not keep the last packet after a bad one ( %s )', ( _, bad ) => {
            const reader = createCodecReader()

            reader.unpack( good )
            assert.strictEqual( reader.dim, 2 )
            assert.strictEqual( reader.format, 'u16vec' )

            assert.isNull( reader.unpack( bad ) )
            assertEmpty( reader )

            // and it recovers
            reader.unpack( good )
            assert.strictEqual( reader.dim, 2 )
            assert.strictEqual( reader.nth( 1 ), 2000 )
        } )
    } )


    describe( 'Usage', () => {

        const vals = [ 1, 11, 2, 22, 3, 33 ]

        const v2 = [
            [ 1, 11 ],
            [ 2, 22 ],
            [ 3, 33 ],
        ]

        const v3 = [
            [ 1, 11, 2 ],
            [ 22, 3, 33 ],
        ]

        // the consumer knows the shape ( pairs / triples ) and steps by it; the format only gives width + max

        it( 'u8 pairs', () => {
            const packed = pack( Format.u8vec, new Uint8Array( vals ) )

            const lay: CodecLayout = {}
            const bytes = unpack( packed, lay )
            assert.strictEqual( lay.stride, 1 )
            assert.isNotNull( bytes )

            let n = 0;
            for ( let i = 0; i < bytes.length; i += 2 ) {
                const vec2 = bytes.subarray( i, i + 2 )
                const [ x, y ] = vec2
                assert.deepEqual( v2[n], [ x, y ] )
                n++
            }
        } )

        it( 'u8 pairs ( with decode )', () => {
            const packed = pack( Format.u8vec, new Uint8Array( vals ) )

            const lay: CodecLayout = {}
            const data = decode<Uint8Array>( packed, lay )

            assert.strictEqual( lay.stride, 1 )
            assert.isNotNull( data )

            let n = 0;
            for ( let i = 0; i < data.length; i += 2 ) {
                const vec2 = data.subarray( i, i + 2 )
                const [ x, y ] = vec2
                assert.deepEqual( v2[n], [ x, y ] )
                n++
            }
        } )

        it( 'u16 pairs', () => {
            const packed = pack( Format.u16vec, new Uint16Array( vals ) )

            const lay: CodecLayout = {}
            const data = decodeU16( packed, lay )
            assert.isNotNull( data )

            let n = 0;
            for ( let i = 0; i < data.length; i += 2 ) {
                const x = data[i]
                const y = data[i + 1]
                assert.deepEqual( v2[n], [ x, y ] )
                n++
            }
        } )

        it( 'u16 pairs ( generic )', () => {
            const packed = pack( Format.u16vec, new Uint16Array( vals ) )

            const lay: CodecLayout = {}
            const data = decode<Uint16Array>( packed, lay )
            assert.isNotNull( data )

            let n = 0;
            for ( let i = 0; i < data.length; i += 2 ) {
                const x = data[i]
                const y = data[i + 1]
                assert.deepEqual( v2[n], [ x, y ] )
                n++
            }
        } )

        it( 'u16 triples ( generic )', () => {
            const packed = pack( Format.u16vec, new Uint16Array( vals ) )

            const lay: CodecLayout = {}
            const data = decode<Uint16Array>( packed, lay )
            assert.isNotNull( data )

            let n = 0;
            for ( let i = 0; i < data.length; i += 3 ) {
                const x = data[i]
                const y = data[i + 1]
                const z = data[i + 2]
                assert.deepEqual( v3[n], [ x, y, z ] )
                n++
            }
        } )

    } )
} )
