import { type EventBusEventMap } from "../util/event-bus";

export interface SketchEvents extends EventBusEventMap {
    'sketch:loaded': () => void
    'generator:start': () => void
    'generator:pause': () => void
    /** App -> sketch: a param control changed. Local only, never sent to peers. */
    'param:change': ( id: string, value: number ) => void
}
