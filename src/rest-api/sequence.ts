export type Sequence =
    {
        id: string
        type: 'sequence',
        name: string
        /** The constant's maths symbol as its Unicode character, eg. "π", "√2". */
        symbol: string
        names: string[]
        description: string
        tags: string[]
        /** Manual order in lists, lowest first. null = not set, sorts last. */
        position: number | null
        links: {
            about: string
            data: string
            self: string
            collection: string
        },
        length: number
        S: string
    }

export type GetSequenceListResponse = {
    data: Sequence[]
    links: {
        self: string
    }
}

export type GetSequenceResponse = {
    data: Sequence
}