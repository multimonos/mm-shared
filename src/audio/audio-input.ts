import {
    AudioContext,
    type IAnalyserNode,
    type IAudioContext,
    type IMediaStreamAudioSourceNode
} from "standardized-audio-context";

/** DOMException name thrown by start() when the AudioContext won't resume ( iOS: needs a user gesture ). */
export const AudioResumeBlocked = 'AudioResumeBlocked'

/** How long start() waits for ctx.resume() before reporting AudioResumeBlocked. */
const RESUME_TIMEOUT_MS = 1500

/** The raw AudioContext state. Includes Safari's 'interrupted' ( calls, Siri, lock, backgrounding ), which the
 * standardized-audio-context types leave out. */
export type AudioInputCtxState = 'running' | 'suspended' | 'closed' | 'interrupted'

/** A snapshot of the input, for debugging and liveness checks. */
export interface AudioInputHealth {
    ctx: AudioInputCtxState | null
    track: MediaStreamTrackState | null
    muted: boolean
    label: string
}

/** Why the input stopped delivering audio. */
export type AudioInputLostReason = 'track:ended' | 'track:muted' | 'ctx:interrupted' | 'ctx:closed'

export interface AudioStartOptions {
    /** Resume the AudioContext ( default true ). false = open / reopen the mic only, eg. to stay muted. */
    resume?: boolean
}

export interface AudioInputApi {
    readonly ctx: IAudioContext | null;
    /** One analyser per AudioContext: it survives a mic reopen, so sketch settings ( fftSize, smoothing ) stay. */
    readonly analyser: IAnalyserNode<IAudioContext> | null;
    readonly health: AudioInputHealth;
    /** The mic track is open, live and not muted. The context may be suspended ( ie. paused ), see isMicOn. */
    readonly isLive: boolean;
    /** Idempotent. Resumes the context and ( re )opens the mic when its track isn't live ( ended / muted ). */
    start: ( opts?: AudioStartOptions ) => Promise<{ ctx: IAudioContext, analyser: IAnalyserNode<IAudioContext> }>
    stop: () => Promise<void>
    /** Fires when the input stops delivering audio. Returns an unsubscribe. */
    onLost: ( cb: ( reason: AudioInputLostReason ) => void ) => () => void
}

declare global {
    interface Window {
        mmAudioInput?: AudioInputApi
    }
}

