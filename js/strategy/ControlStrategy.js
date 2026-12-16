/*
 * STRATEGY pattern — the common interface.
 * Each subclass is one way of steering the plane. The game only calls read(),
 * so the control method can be swapped while the game is running.
 */
class ControlStrategy {
  /** Start listening to the device. */
  enable() {}

  /** Stop listening to the device. */
  disable() {}

  /**
   * @returns {{pitch: number, roll: number, boost: boolean, brake: boolean, flip: (null|"loop"|"barrel")}}
   * flip is returned once, when the player asks for it.
   * pitch: -1 (dive) to 1 (climb). roll: -1 (bank left) to 1 (bank right).
   */
  read() {
    throw new Error("read() must be implemented by the strategy");
  }

  static clamp(value) {
    return Math.max(-1, Math.min(1, value));
  }
}
