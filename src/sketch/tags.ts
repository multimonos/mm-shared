/**
 * Sketch tags that apps rely on ( eg. the transceiver builds its lists and filters from these ).
 * Other tags ( eg. v2_dig_uint ) are free-form strings and pass through unread.
 */
export enum Tags {
    Transceiver = 'trx-core',
    Consumer = 'consumer',
    Generator = 'generator',
    Audio = 'audio',
    Sequence = 'sequence',
    Interactive = 'interactive',
}
