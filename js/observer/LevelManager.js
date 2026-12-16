/* OBSERVER (and publisher): every few targets, the game gets harder. */
class LevelManager {
  static TARGETS_PER_LEVEL = 5;

  constructor(bus) {
    this.bus = bus;
    bus.subscribe("game:started", () => { this.hits = 0; this.setLevel(1); });
    bus.subscribe("target:hit", () => {
      this.hits++;
      if (this.hits % LevelManager.TARGETS_PER_LEVEL === 0) this.setLevel(this.level + 1);
    });
  }

  setLevel(level) {
    this.level = level;
    this.bus.publish("level:changed", {
      level,
      speed: Math.min(1.5, 1 + 0.1 * (level - 1)),
      targetSize: Math.max(0.6, 1 - 0.1 * (level - 1)),
    });
  }
}
