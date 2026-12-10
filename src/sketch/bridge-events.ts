import { createEventBus, type EventBus, type EventBusEventMap, type EventBusOptions } from "../util/event-bus";

/** Bridge event names ( trx <-> sketch ). Each event takes zero or one payload object. */
export const BridgeEvent = {
    /** sketch -> trx : ready */
    Loaded: 'sketch:loaded',

    /** trx -> sketch : consumer ctrl */
    ConsumerStart: 'consumer:start',
    ConsumerPause: 'consumer:pause',

    /** trx -> sketch : generator ctrl */
    GeneratorStart: 'generator:start',
    GeneratorPause: 'generator:pause',

    /** trx -> sketch: a param control changed ... used in place of a peerjs data send to localize param changes between trx and sketch */
    ParamChange: 'param:change',
} as const

/** Payload of BridgeEvent.ParamChange */
export type ParamChange = { id: string, value: number }

export interface BridgeEvents extends EventBusEventMap {
    [BridgeEvent.Loaded]: () => void
    [BridgeEvent.ConsumerStart]: () => void
    [BridgeEvent.ConsumerPause]: () => void
    [BridgeEvent.GeneratorStart]: () => void
    [BridgeEvent.GeneratorPause]: () => void
    [BridgeEvent.ParamChange]: ( e: ParamChange ) => void
}

/** The trx <-> sketch bus */
export type EventBridge = EventBus<BridgeEvents>

export const createEventBridge = ( options: Partial<EventBusOptions> = {} ): EventBridge =>
    createEventBus<BridgeEvents>( options )
