/*
 * FACTORY METHOD pattern.
 * BlockFactory builds a city block; each subclass overrides populate() to decide
 * WHAT stands on it. To add a new kind of block, add a subclass.
 *
 * A block is { group: THREE.Group, obstacles: THREE.Box3[] }.
 */
const CELL = 48;  // one block plus its share of the road
const ROAD = 14;  // street width
const LOT = CELL - ROAD - 4; // buildable square inside the sidewalks

class CityAssets {
  constructor() {
    const palettes = [
      ["#d9694c", "#ffe3a3"], ["#2f8f8b", "#d6fff6"], ["#e9dcc3", "#4a5d7e"],
      ["#6b5b95", "#ffd9ec"], ["#3f5d7d", "#ffd166"],
    ];
    this.walls = palettes.map(([wall, glass]) =>
      new THREE.MeshLambertMaterial({ map: CityAssets.windows(wall, glass) }));
    this.roof = new THREE.MeshLambertMaterial({ color: "#8d8a93" });
    this.grass = new THREE.MeshLambertMaterial({ color: "#7fbf5a" });
    this.trunk = new THREE.MeshLambertMaterial({ color: "#7a5236" });
    this.leaves = new THREE.MeshLambertMaterial({ color: "#3e8948" });
    this.ground = new THREE.MeshLambertMaterial({ map: CityAssets.street() });
    this.groundGeometry = new THREE.PlaneGeometry(CELL, CELL).rotateX(-Math.PI / 2);
  }

  static texture(size, draw) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    draw(canvas.getContext("2d"));
    const texture = new THREE.CanvasTexture(canvas);
    texture.anisotropy = 8;
    return texture;
  }

  static windows(wall, glass) {
    const texture = CityAssets.texture(64, (g) => {
      g.fillStyle = wall;
      g.fillRect(0, 0, 64, 64);
      g.fillStyle = glass;
      g.fillRect(14, 10, 36, 44);
      g.fillStyle = wall;
      g.fillRect(30, 10, 4, 44);
    });
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    return texture;
  }

  static street() {
    return CityAssets.texture(256, (g) => {
      const half = (ROAD / 2 / CELL) * 256;
      g.fillStyle = "#4b4a55";
      g.fillRect(0, 0, 256, 256);
      g.fillStyle = "#cfc6bb";
      g.fillRect(half, half, 256 - 2 * half, 256 - 2 * half);
      g.strokeStyle = "#ffffff";
      g.lineWidth = 4;
      g.setLineDash([16, 14]);
      g.strokeRect(1, 1, 254, 254);
    });
  }
}

class BlockFactory {
  constructor(assets) {
    this.assets = assets;
  }

  createBlock(x, z, random) {
    const block = { group: new THREE.Group(), obstacles: [] };
    block.group.position.set(x, 0, z);
    block.group.add(new THREE.Mesh(this.assets.groundGeometry, this.assets.ground));
    this.populate(block, random);
    return block;
  }

  /** The factory method. */
  populate(block, random) {
    throw new Error("populate() must be implemented by the factory");
  }

  addBuilding(block, random, dx, dz, width, height) {
    const geometry = new THREE.BoxGeometry(width, height, width);
    // Repeat the window texture so windows keep the same size on every building.
    const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * Math.round(width / 4), uv.getY(i) * Math.round(height / 4));
    }
    const wall = this.assets.walls[Math.floor(random() * this.assets.walls.length)];
    const { roof } = this.assets;
    const mesh = new THREE.Mesh(geometry, [wall, wall, roof, roof, wall, wall]);
    mesh.position.set(dx, height / 2, dz);
    block.group.add(mesh);

    const center = new THREE.Vector3(block.group.position.x + dx, height / 2, block.group.position.z + dz);
    block.obstacles.push(new THREE.Box3().setFromCenterAndSize(center, new THREE.Vector3(width, height, width)));
  }
}

class TowerFactory extends BlockFactory {
  populate(block, random) {
    this.addBuilding(block, random, 0, 0, 18 + random() * 8, 36 + random() * 34);
  }
}

class TwinFactory extends BlockFactory {
  populate(block, random) {
    const width = LOT * 0.42;
    const offset = LOT / 2 - width / 2;
    this.addBuilding(block, random, -offset, -offset, width, 16 + random() * 26);
    this.addBuilding(block, random, offset, offset, width, 16 + random() * 26);
  }
}

class LowriseFactory extends BlockFactory {
  populate(block, random) {
    const width = LOT * 0.42;
    const offset = LOT / 2 - width / 2;
    for (const dx of [-offset, offset]) {
      for (const dz of [-offset, offset]) {
        this.addBuilding(block, random, dx, dz, width, 6 + random() * 12);
      }
    }
  }
}

/* A landing pad with a big H and a light beam so it can be seen from far away. */
class HelipadFactory extends BlockFactory {
  constructor(assets) {
    super(assets);
    const paint = CityAssets.texture(256, (g) => {
      g.fillStyle = "#3b4252";
      g.fillRect(0, 0, 256, 256);
      g.strokeStyle = "#ffd23f";
      g.lineWidth = 14;
      g.beginPath();
      g.arc(128, 128, 108, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = "#ffffff";
      g.fillRect(70, 60, 30, 136);
      g.fillRect(156, 60, 30, 136);
      g.fillRect(70, 113, 116, 30);
    });
    this.pad = new THREE.MeshLambertMaterial({ map: paint });
    this.beam = new THREE.MeshBasicMaterial({ color: "#2ee6a6", transparent: true, opacity: 0.25, depthWrite: false });
  }

  populate(block) {
    const pad = new THREE.Mesh(new THREE.BoxGeometry(LOT, 0.5, LOT), this.pad);
    pad.position.y = 0.25;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 70, 8, 1, true), this.beam);
    beam.position.set(LOT / 2, 35, LOT / 2);
    block.group.add(pad, beam);
  }
}

/* A sports ground with four low stands around it. */
class StadiumFactory extends BlockFactory {
  populate(block) {
    const field = new THREE.Mesh(new THREE.BoxGeometry(LOT, 0.4, LOT), this.assets.grass);
    field.position.y = 0.2;
    block.group.add(field);

    const height = 8;
    const edge = LOT / 2 - 2;
    const stands = [ // x, z, width, depth
      [0, -edge, LOT, 4], [0, edge, LOT, 4], [-edge, 0, 4, LOT - 8], [edge, 0, 4, LOT - 8],
    ];
    for (const [x, z, width, depth] of stands) {
      const stand = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), this.assets.roof);
      stand.position.set(x, height / 2, z);
      block.group.add(stand);
      const center = stand.position.clone().add(block.group.position);
      block.obstacles.push(new THREE.Box3().setFromCenterAndSize(center, new THREE.Vector3(width, height, depth)));
    }
  }
}

class ParkFactory extends BlockFactory {
  populate(block, random) {
    const lawn = new THREE.Mesh(new THREE.BoxGeometry(LOT, 0.4, LOT), this.assets.grass);
    lawn.position.y = 0.2;
    block.group.add(lawn);
    for (let i = 0; i < 6; i++) {
      const x = (random() - 0.5) * (LOT - 6);
      const z = (random() - 0.5) * (LOT - 6);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 2, 6), this.assets.trunk);
      trunk.position.set(x, 1.4, z);
      const crown = new THREE.Mesh(new THREE.ConeGeometry(2.2, 4.5, 7), this.assets.leaves);
      crown.position.set(x, 4.4, z);
      block.group.add(trunk, crown);
    }
  }
}
