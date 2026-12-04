/** A named pairing of a consumer sketch and a generator sketch, selected together. */
export type PresetResponse = {
    id: string
    type: 'preset'
    name: string
    consumerId: string
    generatorId: string
}

export type GetPresetListResponse = {
    data: PresetResponse[]
}
