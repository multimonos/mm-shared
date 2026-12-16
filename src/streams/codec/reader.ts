import {
    type CodecLayout,
    Config,
    Format,
    HEADER_BYTES,
    type ScalarMax
} from "./codec";
import {
    snorm,
    unorm
} from "./mapping";

/** Glossary -> see README.md */

/** format is undefined while the reader is empty */
type ReaderLayout = CodecLayout & {
    stride: number,
    width: number,
    max: number
}

export interface CodecReader {
    // getters
    buf: Uint8Array;
    format: string; // 'UNKNOWN' while the reader is empty
    layout: ReaderLayout;
    max: ScalarMax;
    stride: number;
    width: number;

    // reading
    unpack: ( bytes: Uint8Array ) => Uint8Array | null;
    dim: number;
    nth: ( index: number ) => number,
    read: ( bytes: Uint8Array, start: number ) => number;

    // un-mapping
    unorm: ( v: number ) => number;
    snorm: ( v: number ) => number;

    log: () => void;
    destroy: () => void;
}

export function createCodecReader() {
    // initial state
    const emptyBuf = new Uint8Array( 0 )
    const emptyView = new DataView( emptyBuf.buffer )

    // scavengers
    let buf: Uint8Array = emptyBuf
    let view: DataView = emptyView
    const layout: ReaderLayout = {
        format: undefined,
        stride: 0,
        width: 0,
        max: 0
    }

    // Display only, 'UNKNOWN' isn't a Format
    const formatName = () => layout.format === undefined ? 'UNKNOWN' : Format[layout.format]

    // revert back to the initial state
    const clear = () => {
        buf = emptyBuf
        view = emptyView
        layout.format = undefined
        layout.stride = 0
        layout.width = 0
        layout.max = 0
    }

    return {
        get buf() { return buf },
        get format() { return formatName() },
        get layout() { return layout; },
        get max() { return layout.max },
        get stride() { return layout.stride },
        get width() { return layout.width },

        /**
         * Fills the reader from a packet. The reader describes the last packet you gave it, and is empty if that one
         * couldn't be read. Check either,
         * : the result ... null = couldn't be read
         * : dim ... 0 = nothing to read, or compare it to the size you expect
         */
        unpack: ( bytes: Uint8Array ) => {
            // the reader describes the last packet you gave it. If that
            // packet couldn't be read, it's empty.
            clear() // reset to a known state

            // bad
            if ( bytes.byteLength < HEADER_BYTES ) return null;

            // unknown format
            const conf = Config[bytes[1] as Format]
            if ( ! conf ) return null;

            // update buffer layout
            layout.format = bytes[1] as Format
            layout.stride = conf.stride
            layout.width = conf.width
            layout.max = conf.max

            // create a view
            view = new DataView( bytes.buffer, bytes.byteOffset + HEADER_BYTES, bytes.byteLength - HEADER_BYTES )

            // zero copy not zero alloc
            buf = bytes.subarray( HEADER_BYTES )

            return buf
        },

        /** unsigned normalization ... x : [0, range] -> [0.0, 1.0] */
        unorm: ( v: number ) => {
            return unorm( v, layout.max )
        },

        /** signed normalization ... x : [0, range] -> [-1.0, 1.0] */
        snorm: ( v: number ) => {
            return snorm( v, layout.max )
        },

        /** components in the packet's vector ( payload bytes / width ); @see glossary */
        get dim() {
            return layout.width ? buf.length / layout.width : 0
        },

        /** the nth component, raw ( 0 … max ) */
        nth: ( index: number ) => {
            // access simplified via the data view scavenger
            if ( ! layout.width ) return 0;

            const offset = index * layout.width

            if ( layout.width === 1 ) {
                return view.getUint8( offset )
            }

            if ( layout.width === 2 ) {
                return view.getUint16( offset, true ) // little endian
            }

            return 0
        },

        /** low level reader for unpacked data */
        read: ( bytes: Uint8Array, start: number ) => {
            return readBytes( bytes, start, layout.width )
        },

        /** dump basic reader data */
        log: () => {
            console.log( 'CodecReader:', {
                format: formatName(),
                layout,
            } )
        },

        destroy: () => {
            clear() // let go of the last packet
        }

    } as CodecReader
}


/** Reads [start, start + byteCount] bytes from a Uint8Array  */
export function readBytes( bytes: Uint8Array, start: number, byteCount: number ): number {
    const byteOffset = byteCount - 1 // should be on the layout ( pre-calc )
    const shift = byteOffset * 8 // should be on the layout ( pre-calc )
    const high = bytes[start + byteOffset] ?? 0
    const low = bytes[start] ?? 0
    return ((high << shift) | low) >>> 0
}
