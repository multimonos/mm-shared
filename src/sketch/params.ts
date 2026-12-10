import type { EventBus } from "../util/event-bus";
import { BridgeEvent, type BridgeEvents } from "./bridge-events";
import type { SketchParams } from "./meta";

/**
 * A sketch's live param values ( eg. `values.rate` ), kept up to date from the app's param controls.
 * - starts from each param's `value` in meta.params
 * - listens on the bridge for BridgeEvent.ParamChange, ignores ids not declared in `params`
 * - `onChange` runs on the slider's input event ( outside p5's draw ), so only set a flag there
 * - call `destroy()` in p.destroy
 */
export function useParams(
    params: SketchParams,
    bridge: EventBus<BridgeEvents>,
    onChange?: ( id: string, value: number ) => void,
) {
    const values: Record<string, number> = Object.fromEntries(
        Object.values( params ).map( p => [ p.id, p.value ] )
    )

    const destroy = bridge.on( BridgeEvent.ParamChange, ( { id, value } ) => {
        if ( ! ( id in values ) ) return;
        values[id] = value
        onChange?.( id, value )
    } )

    return { values, destroy }
}
