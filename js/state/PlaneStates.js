/*
 * STATE pattern, for the plane: flying, landed or taking off.
 *   solid    - the plane can crash
 *   onGround - the game clock is stopped
 */
class PlaneState {
  solid = false;
  onGround = false;
  canLand = false;

  constructor(plane) {
    this.plane = plane;
  }

  /** @returns the name of a flip that has just been completed, or null. */
  update(dt, input, overPad) {
    return null;
  }

  spinPropeller(dt, speed = 30) {
    this.plane.propeller.rotation.z += speed * dt;
  }
}

class FlyingState extends PlaneState {
  solid = true;
  canLand = true;

  update(dt, input, overPad) {
    this.spinPropeller(dt);
    return this.plane.fly(dt, input, overPad);
  }
}

class LandedState extends PlaneState {
  onGround = true;
  time = 0;

  update(dt, input) {
    this.spinPropeller(dt, 4);
    this.time += dt;
    if (this.time > 0.6 && input.pitch > 0.4) this.plane.changeState(new TakeOffState(this.plane));
    return null;
  }
}

/** Lifts straight up, clear of the roofs. */
class TakeOffState extends PlaneState {
  update(dt) {
    const { plane } = this;
    this.spinPropeller(dt);
    plane.position.y += 12 * dt;
    plane.pitch = 0.15;
    if (plane.position.y >= Plane.TAKEOFF_HEIGHT) plane.changeState(new FlyingState(plane));
    plane.orient();
    return null;
  }
}
