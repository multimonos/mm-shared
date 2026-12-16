import { type CodecData, Config, Format, pack, type ScalarMax } from "./codec";
import { quant16, quant8, squant16, squant8 } from "./mapping";

/** Glossary -> see README.md */

export interface CodecWriter {
    // getters
    buf: CodecData;
    format: string;
    max: ScalarMax;
    dim: number; // components in the packet's vector; @see glossary

    // other
    initBuffer: ( dim: number ) => void;
    pack: () => Uint8Array;
    quant: ( v: number ) => number;
    squant: ( v: number ) => number;

    destroy: () => void;
}

export type CodecWriterOptions = {
    dim?: number; // components in the packet's vector; @see glossary
}

export function createCodecWriter(
    format: Format,
    options: CodecWriterOptions = {
        dim: 0
    } ): CodecWriter {

    // resolve config
    const conf = Config[format]
    if ( ! conf ) throw new Error( `CodecFormat not found '${ format }'` )

    // state
    let { dim = 0 } = options
    let buf: CodecData = new conf.ctor( dim )

    // console.log( 'format:', Format[format] )

    // U8
    const u8Writer: CodecWriter = {
        get buf() { return buf },
        get dim() { return dim },
        get max() { return conf.max},
        get format() { return Format[format] },

        initBuffer( n: number ) {
            dim = n
            buf = new Uint8Array( n )
        },

        /** unsigned quantization ... x : [0.0, 1.0] -> [0, range] */
        quant: quant8,

        /** signed quantization ... x : [-1.0, 1.0] -> [0, range] */
        squant: squant8,

        pack: () => {
            return pack( format, buf )
        },

        destroy:()=>{
            // nothing to release: the buffer is the writer's own, and pack() copies it
        }

    } as CodecWriter

    // U16
    const u16Writer = {
        get buf() { return buf },
        get dim() { return dim },
        get max() { return conf.max },
        get format() { return Format[format] },

        initBuffer( n: number ) {
            dim = n
            buf = new Uint16Array( n )
        },

        quant: quant16,
        squant: squant16,

        pack: () => {
            return pack( format, buf )
        },

        destroy:()=>{
            // nothing to release: the buffer is the writer's own, and pack() copies it
        }
    } as CodecWriter

    // Return the api
    return conf.ctor === Uint8Array
        ? u8Writer
        : u16Writer
}
