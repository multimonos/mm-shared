

export type EventBusOptions = {
    debug?: boolean
}

/** A generic event map that should be refined when factory called */
export type EventBusEventMap = Record<string, ( ...args: any[] ) => void>;

/** A map of event -> handler, for onEach(). */
export type EventBusHandlers<T extends EventBusEventMap> = Partial<{ [K in keyof T]: T[K] }>;

export interface EventBus<T extends EventBusEventMap> {
    on<K extends keyof T>( event: K, fn: T[K] ): () => void;
    emit<K extends keyof T>( event: K, ...args: Parameters<T[K]> ): void;
    destroy(): void;
}

/**
 * Add a listener per entry of the map. Returns one destroy fn for all of them.
 * Only uses bus.on( event, fn ), so it works with any bus version: sketches bundle this helper, while the bus they get
 * comes from the host app ( mm-trx ), which may be older.
 */
export function onEach<T extends EventBusEventMap>( bus: EventBus<T>, handlers: EventBusHandlers<T> ): () => void {
    const destroyers = ( Object.keys( handlers ) as Array<keyof T> )
        .map( event => bus.on( event, handlers[event] as T[keyof T] ) )

    return () => destroyers.forEach( destroy => destroy() )
}

export function createEventBus<T extends EventBusEventMap>(
    options: Partial<EventBusOptions> = {}
): EventBus<T> {

    const {
        debug = false
    } = options

    const log = ( ...args: any ) => debug && console.log( 'event-bus:', ...args )

    // internal api is "loosely" typed, but, public api is not
    let listeners: { [event: string]: Array<( ...args: any[] ) => void> } = {}

    function on<K extends keyof T>( event: K, fn: T[K] ) {
        const eventId = event as string

        if ( ! listeners[eventId] ) {
            listeners[eventId] = []
        }

        listeners[eventId].push( fn as ( ...args: any[] ) => void )

        // unsub
        return () => {
            if ( ! listeners[eventId] ) return;

            listeners[eventId] = listeners[eventId].filter(
                listener => listener !== fn
            )
        }
    }

    function emit<K extends keyof T>( event: K, ...args: Parameters<T[K]> ) {
        log( 'emit', event )
        const eventId = event as string
        listeners[eventId]?.forEach( fn => fn( ...args ) )
    }

    function destroy() {
        listeners = {}
    }

    return {
        on,
        emit,
        destroy,
    }
}