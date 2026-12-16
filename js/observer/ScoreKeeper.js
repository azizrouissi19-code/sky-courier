/* OBSERVER (and publisher): counts points and remembers the best score. */
class ScoreKeeper {
  constructor(bus) {
    this.bus = bus;
    this.score = 0;
    this.best = Number(localStorage.getItem("skyCourierBest")) || 0;

    bus.subscribe("game:started", () => { this.score = 0; this.announce(); });
    const add = ({ points }) => {
      this.score += points;
      if (this.score > this.best) {
        this.best = this.score;
        localStorage.setItem("skyCourierBest", this.best);
      }
      this.announce();
    };
    ["target:hit", "stunt:done", "plane:landed"].forEach((event) => bus.subscribe(event, add));
  }

  announce() {
    this.bus.publish("score:changed", { score: this.score, best: this.best });
  }
}
