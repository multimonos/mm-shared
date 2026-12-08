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
     * The sketch's icon. '' = none. How it's shown is up to each consumer.
     * - SVG markup ( starts with `<svg` ):
     *   - must have a square `viewBox` ( eg. "0 0 20 20" ), so it can scale
     *   - no `width` / `height`: the consumer sets the size
     *   - colours in `currentColor` ( fill / stroke ), so it takes the surrounding text colour
     * - Anything else is text, eg. a sequence's symbol "π".
     */
    icon: string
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

/** Params */
export type SketchParam =
    | RangeParam
    | SelectParam

export type SketchParams = {
    [key: string]: SketchParam
}

export type SketchParamChangeHandler = {
    ( param: RangeParam, newValue: number ): void;
    ( param: SelectParam, newValue: string ): void;
}

export type ParamOption = {
    value: string
    label: string
}

/** RangeParam */
export type RangeParam = {
    type: 'range'
    id: string
    label: string
    value: number
    min: number
    max: number
    step: number
}

/** SelectParam : not in use */
export type SelectParam = {
    type: 'select'
    id: string
    label: string
    value: string
    options: ParamOption[] | (() => Promise<ParamOption[]>)
}

