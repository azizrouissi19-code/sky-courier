/*
 * STRATEGY: ESP32 + MPU sensor over USB (Web Serial, Chrome or Edge).
 *
 * The board must send one text line per reading at 115200 baud:
 *     roll,pitch\n            e.g.  12.5,-3.0
 * Angles are in degrees. Positive roll = right side down, positive pitch = nose up.
 * Optional third value: 1 = faster, -1 = slower.
 * Optional fourth value: 1 = looping, 2 = barrel roll (send it once).
 */
class SerialControl extends ControlStrategy {
  static MAX_ANGLE = 35; // tilt (degrees) that gives full deflection
  static DEAD_ZONE = 0.06;

  constructor(bus) {
    super();
    this.bus = bus;
    this.state = { pitch: 0, roll: 0, boost: false, brake: false, flip: null };
    this.port = null;
    this.reader = null;
  }

  async enable() {
    if (!("serial" in navigator)) {
      this.bus.publish("control:status", "Web Serial needs Chrome or Edge.");
      return;
    }
    try {
      const port = await navigator.serial.requestPort();
      await port.open({ baudRate: 115200 });
      this.port = port;
      this.bus.publish("control:status", "Board connected.");
      this.listen();
    } catch (error) {
      this.bus.publish("control:status", "No board connected.");
    }
  }

  async listen() {
    const decoder = new TextDecoder();
    let buffer = "";
    this.reader = this.port.readable.getReader();
    try {
      while (true) {
        const { value, done } = await this.reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop(); // keep the unfinished line
        lines.forEach((line) => this.parse(line));
      }
    } catch (error) {
      this.bus.publish("control:status", "Board disconnected.");
    } finally {
      this.reader.releaseLock();
      this.state = { pitch: 0, roll: 0, boost: false, brake: false, flip: null };
    }
  }

  parse(line) {
    const [roll, pitch, speed, flip] = line.trim().split(",").map(Number);
    if (!Number.isFinite(roll) || !Number.isFinite(pitch)) return; // e.g. boot messages
    const scale = (degrees) => {
      const value = ControlStrategy.clamp(degrees / SerialControl.MAX_ANGLE);
      return Math.abs(value) < SerialControl.DEAD_ZONE ? 0 : value;
    };
    this.state = {
      roll: scale(roll),
      pitch: scale(pitch),
      boost: speed === 1,
      brake: speed === -1,
      flip: flip === 1 ? "loop" : flip === 2 ? "barrel" : this.state.flip,
    };
  }

  async disable() {
    const { port, reader } = this;
    this.port = this.reader = null;
    this.bus.publish("control:status", "");
    if (!port) return;
    await reader?.cancel().catch(() => {});
    await port.close().catch(() => {});
  }

  read() {
    const reading = { ...this.state };
    this.state.flip = null;
    return reading;
  }
}
