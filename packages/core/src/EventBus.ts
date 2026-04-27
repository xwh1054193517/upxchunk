import type { UploadEventMap } from './type';

type EventName = keyof UploadEventMap;
type Handler<K extends EventName> = (payload: UploadEventMap[K]) => void;

export class EventBus {
  private listeners = new Map<EventName, Set<Handler<EventName>>>();

  on<K extends EventName>(event: K, handler: Handler<K>) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }

    this.listeners.get(event)!.add(handler as Handler<EventName>);
  }

  off<K extends EventName>(event: K, handler: Handler<K>) {
    this.listeners.get(event)?.delete(handler as Handler<EventName>);
  }

  emit<K extends EventName>(event: K, payload: UploadEventMap[K]) {
    this.listeners.get(event)?.forEach((handler) => {
      handler(payload);
    });
  }
}