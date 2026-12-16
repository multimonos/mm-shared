import { createEventBus, type EventBus, type EventBusEventMap, type EventBusOptions } from "../util/event-bus";
import type { SketchRole } from "./role";

/** Bridge event names ( trx <-> one sketch slot ). Each event takes zero or one payload object. */
export const BridgeEvent = {
    /** sketch -> trx : ready */
    Loaded: 'sketch:loaded',

    /** trx -> sketch : start over, the sketch decides what that means */
    Reset: 'sketch:reset',

    /** trx -> sketch: a param control changed ... used in place of a peerjs data send to localize param changes between trx and sketch */
    Param: 'sketch:param',

    /** trx -> consumer sketch : another generator was selected, the sketch decides what that means */
    GeneratorChanged: 'generator:changed',
} as const

/** Payload of BridgeEvent.Loaded : the sketch's own meta.id */
export type SketchLoaded = { id: string }

/** Payload of BridgeEvent.Param */
export type ParamChange = { id: string, value: number }

export interface BridgeEvents extends EventBusEventMap {
    [BridgeEvent.Loaded]: ( e: SketchLoaded ) => void
    [BridgeEvent.Reset]: () => void
    [BridgeEvent.Param]: ( e: ParamChange ) => void
    [BridgeEvent.GeneratorChanged]: () => void
}

/** The trx <-> sketch bus */
export type EventBridge = EventBus<BridgeEvents> & {
    /** Shorthand for on( BridgeEvent.Reset, fn ). Returns a cleanup fn, call it in p.destroy. */
    onReset( fn: BridgeEvents[typeof BridgeEvent.Reset] ): () => void
}

/** One bridge per sketch slot: the bus an event arrives on identifies the sketch */
export type EventBridges = Record<SketchRole, EventBridge>

export const createEventBridge = ( options: Partial<EventBusOptions> = {} ): EventBridge => {
    const bus = createEventBus<BridgeEvents>( options )

    return {
        ...bus,
        onReset: fn => bus.on( BridgeEvent.Reset, fn ),
    }
}
