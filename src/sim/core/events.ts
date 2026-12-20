/** Tiny typed event bus. Event map: name -> payload type. */
export type Handler<T> = (payload: T) => void;

export class EventBus<E extends { [K in keyof E]: unknown }> {
  private handlers = new Map<keyof E, Set<Handler<never>>>();

  on<K extends keyof E>(name: K, h: Handler<E[K]>): () => void {
    let set = this.handlers.get(name);
    if (!set) {
      set = new Set();
      this.handlers.set(name, set);
    }
    set.add(h as Handler<never>);
    return () => this.off(name, h);
  }

  off<K extends keyof E>(name: K, h: Handler<E[K]>): void {
    this.handlers.get(name)?.delete(h as Handler<never>);
  }

  emit<K extends keyof E>(name: K, payload: E[K]): void {
    const set = this.handlers.get(name);
    if (!set) return;
    for (const h of [...set]) (h as Handler<E[K]>)(payload);
  }
}
