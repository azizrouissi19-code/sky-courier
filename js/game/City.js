/* Endless city: builds blocks around the plane and removes the far ones. */
class City {
  static RADIUS = 7; // blocks visible in each direction

  constructor(scene) {
    this.scene = scene;
    this.blocks = new Map(); // "i,j" -> block
    const assets = new CityAssets();
    this.sharedGeometry = assets.groundGeometry;
    this.factories = {
      tower: new TowerFactory(assets),
      twin: new TwinFactory(assets),
      lowrise: new LowriseFactory(assets),
      park: new ParkFactory(assets),
      helipad: new HelipadFactory(assets),
      stadium: new StadiumFactory(assets),
    };
  }

  static SPACING = 6; // one helipad every 6 blocks

  /** The helipad closest to a position (the first one is ahead of the start). */
  static nearestPad(position) {
    const snap = (value, offset) =>
      (Math.round((value / CELL - offset) / City.SPACING) * City.SPACING + offset) * CELL;
    return { x: snap(position.x, 0), z: snap(position.z, 3) };
  }

  /** The helipad under this position, or null. */
  static padUnder(position) {
    const pad = City.nearestPad(position);
    const half = LOT / 2;
    return Math.abs(position.x - pad.x) < half && Math.abs(position.z - pad.z) < half ? pad : null;
  }

  static blockType(i, j, random) {
    const pad = City.nearestPad({ x: i * CELL, z: j * CELL });
    const away = Math.max(Math.abs(i - pad.x / CELL), Math.abs(j - pad.z / CELL));
    if (away === 0) return "helipad";
    if (away === 1) return "park"; // open space to make the approach possible
    const roll = random();
    return roll < 0.3 ? "tower" : roll < 0.62 ? "twin" : roll < 0.87 ? "lowrise" : roll < 0.93 ? "stadium" : "park";
  }

  /** Seeded random numbers, so a block looks the same when you come back to it. */
  static random(i, j) {
    let seed = (Math.imul(i, 374761393) + Math.imul(j, 668265263)) | 0;
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  update(position) {
    const ci = Math.round(position.x / CELL);
    const cj = Math.round(position.z / CELL);
    const R = City.RADIUS;

    for (const [key, block] of this.blocks) {
      const [i, j] = key.split(",").map(Number);
      if (Math.abs(i - ci) > R || Math.abs(j - cj) > R) this.remove(key, block);
    }

    for (let i = ci - R; i <= ci + R; i++) {
      for (let j = cj - R; j <= cj + R; j++) {
        const key = `${i},${j}`;
        if (this.blocks.has(key)) continue;
        const random = City.random(i, j);
        const type = City.blockType(i, j, random);
        const block = this.factories[type].createBlock(i * CELL, j * CELL, random);
        this.blocks.set(key, block);
        this.scene.add(block.group);
      }
    }
  }

  remove(key, block) {
    this.scene.remove(block.group);
    block.group.traverse((object) => {
      if (object.geometry && object.geometry !== this.sharedGeometry) object.geometry.dispose();
    });
    this.blocks.delete(key);
  }

  /** True if any of the given world points is inside a building or under the ground. */
  collides(points) {
    return points.some((point) => {
      if (point.y < 0.6) return true;
      const block = this.blocks.get(`${Math.round(point.x / CELL)},${Math.round(point.z / CELL)}`);
      return block?.obstacles.some((box) => box.containsPoint(point)) ?? false;
    });
  }
}
