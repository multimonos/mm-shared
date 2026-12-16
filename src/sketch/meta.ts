/** SketchMeta */
export type SketchMeta = {
    id: string;
    type: SketchType,
    name: string;
    description: string;
    status: SketchStatus
    posterUrl: string
    audioUrl: string | null
    params: SketchParams,
    tags: string[];
    permissions: {
        microphone?: boolean;
    },
    variants: SketchVariant[]
    /**
     * The sketch's icon. '' = none.
     * - SVG markup ( starts with `<svg` ):
     *   - must have a square `viewBox` ( eg. "0 0 20 20" ), so it can scale
     *   - no `width`, `height` attrs
     *   - colours in `currentColor` ( fill / stroke ) to inherit text colour
     * - Can also be utf-8 text ... a sequence's symbol "π".
     */
    icon: string
    /** Manual order in lists: whole numbers, lowest first. null = not set, sorts last. */
    position: number | null
}

/** Type */
export type SketchType = 'p5js'

/** Status */
export type SketchStatus = 'publish' | 'draft'

/** Variant */
export type SketchVariant = {
    id: string
    name: string
    audioUrl: string
    isDefault: boolean
    params?: Record<string, any> // use as passthru params for later access
}

/**
 * SketchParams : range only
 * - `id` must equal its key in `SketchParams`
 * - `type` is kept as a discriminator, so other kinds ( eg. toggle ) can be added later
 */
export type SketchParam = {
    type: 'range'
    id: string
    label: string
    value: number
    min: number
    max: number
    step: number
}

export type SketchParams = {
    [key: string]: SketchParam
}

export type SketchParamChangeHandler = ( param: SketchParam, newValue: number ) => void

