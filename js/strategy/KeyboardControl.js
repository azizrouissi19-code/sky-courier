/* STRATEGY: arrows or WASD. */
class KeyboardControl extends ControlStrategy {
  constructor() {
    super();
    this.keys = new Set();
    this.flip = null;
    this.onDown = (e) => {
      this.keys.add(e.code);
      if (e.repeat) return;
      if (e.code === "KeyF") this.flip = "loop";
      if (e.code === "KeyG") this.flip = "barrel";
    };
    this.onUp = (e) => this.keys.delete(e.code);
    this.onBlur = () => this.keys.clear();
  }

  enable() {
    addEventListener("keydown", this.onDown);
    addEventListener("keyup", this.onUp);
    addEventListener("blur", this.onBlur);
  }

  disable() {
    removeEventListener("keydown", this.onDown);
    removeEventListener("keyup", this.onUp);
    removeEventListener("blur", this.onBlur);
    this.keys.clear();
  }

  read() {
    const held = (...codes) => (codes.some((c) => this.keys.has(c)) ? 1 : 0);
    const { flip } = this;
    this.flip = null;
    return {
      flip,
      brake: held("ShiftLeft", "ShiftRight") === 1,
      pitch: held("ArrowUp", "KeyW") - held("ArrowDown", "KeyS"),
      roll: held("ArrowRight", "KeyD") - held("ArrowLeft", "KeyA"),
      boost: held("Space") === 1,
    };
  }
}
