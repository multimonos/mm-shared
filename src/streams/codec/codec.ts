/** Glossary -> see README.md */
export const VERSION = 1
export const HEADER_BYTES = 4 // 1 word
export const U8_MAX = 255 as const
export const U16_MAX = 65535 as const
export type ScalarMax = typeof U8_MAX | typeof U16_MAX


/** Types */
export type CodecData<T extends Uint8Array | Uint16Array = Uint8Array | Uint16Array> = T

export type CodecLayout = {
    format?: Format;
    stride?: number; // @see glossary
    width?: number; // @see glossary
    max?: number;
}

export enum Format {
    unknown = 0xff,

    u8vec = 0x1, // vector of N u8 scalar values
    u16vec = 0x2, // vector of N u16 scalar values

    audio_freq_u8 = 0x10, // vector of N db levels as u8
    audio_freq_u16 = 0x11, // vector of N db levels as u16

    audio_time_u8 = 0x20, // vector of N signed floats as u8
    audio_time_u16 = 0x21, // vector N signed floats as u16
}


/** Config / Registry */
export const Config: Record<Format, {
    format: Format; // Format: [<shape>_]<scalar-type>
    stride: number; // @see glossary
    width: number; // @see glossary
    max: ScalarMax;
    ctor: // Constructor : constructor used to store Format
        | typeof Uint8Array
        | typeof Uint16Array
}> = {
    [Format.unknown]: { format: Format.unknown, stride: 0, width: 0, ctor: null, max: null },
    [Format.u8vec]: { format: Format.u8vec, stride: 1, width: 1, ctor: Uint8Array, max: U8_MAX },
    [Format.u16vec]: { format: Format.u16vec, stride: 2, width: 2, ctor: Uint16Array, max: U16_MAX },
    [Format.audio_freq_u8]: { format: Format.audio_freq_u8, stride: 1, width: 1, ctor: Uint8Array, max: U8_MAX },
    [Format.audio_freq_u16]: { format: Format.audio_freq_u16, stride: 2, width: 2, ctor: Uint16Array, max: U16_MAX },
    [Format.audio_time_u8]: { format: Format.audio_time_u8, stride: 1, width: 1, ctor: Uint8Array, max: U8_MAX },
    [Format.audio_time_u16]: { format: Format.audio_time_u16, stride: 2, width: 2, ctor: Uint16Array, max: U16_MAX },
}


export function strideFor( format: Format ): number {
    return Config[format].stride || 1
}


/**
 * Packs an ArrayBufferView with 1-word header.
 *
 * CodecData -> Bytes
 */
export function pack( format: Format, data: CodecData ): Uint8Array {
    // allocate new memory to add header
    const bytes = new Uint8Array( HEADER_BYTES + data.byteLength )

    // define header
    bytes[0] = VERSION;
    bytes[1] = format
    bytes[2] = strideFor( format )
    bytes[3] = 0 // filler

    // copy the data into the packet using the header bytes as the offset
    bytes.set( new Uint8Array( data.buffer, data.byteOffset, data.byteLength ), HEADER_BYTES )

    return bytes
}


/**
 * Discards the header and returns a zero-copy subarray of the data
 *
 * Bytes -> Uint8Array
 *
 * NOTE always return uint8array
 */
export function unpack( bytes: Uint8Array, layout?: CodecLayout ): Uint8Array | null {
    if ( bytes.byteLength < HEADER_BYTES ) return null;

    const conf = Config[bytes[1] as Format]
    if ( ! conf ) return null;

    if ( layout ) {
        layout.format = bytes[1] as Format
        layout.stride = conf.stride
        layout.width = conf.width
        layout.max = conf.max
    }

    // zero copy not zero alloc
    return bytes.subarray( HEADER_BYTES )
}

