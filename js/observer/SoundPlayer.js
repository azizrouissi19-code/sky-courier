/* OBSERVER: plays a short sound when something happens. */
class SoundPlayer {
  constructor(bus) {
    this.audio = null;
    bus.subscribe("game:started", () => this.unlock());
    bus.subscribe("target:hit", () => { this.beep(660, 0.1); this.beep(990, 0.18, 0.09); });
    bus.subscribe("stunt:done", () => this.beep(520, 0.25, 0, "triangle"));
    bus.subscribe("plane:landed", () => [523, 659, 784].forEach((f, i) => this.beep(f, 0.3, i * 0.14)));
    bus.subscribe("game:over", ({ reason }) => {
      if (reason === "crash") this.explosion();
      else this.beep(110, 0.6, 0, "sawtooth");
    });
  }

  unlock() {
    // Browsers only allow audio after the player has pressed a key or clicked.
    this.audio ??= new AudioContext();
    this.audio.resume();
  }

  /** A boom made of filtered noise plus a deep thud. */
  explosion() {
    if (!this.audio) return;
    const { sampleRate, currentTime } = this.audio;
    const buffer = this.audio.createBuffer(1, sampleRate * 1.8, sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) {
      samples[i] = (Math.random() * 2 - 1) * (1 - i / samples.length) ** 2;
    }
    const noise = this.audio.createBufferSource();
    const filter = this.audio.createBiquadFilter();
    const gain = this.audio.createGain();
    noise.buffer = buffer;
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(3000, currentTime);
    filter.frequency.exponentialRampToValueAtTime(80, currentTime + 1.6);
    gain.gain.value = 0.8;
    noise.connect(filter).connect(gain).connect(this.audio.destination);
    noise.start();
    this.beep(55, 1.2, 0, "sine");
    this.beep(90, 0.5, 0, "square");
  }

  beep(frequency, duration, delay = 0, type = "sine") {
    if (!this.audio) return;
    const start = this.audio.currentTime + delay;
    const oscillator = this.audio.createOscillator();
    const gain = this.audio.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.15, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    oscillator.connect(gain).connect(this.audio.destination);
    oscillator.start(start);
    oscillator.stop(start + duration);
  }
}
