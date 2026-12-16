/*
 * OBSERVER: when the plane crashes, it breaks apart and explodes.
 * The game only publishes "game:over"; all of the show happens here.
 */
class CrashEffect {
  static DURATION = 4; // seconds

  constructor(bus, scene, camera, plane) {
    this.scene = scene;
    this.camera = camera;
    this.plane = plane;
    this.pieces = [];
    this.time = CrashEffect.DURATION; // nothing playing
    this.ball = new THREE.IcosahedronGeometry(1, 1);
    this.light = new THREE.PointLight("#ff8a2a", 0, 90);
    scene.add(this.light);
    this.cameraHome = new THREE.Vector3();

    bus.subscribe("game:over", ({ reason }) => { if (reason === "crash") this.explode(); });
    bus.subscribe("game:started", () => this.clear());
  }

  explode() {
    this.clear();
    this.time = 0;
    const origin = this.plane.position;
    // Throw things back toward the camera, so they do not vanish inside the wall.
    const back = new THREE.Vector3(Math.sin(this.plane.heading), 0, Math.cos(this.plane.heading));
    const spread = (size) => new THREE.Vector3(
      (Math.random() - 0.5) * size, (Math.random() - 0.3) * size, (Math.random() - 0.5) * size);

    // The plane's own parts fly away, tumbling.
    for (const part of this.plane.mesh.children) {
      const piece = part.clone();
      part.getWorldPosition(piece.position);
      part.getWorldQuaternion(piece.quaternion);
      this.add(piece, spread(18).addScaledVector(back, 6).setY(4 + Math.random() * 12),
        { gravity: 20, spin: spread(14) });
    }
    this.plane.mesh.visible = false;

    const puff = (color, opacity, additive) => new THREE.Mesh(this.ball, new THREE.MeshBasicMaterial({
      color, opacity, transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    }));

    for (let i = 0; i < 70; i++) { // fire
      const fire = puff(["#fff3b0", "#ffb000", "#ff5a1f", "#d7261e"][i % 4], 0.9, i % 4 < 2);
      fire.position.copy(origin);
      this.add(fire, spread(28).addScaledVector(back, 3), {
        gravity: -3, drag: 2.5, size: 0.25 + Math.random() * 0.8, grow: 1.5, life: 0.6 + Math.random() * 0.9,
      });
    }
    for (let i = 0; i < 30; i++) { // smoke, rising slowly
      const smoke = puff(i % 2 ? "#33303a" : "#5c5663", 0.7);
      smoke.position.copy(origin).add(spread(3));
      this.add(smoke, spread(6).setY(3 + Math.random() * 6), {
        drag: 0.8, size: 0.8 + Math.random(), grow: 2.5, life: 2 + Math.random() * 2,
      });
    }
    for (let i = 0; i < 50; i++) { // sparks
      const spark = puff("#ffe066", 1, true);
      spark.position.copy(origin);
      this.add(spark, spread(55), { gravity: 30, size: 0.14, life: 0.5 + Math.random() });
    }

    this.light.position.copy(origin);
    this.cameraHome.copy(this.camera.position);
    this.flash();
  }

  add(mesh, velocity, { gravity = 0, drag = 0, spin = null, size = null, grow = 0, life = CrashEffect.DURATION }) {
    if (size) mesh.scale.setScalar(size);
    this.scene.add(mesh);
    this.pieces.push({ mesh, velocity, gravity, drag, spin, size, grow, life, age: 0, opacity: mesh.material.opacity });
  }

  flash() {
    const flash = document.getElementById("flash");
    flash.classList.remove("on");
    void flash.offsetWidth; // restart the CSS animation
    flash.classList.add("on");
  }

  update(realDt) {
    if (this.time >= CrashEffect.DURATION) return;
    const dt = this.time < 0.9 ? realDt * 0.35 : realDt; // slow motion at the start
    this.time += realDt;

    for (const piece of this.pieces) {
      const { mesh, velocity, spin } = piece;
      piece.age += dt;
      velocity.y -= piece.gravity * dt;
      velocity.multiplyScalar(Math.exp(-piece.drag * dt));
      mesh.position.addScaledVector(velocity, dt);
      if (mesh.position.y < 0.3) { // bounce on the ground
        mesh.position.y = 0.3;
        velocity.multiplyScalar(0.6);
        velocity.y = Math.abs(velocity.y);
      }
      if (spin) {
        mesh.rotation.x += spin.x * dt;
        mesh.rotation.z += spin.z * dt;
      }
      if (piece.size) { // fire, smoke and sparks grow and fade away
        const age = Math.min(1, piece.age / piece.life);
        mesh.scale.setScalar(piece.size * (1 + piece.grow * age));
        mesh.material.opacity = piece.opacity * (1 - age);
        mesh.visible = age < 1;
      }
    }

    this.light.intensity = Math.max(0, 6 * (1 - this.time / 1.5));
    const shake = Math.max(0, 1 - this.time / 1.2) * 1.4;
    this.camera.position.copy(this.cameraHome);
    this.camera.position.x += (Math.random() - 0.5) * shake;
    this.camera.position.y += (Math.random() - 0.5) * shake + Math.min(this.time, 2) * 1.5;
    this.camera.position.z += (Math.random() - 0.5) * shake;
    this.camera.lookAt(this.light.position);
  }

  clear() {
    for (const { mesh, size } of this.pieces) {
      this.scene.remove(mesh);
      if (size) mesh.material.dispose(); // plane parts share the plane's materials
    }
    this.pieces = [];
    this.time = CrashEffect.DURATION;
    this.light.intensity = 0;
    this.plane.mesh.visible = true;
    document.getElementById("flash").classList.remove("on");
  }
}
