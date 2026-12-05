import { type EventBusEventMap } from "../util/event-bus";

export interface SketchEvents extends EventBusEventMap {
    'sketch:loaded': () => void
    'generator:start': () => void
    'generator:pause': () => void
}