export function createAudioInput( fftSize = 1024 ) {

    // no window
    if ( typeof window === 'undefined' ) return;
    // already created
    if ( window.mmAudioInput ) return;

    let ctx: IAudioContext | null = null
    let analyser: IAnalyserNode<IAudioContext> | null = null
    let stream: MediaStream | null = null
    let track: MediaStreamTrack | null = null
    let source: IMediaStreamAudioSourceNode<IAudioContext> | null = null // mic stream -> analyser

    const lostListeners = new Set<( reason: AudioInputLostReason ) => void>()

    function health(): AudioInputHealth {
        return {
            ctx: ctxState( ctx ),
            track: track?.readyState ?? null,
            muted: track?.muted ?? false,
            label: track?.label ?? '',
        }
    }

    function log( event: string ) {
        console.info( '[mic]', new Date().toISOString().slice( 11, 23 ), event, health() )
    }

    function lost( reason: AudioInputLostReason ) {
        log( reason )
        lostListeners.forEach( cb => cb( reason ) )
    }

    /** The raw context state, including Safari's 'interrupted' ( see AudioInputCtxState ). */
    function ctxState( c: IAudioContext | null ): AudioInputCtxState | null {
        return c ? (c as unknown as { state: AudioInputCtxState }).state : null
    }

    /** Live = the stream is active and its track is live and not muted ( a muted track still counts as active, but feeds zeros ). */
    function isStreamLive(): boolean {
        const t = stream?.getAudioTracks()[0]
        return Boolean( stream?.active && t && t.readyState === 'live' && ! t.muted )
    }

    // Listeners ( named, so they can be detached )
    function onTrackEnded() {
        lost( 'track:ended' )
    }

    function onTrackMute() {
        lost( 'track:muted' )
    }

    function onTrackUnmute() {
        log( 'track:unmuted' )
    }

    function onCtxStateChange() {
        const s = ctxState( ctx )
        if ( s === 'interrupted' || s === 'closed' ) {
            lost( `ctx:${ s }` )
        } else {
            log( `ctx:${ s }` )
        }
    }

    /** One context + analyser. Rebuilt only when the context is closed. */
    function ensureContext(): IAudioContext {
        if ( ctx && ctxState( ctx ) !== 'closed' ) {
            return ctx
        }

        // context state === 'closed'

        if ( ctx ) {
            ctx.removeEventListener( 'statechange', onCtxStateChange )
            closeStream()
        }

        ctx = new AudioContext()
        ctx.addEventListener( 'statechange', onCtxStateChange )
        analyser = ctx.createAnalyser()
        analyser.fftSize = fftSize
        return ctx
    }

    async function resume( c: IAudioContext ) {
        if ( ctxState( c ) === 'running' ) return

        let timer: ReturnType<typeof setTimeout> | undefined
        await Promise.race( [
            c.resume().catch( console.warn ),
            new Promise<void>( resolve => timer = setTimeout( resolve, RESUME_TIMEOUT_MS ) ),
        ] )
        clearTimeout( timer )

        if ( ctxState( c ) !== 'running' ) {
            log( 'resume:blocked' )
            throw new DOMException( 'AudioContext could not resume ( needs a user gesture )', AudioResumeBlocked )
        }
    }

    function closeStream() {
        if ( track ) {
            track.removeEventListener( 'ended', onTrackEnded )
            track.removeEventListener( 'mute', onTrackMute )
            track.removeEventListener( 'unmute', onTrackUnmute )
            track = null
        }
        if ( stream ) {
            stream.getTracks().forEach( t => t.stop() )
            stream = null
        }
        if ( source ) {
            source.disconnect()
            source = null
        }
    }

    async function openStream( c: IAudioContext ) {
        const reopen = stream !== null
        closeStream()

        stream = await navigator.mediaDevices.getUserMedia( { audio: true } )
        source = c.createMediaStreamSource( stream )
        source.connect( analyser! )

        track = stream.getAudioTracks()[0] ?? null
        track?.addEventListener( 'ended', onTrackEnded )
        track?.addEventListener( 'mute', onTrackMute )
        track?.addEventListener( 'unmute', onTrackUnmute )

        log( reopen ? 'reopen' : 'open' )
    }

    const api: AudioInputApi = {
        get ctx() {return ctx},

        get analyser() {return analyser},

        get health() {return health()},

        get isLive() {return isStreamLive()},

        async start( { resume: shouldResume = true }: AudioStartOptions = {} ) {
            const c = ensureContext()

            if ( shouldResume ) {
                await resume( c )
            }

            if ( ! isStreamLive() ) {
                await openStream( c )
            }

            return {
                ctx: c,
                analyser: analyser as IAnalyserNode<IAudioContext>
            }
        },

        async stop() {
            closeStream()
            if ( ctx && ctxState( ctx ) !== 'closed' ) {
                await ctx.suspend()
            }
        },

        onLost( cb ) {
            lostListeners.add( cb )
            return () => {
                lostListeners.delete( cb )
            }
        },
    }

    // set it
    window.mmAudioInput = api
}

export function getAudioInput(): AudioInputApi {
    if ( typeof window === 'undefined' || ! window.mmAudioInput ) {
        throw new Error( 'mmAudioInput not initialized' )
    }
    return window.mmAudioInput
}

/** An AudioInputApi with a live analyser ( narrowed by isMicOn ). */
export type MicOnAudioInput = AudioInputApi & { readonly analyser: IAnalyserNode<IAudioContext> }

/** Mic on = the input has an analyser and its AudioContext is running ( mm-trx suspends it to mute ). For sketches.
 * A type guard: inside `if ( isMicOn( audio ) )`, audio.analyser is non-null. */
export function isMicOn( audio: AudioInputApi | null | undefined ): audio is MicOnAudioInput {
    return !! audio?.analyser && audio.ctx?.state === 'running'
}