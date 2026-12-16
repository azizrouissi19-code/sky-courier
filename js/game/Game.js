/*
 * SINGLETON pattern.
 * There is exactly one Game: one renderer, one scene, one main loop.
 * Always obtain it with Game.getInstance().
 */
class Game {
  static #instance = null;

  static getInstance() {
    if (!Game.#instance) Game.#instance = new Game();
    return Game.#instance;
  }

  constructor() {
    if (Game.#instance) throw new Error("Use Game.getInstance()");

    this.bus = new EventBus();
    this.state = "ready"; // ready | playing | paused | over
    this.timeLeft = 60;

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    document.body.prepend(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#f2c9a0"); // evening sky
    this.scene.fog = new THREE.Fog("#f2c9a0", 90, CELL * City.RADIUS);
    this.scene.add(new THREE.HemisphereLight("#fff4e0", "#56506b", 0.85));
    const sun = new THREE.DirectionalLight("#ffe0b0", 0.6);
    sun.position.set(1, 2, 0.6);
    this.scene.add(sun);

    this.camera = new THREE.PerspectiveCamera(65, 1, 0.1, 600);
    this.resize();
    addEventListener("resize", () => this.resize());

    this.city = new City(this.scene);
    this.plane = new Plane(this.scene);
    this.targets = new TargetField(this.scene);
    this.targets.reset(this.plane.position);
    this.deliveredPads = new Set();
    this.groundTime = 0;

    // Observers
    new Hud(this.bus);
    new SoundPlayer(this.bus);
    this.scoreKeeper = new ScoreKeeper(this.bus);
    this.scoreKeeper.announce();

    this.crashEffect = new CrashEffect(this.bus, this.scene, this.camera, this.plane);

    // Strategies
    this.controls = {
      keyboard: new KeyboardControl(),
      mouse: new MouseControl(),
      serial: new SerialControl(this.bus),
    };
    this.control = null;
    this.setControl("keyboard");

    this.city.update(this.plane.position);
    this.placeCamera(1);
  }

  /** Swap the steering strategy at any moment. */
  setControl(name) {
    this.control?.disable();
    this.control = this.controls[name];
    this.control.enable();
    this.bus.publish("control:changed", { name });
  }

  start() {
    this.plane.reset();
    this.targets.reset(this.plane.position);
    this.deliveredPads.clear();
    this.control.read(); // forget a flip pressed before the start
    this.timeLeft = 60;
    this.city.update(this.plane.position);
    this.placeCamera(1);
    this.state = "playing";
    this.bus.publish("game:started");
  }

  togglePause() {
    if (this.state === "playing") {
      this.state = "paused";
      this.bus.publish("game:paused");
    } else if (this.state === "paused") {
      this.state = "playing";
      this.bus.publish("game:resumed");
    }
  }

  end(reason) {
    this.state = "over";
    this.bus.publish("game:over", { reason, score: this.scoreKeeper.score });
  }

  update(dt) {
    if (this.state !== "playing") return;

    const { plane } = this;
    const input = this.control.read();
    const from = plane.position.clone();
    const flip = plane.update(dt, input, City.padUnder(plane.position) !== null);
    this.city.update(plane.position);

    if (plane.mode === "landed") {
      this.waitOnPad(dt, input); // the clock is stopped on the ground
    } else {
      this.timeLeft -= dt;
      this.checkTargets(from);
      if (flip) this.bus.publish("stunt:done", { points: 50, label: flip === "loop" ? "Looping!" : "Barrel roll!" });
      this.checkLanding();
    }

    this.publishTick();

    if (plane.mode === "flying" && this.city.collides(plane.worldHitPoints())) this.end("crash");
    else if (this.timeLeft <= 0) this.end("time");

    this.placeCamera(1 - Math.exp(-8 * dt));
  }

  checkTargets(from) {
    const hit = this.targets.hit(from, this.plane.position);
    if (hit) {
      this.timeLeft += 6;
      this.bus.publish("target:hit", hit);
    }
    this.targets.fill(this.plane.position);
  }

  /** Touching the H gently and level is a landing; anything else near the ground is a crash. */
  checkLanding() {
    const { plane } = this;
    const pad = City.padUnder(plane.position);
    const gentle = Math.abs(plane.roll) < 0.4 && plane.pitch > -0.45 && !plane.stunt;
    if (!pad || plane.mode !== "flying" || plane.position.y > 2 || !gentle) return;

    plane.land(1);
    this.groundTime = 0;
    const key = pad.x + "," + pad.z;
    const first = !this.deliveredPads.has(key);
    this.deliveredPads.add(key);
    if (first) this.timeLeft += 20;
    this.bus.publish("plane:landed", first
      ? { points: 500, label: "Perfect landing! Press Up to take off" }
      : { points: 0, label: "Already delivered here. Press Up to take off" });
  }

  waitOnPad(dt, input) {
    this.groundTime += dt;
    if (this.groundTime > 0.6 && input.pitch > 0.4) this.plane.takeOff();
  }

  publishTick() {
    const { position, heading } = this.plane;
    // Angle to a point, clockwise from straight ahead.
    const guide = (point) => ({
      bearing: heading - Math.atan2(position.x - point.x, position.z - point.z),
      distance: Math.hypot(point.x - position.x, point.z - position.z),
    });
    const target = this.targets.nearest(position);
    this.bus.publish("game:tick", {
      timeLeft: Math.max(0, this.timeLeft),
      altitude: position.y,
      target: target && { ...guide(target), above: target.y - position.y },
      pad: guide(City.nearestPad(position)),
    });
  }

  /** Chase camera behind and above the plane. */
  placeCamera(blend) {
    const { position, heading } = this.plane;
    const behind = new THREE.Vector3(Math.sin(heading) * 11, 3.5, Math.cos(heading) * 11).add(position);
    this.camera.position.lerp(behind, blend);
    this.camera.lookAt(position.x, position.y + 1, position.z);
  }

  resize() {
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(innerWidth, innerHeight);
  }

  run() {
    let last = performance.now();
    this.renderer.setAnimationLoop((now) => {
      const dt = Math.min(0.05, (now - last) / 1000); // no huge jumps after a tab switch
      last = now;
      this.update(dt);
      this.crashEffect.update(dt);
      this.renderer.render(this.scene, this.camera);
    });
  }
}
