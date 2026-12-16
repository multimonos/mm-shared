import type { SketchParams } from "../sketch/meta";

export type GetSketchListResponse = {
    data: SketchResponse[]
}

export type GetSketchResponse = {
    data: SketchResponse
}

export type SketchResponse = {
    id: string
    name: string
    description: string
    type: "sketch"
    version: string
    status: 'publish' | 'draft'
    permissions: Record<string, any>
    tags: string[],
    params: SketchParams
    icon: string
    /** Manual order in lists, lowest first. null = not set, sorts last. */
    position: number | null
    links: {
        self: string
        source: string
        collection: string
    }
}