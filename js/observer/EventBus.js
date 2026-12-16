/*
 * OBSERVER pattern — the Subject.
 * The game publishes events without knowing who listens. The HUD, the sound
 * player and the score keeper are observers that subscribe to what they need.
 */
class EventBus {
  constructor() {
    this.observers = new Map(); // event name -> Set of callbacks
  }

  subscribe(event, callback) {
    if (!this.observers.has(event)) this.observers.set(event, new Set());
    this.observers.get(event).add(callback);
    return () => this.unsubscribe(event, callback);
  }

  unsubscribe(event, callback) {
    this.observers.get(event)?.delete(callback);
  }

  publish(event, data) {
    this.observers.get(event)?.forEach((callback) => callback(data));
  }
}
