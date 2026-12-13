import type { P5 } from "../p5-extended";
import { BridgeEvent } from "./bridge-events";
import type { TransceiverSketchContext } from "./context";

/**
 * A sketch's contract with mm-trx, added to a plain p5 sketch:
 * - setup: the sketch's own first ( awaited ), then BridgeEvent.Loaded
 *
 * Playback is on the context ( ctx.playback.playing ), read live from the transceiver.
 */
export const withTransceiver = ( sketch: ( p: P5 ) => void, ctx: TransceiverSketchContext ) =>
    ( p: P5 ) => {
        // Not needed: playback comes live from the transceiver ( ctx.playback.playing ), so a local copy kept in step
        // by events would be redundant and could drift. Kept for reference, eg. if a sketch ever needs Start / Pause
        // callbacks ( separate generator / consumer control ).
        // let playing = false
        // const cleanup = ctx.bridge.onEach( {
        //     [BridgeEvent.Start]: () => playing = true,
        //     [BridgeEvent.Pause]: () => playing = false,
        // } )

        sketch( p ) // defines p.setup / p.draw / p.destroy

        const setup = p.setup
        p.setup = async () => {
            await setup?.()
            ctx.bridge.emit( BridgeEvent.Loaded, { id: ctx.meta.id } )
        }
    }
