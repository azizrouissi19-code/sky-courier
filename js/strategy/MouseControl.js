/* STRATEGY: the plane leans toward the mouse pointer. Left button: faster.
 * Right click: looping. Mouse wheel: barrel roll. */
class MouseControl extends ControlStrategy {
  constructor() {
    super();
    this.x = 0;
    this.y = 0;
    this.down = false;
    this.onMove = (e) => {
      this.x = ControlStrategy.clamp((e.clientX / innerWidth - 0.5) * 2.5);
      this.y = ControlStrategy.clamp((0.5 - e.clientY / innerHeight) * 2.5);
    };
    this.flip = null;
    this.onDown = (e) => {
      if (e.target.tagName !== "CANVAS") return;
      if (e.button === 0) this.down = true;
      if (e.button === 2) this.flip = "loop";
    };
    this.onWheel = () => { this.flip = "barrel"; };
    this.onMenu = (e) => e.preventDefault();
    this.onUp = () => { this.down = false; };
  }

  enable() {
    this.x = this.y = 0;
    addEventListener("pointermove", this.onMove);
    addEventListener("pointerdown", this.onDown);
    addEventListener("pointerup", this.onUp);
    addEventListener("wheel", this.onWheel);
    addEventListener("contextmenu", this.onMenu);
  }

  disable() {
    removeEventListener("pointermove", this.onMove);
    removeEventListener("pointerdown", this.onDown);
    removeEventListener("pointerup", this.onUp);
    removeEventListener("wheel", this.onWheel);
    removeEventListener("contextmenu", this.onMenu);
    this.down = false;
  }

  read() {
    const { flip } = this;
    this.flip = null;
    return { pitch: this.y, roll: this.x, boost: this.down, brake: false, flip };
  }
}
