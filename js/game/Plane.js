/* The yellow mail biplane: its 3D model, flight physics, flips and take-off. */
class Plane {
  static SPEED = 22;
  static BOOST = 36;
  static SLOW = 12;
  static CEILING = 110;
  static TAKEOFF_HEIGHT = 22;
  static STUNT_TIME = { loop: 1.5, barrel: 0.9 };

  constructor(scene) {
    this.mesh = new THREE.Group();
    this.mesh.rotation.order = "YXZ";

    const paint = (color) => new THREE.MeshLambertMaterial({ color });
    const yellow = paint("#ffb000");
    const teal = paint("#146c75");
    const dark = paint("#2b2b33");

    const box = (material, w, h, d, x, y, z) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
      mesh.position.set(x, y, z);
      this.mesh.add(mesh);
      return mesh;
    };

    // The nose points toward -Z.
    box(yellow, 0.8, 0.8, 3.6, 0, 0, 0);          // body
    box(teal, 0.9, 0.9, 0.5, 0, 0, -1.9);         // engine
    box(teal, 5.4, 0.12, 1.0, 0, -0.3, -0.5);     // lower wing
    box(yellow, 6.0, 0.12, 1.1, 0, 0.9, -0.6);    // upper wing
    for (const x of [-2.1, 2.1]) box(dark, 0.1, 1.2, 0.1, x, 0.3, -0.5); // struts
    box(teal, 2.2, 0.1, 0.7, 0, 0.1, 1.7);        // tail wing
    box(yellow, 0.12, 1.1, 0.7, 0, 0.7, 1.7);     // tail fin
    box(dark, 0.35, 0.35, 0.4, 0, 0.55, 0.2);     // pilot
    this.propeller = box(dark, 2.0, 0.16, 0.08, 0, 0, -2.25);

    // Points tested against buildings: nose, tail, wing tips, centre.
    this.hitPoints = [[0, 0, -2.2], [0, 0, 1.9], [-2.9, 0.9, -0.6], [2.9, 0.9, -0.6], [0, 0, 0]]
      .map(([x, y, z]) => new THREE.Vector3(x, y, z));

    scene.add(this.mesh);
    this.reset();
  }

  get position() {
    return this.mesh.position;
  }

  reset() {
    this.position.set(CELL / 2, 16, 0); // above a street
    this.heading = 0;
    this.pitch = 0;
    this.roll = 0;
    this.mode = "flying"; // flying | landed | takeoff
    this.stunt = null;
    this.orient();
  }

  land(height) {
    this.mode = "landed";
    this.position.y = height;
    this.pitch = this.roll = 0;
    this.stunt = null;
    this.orient();
  }

  takeOff() {
    this.mode = "takeoff";
  }

  /** @returns the name of a flip that has just been completed, or null. */
  update(dt, input, overPad) {
    this.propeller.rotation.z += (this.mode === "landed" ? 4 : 30) * dt;
    if (this.mode === "landed") return null;

    if (this.mode === "takeoff") { // lift straight up, clear of the roofs
      this.position.y += 12 * dt;
      this.pitch = 0.15;
      if (this.position.y >= Plane.TAKEOFF_HEIGHT) this.mode = "flying";
      this.orient();
      return null;
    }

    if (input.flip && !this.stunt) {
      this.stunt = { type: input.flip, time: 0, side: input.roll < 0 ? -1 : 1 };
      this.pitch = this.roll = 0;
    }

    let turn = 0; // extra angle added by a flip
    let finished = null;
    if (this.stunt) {
      const duration = Plane.STUNT_TIME[this.stunt.type];
      this.stunt.time = Math.min(duration, this.stunt.time + dt);
      turn = (this.stunt.time / duration) * Math.PI * 2;
      if (this.stunt.time === duration) {
        finished = this.stunt.type;
        turn = 0;
      }
    } else {
      const ease = 1 - Math.exp(-6 * dt); // smooth out sudden or noisy input
      let wanted = input.pitch * 0.6;
      if (overPad && this.position.y < 9) wanted = Math.max(wanted, -0.3); // landing help
      this.pitch += (wanted - this.pitch) * ease;
      this.roll += (input.roll * 0.9 - this.roll) * ease;
      this.heading -= this.roll * 1.5 * dt; // banking turns the plane
    }

    const looping = this.stunt?.type === "loop";
    const climb = looping ? turn : this.pitch;
    const speed = input.brake ? Plane.SLOW : input.boost ? Plane.BOOST : Plane.SPEED;
    const distance = speed * dt;
    this.position.x -= Math.sin(this.heading) * Math.cos(climb) * distance;
    this.position.z -= Math.cos(this.heading) * Math.cos(climb) * distance;
    this.position.y = Math.min(Plane.CEILING, this.position.y + Math.sin(climb) * distance);

    const barrel = this.stunt?.type === "barrel" ? turn * this.stunt.side : 0;
    this.orient(looping ? turn : 0, barrel);
    if (finished) this.stunt = null;
    return finished;
  }

  orient(extraPitch = 0, extraRoll = 0) {
    this.mesh.rotation.set(this.pitch + extraPitch, this.heading, -(this.roll + extraRoll));
    this.mesh.updateMatrixWorld();
  }

  worldHitPoints() {
    return this.hitPoints.map((point) => point.clone().applyMatrix4(this.mesh.matrixWorld));
  }
}
