/* Bullseye targets floating over the streets. The closer to the centre, the more points. */
class TargetField {
  static COUNT = 8;
  static RADIUS = 5.5;

  constructor(scene) {
    this.scene = scene;
    const flat = (inner, outer, color, opacity) => ({
      geometry: new THREE.RingGeometry(inner, outer, 32),
      material: new THREE.MeshBasicMaterial({
        color, opacity, transparent: true, side: THREE.DoubleSide, depthWrite: false,
      }),
    });
    this.parts = [flat(4.2, TargetField.RADIUS, "#e63946", 0.95), flat(2.4, 3.4, "#ffffff", 0.85), flat(0, 1.6, "#e63946", 0.7)];
    this.targets = [];
    this.size = 1;
  }

  /** Smaller targets at higher levels. */
  setSize(size) {
    this.size = size;
    this.targets.forEach((target) => target.scale.setScalar(size));
  }

  reset(position) {
    this.targets.forEach((target) => this.scene.remove(target));
    this.targets = [];
    // The first two are straight ahead of the start point.
    this.add(CELL / 2, 16, -CELL * 1.25, 0);
    this.add(CELL / 2, 20, -CELL * 2, 0);
    this.fill(position);
  }

  add(x, y, z, angle) {
    const target = new THREE.Group();
    this.parts.forEach(({ geometry, material }) => target.add(new THREE.Mesh(geometry, material)));
    target.position.set(x, y, z);
    target.rotation.y = angle;
    target.scale.setScalar(this.size);
    this.scene.add(target);
    this.targets.push(target);
  }

  /** Keep COUNT targets around the plane; drop the ones left far behind. */
  fill(position) {
    this.targets = this.targets.filter((target) => {
      const near = target.position.distanceTo(position) < 260;
      if (!near) this.scene.remove(target);
      return near;
    });
    for (let attempt = 0; this.targets.length < TargetField.COUNT && attempt < 50; attempt++) {
      const angle = Math.random() * Math.PI * 2;
      const distance = 60 + Math.random() * 130;
      let x = position.x + Math.cos(angle) * distance;
      let z = position.z + Math.sin(angle) * distance;
      const alongZ = Math.random() < 0.5;
      // Snap onto a street (streets run half-way between block centres).
      if (alongZ) x = (Math.floor(x / CELL) + 0.5) * CELL;
      else z = (Math.floor(z / CELL) + 0.5) * CELL;
      const spot = new THREE.Vector3(x, 12 + Math.random() * 24, z);
      if (this.targets.some((target) => target.position.distanceTo(spot) < 30)) continue;
      this.add(spot.x, spot.y, spot.z, alongZ ? 0 : Math.PI / 2);
    }
  }

  /**
   * Did the plane go through a target while moving from `from` to `to`?
   * Removes that target and returns the points won, or null.
   */
  hit(from, to) {
    for (const target of this.targets) {
      const axis = target.rotation.y === 0 ? "z" : "x";
      const before = from[axis] - target.position[axis];
      const after = to[axis] - target.position[axis];
      if (before === after || before * after > 0) continue;
      const crossing = from.clone().lerp(to, before / (before - after));
      const offset = crossing.distanceTo(target.position) / this.size;
      if (offset > TargetField.RADIUS) continue;
      this.scene.remove(target);
      this.targets.splice(this.targets.indexOf(target), 1);
      if (offset < 1.8) return { points: 150, label: "Bullseye!" };
      if (offset < 3.6) return { points: 100, label: "Great!" };
      return { points: 50, label: "Hit!" };
    }
    return null;
  }

  nearest(position) {
    let best = null;
    for (const target of this.targets) {
      if (!best || target.position.distanceTo(position) < best.distanceTo(position)) best = target.position;
    }
    return best;
  }
}
