import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

const fakes = vi.hoisted( () => {

    class FakeTrack extends EventTarget {
        readyState: MediaStreamTrackState = 'live'
        muted = false
        label = 'fake mic'
        stop = vi.fn( () => {
            this.readyState = 'ended'
        } )
    }

    class FakeStream {
        constructor( public track: FakeTrack ) {}

        get active() {return this.track.readyState === 'live'}

        getAudioTracks() {return [ this.track ]}

        getTracks() {return [ this.track ]}
    }

    class FakeCtx extends EventTarget {
        static instances: FakeCtx[] = []
        static resumeBlocked = false

        state: string = 'suspended'
        sources: { connect: ReturnType<typeof vi.fn>, disconnect: ReturnType<typeof vi.fn> }[] = []

        constructor() {
            super()
            FakeCtx.instances.push( this )
        }

        resume = vi.fn( () => {
            if ( FakeCtx.resumeBlocked ) return new Promise<void>( () => {} ) // iOS without a gesture: never settles
            this.state = 'running'
            return Promise.resolve()
        } )

        suspend = vi.fn( async () => {
            this.state = 'suspended'
        } )

        createAnalyser() {
            return { fftSize: 2048 }
        }

        createMediaStreamSource() {
            const source = { connect: vi.fn(), disconnect: vi.fn() }
            this.sources.push( source )
            return source
        }

        /** Simulate a browser state change ( eg. iOS 'interrupted' ). */
        setState( state: string ) {
            this.state = state
            this.dispatchEvent( new Event( 'statechange' ) )
        }
    }

    return { FakeTrack, FakeStream, FakeCtx }
} )

vi.mock( 'standardized-audio-context', () => ({ AudioContext: fakes.FakeCtx }) )

import { AudioResumeBlocked, createAudioInput, getAudioInput } from '../src/audio/audio-input'

const { FakeTrack, FakeStream, FakeCtx } = fakes

let tracks: InstanceType<typeof FakeTrack>[]
let getUserMedia: ReturnType<typeof vi.fn>

beforeEach( () => {
    tracks = []
    FakeCtx.instances = []
    FakeCtx.resumeBlocked = false
    getUserMedia = vi.fn( async () => {
        const track = new FakeTrack()
        tracks.push( track )
        return new FakeStream( track )
    } )
    vi.stubGlobal( 'window', {} )
    vi.stubGlobal( 'navigator', { mediaDevices: { getUserMedia } } )
    vi.spyOn( console, 'info' ).mockImplementation( () => {} )
    vi.spyOn( console, 'warn' ).mockImplementation( () => {} )
    createAudioInput( 512 )
} )

afterEach( () => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
} )

describe( 'audio input', () => {

    test( 'start opens the mic, running, with the configured analyser', async () => {
        const audio = getAudioInput()
        const { ctx, analyser } = await audio.start()

        expect( getUserMedia ).toHaveBeenCalledTimes( 1 )
        expect( ctx.state ).toBe( 'running' )
        expect( analyser.fftSize ).toBe( 512 )
        expect( audio.health ).toEqual( { ctx: 'running', track: 'live', muted: false, label: 'fake mic' } )
        expect( audio.isLive ).toBe( true )
    } )

    test( 'start is idempotent while the mic is live', async () => {
        const audio = getAudioInput()
        await audio.start()
        await audio.start()

        expect( getUserMedia ).toHaveBeenCalledTimes( 1 )
    } )

    test( 'a muted track is reopened into the same analyser', async () => {
        const audio = getAudioInput()
        const first = await audio.start()
        first.analyser.fftSize = 4096 // a sketch's setting

        tracks[0].muted = true
        expect( audio.isLive ).toBe( false )

        const second = await audio.start()

        expect( getUserMedia ).toHaveBeenCalledTimes( 2 )
        expect( second.analyser ).toBe( first.analyser )
        expect( second.analyser.fftSize ).toBe( 4096 )
        expect( tracks[0].stop ).toHaveBeenCalled()
        expect( FakeCtx.instances[0].sources[0].disconnect ).toHaveBeenCalled()
        expect( FakeCtx.instances[0].sources[1].connect ).toHaveBeenCalledWith( first.analyser )
        expect( audio.isLive ).toBe( true )
    } )

    test( 'an ended track is reopened', async () => {
        const audio = getAudioInput()
        await audio.start()

        tracks[0].readyState = 'ended'
        await audio.start()

        expect( getUserMedia ).toHaveBeenCalledTimes( 2 )
    } )

    test( 'an interrupted context is resumed', async () => {
        const audio = getAudioInput()
        await audio.start()

        const ctx = FakeCtx.instances[0]
        ctx.setState( 'interrupted' )
        await audio.start()

        expect( ctx.resume ).toHaveBeenCalledTimes( 2 )
        expect( audio.health.ctx ).toBe( 'running' )
        expect( getUserMedia ).toHaveBeenCalledTimes( 1 )
    } )

    test( 'a resume that never settles rejects with AudioResumeBlocked', async () => {
        vi.useFakeTimers()
        FakeCtx.resumeBlocked = true

        const result = getAudioInput().start().catch( e => e )
        await vi.advanceTimersByTimeAsync( 2000 )

        expect( ( await result ).name ).toBe( AudioResumeBlocked )
        expect( getUserMedia ).not.toHaveBeenCalled()
    } )

    test( 'resume: false opens the mic and leaves the context suspended', async () => {
        const audio = getAudioInput()
        await audio.start( { resume: false } )

        expect( FakeCtx.instances[0].resume ).not.toHaveBeenCalled()
        expect( audio.health.ctx ).toBe( 'suspended' )
        expect( audio.isLive ).toBe( true )
    } )

    test( 'onLost reports track and context loss until unsubscribed', async () => {
        const audio = getAudioInput()
        await audio.start()

        const reasons: string[] = []
        const off = audio.onLost( r => reasons.push( r ) )

        tracks[0].dispatchEvent( new Event( 'mute' ) )
        tracks[0].dispatchEvent( new Event( 'ended' ) )
        FakeCtx.instances[0].setState( 'interrupted' )
        FakeCtx.instances[0].setState( 'running' ) // not a loss

        expect( reasons ).toEqual( [ 'track:muted', 'track:ended', 'ctx:interrupted' ] )

        off()
        tracks[0].dispatchEvent( new Event( 'mute' ) )
        expect( reasons ).toHaveLength( 3 )
    } )

    test( 'stop releases the mic and keeps the analyser', async () => {
        const audio = getAudioInput()
        const { analyser } = await audio.start()

        await audio.stop()

        expect( tracks[0].stop ).toHaveBeenCalled()
        expect( audio.health.track ).toBeNull()
        expect( audio.analyser ).toBe( analyser )
        expect( audio.health.ctx ).toBe( 'suspended' )
    } )
} )
