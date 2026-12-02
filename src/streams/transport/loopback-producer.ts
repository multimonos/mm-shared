import type { DataBroker } from "../broker";
import type { DataProducer } from "../producer";

export function createLoopbackProducer( broker: DataBroker ): DataProducer {
    return {

        type: 'loopback-producer',

        push( data ) {
            broker.push( data )
        },

        sendData( bytes: Uint8Array ) {
            broker.sendData( bytes )
        },

        sendMeta( meta: Record<string, unknown> ) {
            broker.sendMeta( meta )
        }
    }
}