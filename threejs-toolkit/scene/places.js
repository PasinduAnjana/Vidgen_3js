import * as THREE from 'three';
import { createFoliageSystem } from './foliage.js';

function makeBrickTexture(baseHex, mortarHex = '#c9bfb3') {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = mortarHex;
  ctx.fillRect(0, 0, 256, 256);
  const rows = 8, cols = 4;
  const bh = 256 / rows, bw = 256 / cols;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (bw / 2);
    for (let col = -1; col <= cols; col++) {
      const shade = ((r * 7 + col * 13) % 5) * 4 - 8;
      ctx.fillStyle = baseHex;
      ctx.fillRect(col * bw + offset + 3, r * bh + 3, bw - 6, bh - 6);
      if (shade !== 0) {
        ctx.fillStyle = shade > 0 ? `rgba(255,255,255,${shade / 160})` : `rgba(0,0,0,${-shade / 160})`;
        ctx.fillRect(col * bw + offset + 3, r * bh + 3, bw - 6, bh - 6);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeRoadTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#33363d';
  ctx.fillRect(0, 0, 512, 512);
  // Subtle asphalt grain
  for (let i = 0; i < 1800; i++) {
    const x = (i * 73) % 512;
    const y = (i * 197) % 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(x, y, 3, 3);
  }
  // Dashed yellow centre line
  ctx.fillStyle = '#f2c14e';
  ctx.fillRect(40, 248, 170, 16);
  ctx.fillRect(290, 248, 170, 16);
  // Side white lines
  ctx.fillStyle = 'rgba(240,240,240,0.65)';
  ctx.fillRect(0, 24, 512, 8);
  ctx.fillRect(0, 480, 512, 8);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 1);
  return tex;
}

function makeSidewalkTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#b9b4aa';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(60,55,50,0.35)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 124, 124);
  ctx.strokeRect(130, 2, 124, 124);
  ctx.strokeRect(2, 130, 124, 124);
  ctx.strokeRect(130, 130, 124, 124);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 2);
  return tex;
}

function makeSignTexture(title, bg = '#c92a2a', fg = '#fff7e6') {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 256);
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 14;
  ctx.strokeRect(14, 14, 996, 228);
  ctx.fillStyle = fg;
  ctx.font = '900 112px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 512, 134);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeAwningTexture(c1, c2) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const ctx = c.getContext('2d');
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? c1 : c2;
    ctx.fillRect(i * 32, 0, 32, 64);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBuilding({ x, z, w, h, d, materialName = 'brick_warm', tint, signText, awningColor, facingZ = 1 }, matPack) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);

  const wallMat = matPack.getMaterial(materialName, {
    repeat: [Math.max(1, w / 5.5), Math.max(1, h / 5.5)],
    color: tint,
    normalScale: 1.15,
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Roof cornice & shingled cap
  const trimMat = matPack.getMaterial('plaster_painted', { color: '#e6dfd5', repeat: [2, 1] });
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.7, d + 0.6), trimMat);
  cornice.position.y = h + 0.35;
  cornice.castShadow = true;
  g.add(cornice);

  // Warm illuminated storefront window + wood door (cozy warm glow without washing out characters)
  const frontZ = facingZ * (d / 2 + 0.06);
  const winMat = new THREE.MeshStandardMaterial({
    color: '#ffe8b8',
    emissive: '#ffbe66',
    emissiveIntensity: 0.55,
    roughness: 0.22,
    metalness: 0.12,
  });
  const storeWin = new THREE.Mesh(new THREE.BoxGeometry(w * 0.48, 4.2, 0.18), winMat);
  storeWin.position.set(-w * 0.14, 3.3, frontZ);
  g.add(storeWin);

  const doorMat = matPack.getMaterial('wood_dark', { repeat: [1, 2], normalScale: 1.1 });
  const door = new THREE.Mesh(new THREE.BoxGeometry(2.8, 5.4, 0.22), doorMat);
  door.position.set(w * 0.28, 2.7, frontZ);
  g.add(door);

  // Upper floor windows
  if (h >= 14) {
    for (let wx = -w * 0.3; wx <= w * 0.31; wx += w * 0.3) {
      const uw = new THREE.Mesh(new THREE.BoxGeometry(2.4, 3.0, 0.18), winMat);
      uw.position.set(wx, 11.2, frontZ);
      g.add(uw);
    }
  }

  // Awning
  if (awningColor) {
    const awnTex = makeAwningTexture(awningColor, '#f7f3eb');
    const awnMat = new THREE.MeshStandardMaterial({ map: awnTex, roughness: 0.8 });
    const awn = new THREE.Mesh(new THREE.BoxGeometry(w * 0.85, 0.4, 2.6), awnMat);
    awn.position.set(0, 6.4, facingZ * (d / 2 + 1.2));
    awn.rotation.x = facingZ * 0.28;
    awn.castShadow = true;
    g.add(awn);
  }

  // Sign board (unlit CanvasTexture so always legible)
  if (signText) {
    const sMat = new THREE.MeshBasicMaterial({ map: makeSignTexture(signText, awningColor || '#c92a2a') });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.78, 2.1), sMat);
    sign.position.set(0, 8.2, facingZ * (d / 2 + 0.18));
    if (facingZ < 0) sign.rotation.y = Math.PI;
    g.add(sign);
  }
  return g;
}

function makeStylizedLeafTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  // Soft sunlit-top to cool-teal-bottom painted leaf cluster gradient
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#8ed957');
  grad.addColorStop(0.55, '#3e994b');
  grad.addColorStop(1, '#1d5c46');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  // Hand-painted leaf brush dabs
  for (let i = 0; i < 140; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    ctx.fillStyle = y < 110 ? 'rgba(195,245,115,0.28)' : 'rgba(18,58,42,0.28)';
    ctx.beginPath();
    ctx.ellipse(x, y, 16, 8, (i % 6) * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let _sharedLeafMat = null;
function getStylizedLeafMat() {
  if (!_sharedLeafMat) {
    _sharedLeafMat = new THREE.MeshStandardMaterial({
      map: makeStylizedLeafTexture(),
      roughness: 0.78,
      metalness: 0.0,
    });
  }
  return _sharedLeafMat;
}

function createTree(x, z, matPack) {
  const g = new THREE.Group();
  g.position.set(x, 0.28, z);

  // Tapered stylized bark trunk + fork branch
  const barkMat = matPack.getMaterial('wood_dark', { repeat: [1, 2], normalScale: 1.2 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.68, 5.4, 10), barkMat);
  trunk.position.y = 2.7;
  trunk.castShadow = true;
  const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.30, 2.6, 8), barkMat);
  branch.position.set(0.85, 4.4, 0.2);
  branch.rotation.z = -0.62;
  branch.castShadow = true;
  g.add(trunk, branch);

  // Ghibli-style layered multi-puff canopy (smooth spheres clustered for soft backlit silhouettes)
  const leafMat = getStylizedLeafMat();
  const puffs = [
    [0.0, 6.7, 0.0, 2.35],
    [-1.4, 5.9, 0.6, 1.75],
    [1.55, 5.8, -0.4, 1.80],
    [0.4, 6.1, 1.45, 1.65],
    [-0.5, 6.2, -1.35, 1.60],
    [0.2, 7.9, 0.1, 1.55],
  ];
  for (const [px, py, pz, r] of puffs) {
    const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 2), leafMat);
    puff.position.set(px, py, pz);
    puff.scale.set(1.08, 0.86, 1.05);
    puff.castShadow = true;
    puff.receiveShadow = true;
    g.add(puff);
  }
  return g;
}

function createBushPlanter(x, z, matPack) {
  const g = new THREE.Group();
  g.position.set(x, 0.28, z);
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 0.9, 1.4),
    matPack.getMaterial('brick_warm', { repeat: [1, 0.5] }),
  );
  box.position.y = 0.45;
  box.castShadow = box.receiveShadow = true;
  g.add(box);

  const leafMat = getStylizedLeafMat();
  for (const [bx, by, bz, r] of [[-0.55, 1.15, 0, 0.72], [0.15, 1.32, 0.1, 0.82], [0.75, 1.12, -0.05, 0.65]]) {
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 2), leafMat);
    b.position.set(bx, by, bz);
    b.scale.set(1.1, 0.85, 1.0);
    b.castShadow = true;
    g.add(b);
  }
  return g;
}

function createStreetLamp(x, z) {
  const g = new THREE.Group();
  g.position.set(x, 0.28, z);
  const poleMat = new THREE.MeshStandardMaterial({ color: '#262b36', roughness: 0.4, metalness: 0.65 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 10.2, 10), poleMat);
  pole.position.y = 5.1;
  pole.castShadow = true;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.75, 0.55, 8), poleMat);
  cap.position.set(0, 10.95, 0);
  // Warm HDR-emissive lantern orb (glows with UnrealBloomPass!)
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 14, 12),
    new THREE.MeshStandardMaterial({
      color: '#fff4d2',
      emissive: '#ffbe55',
      emissiveIntensity: 2.6,
      roughness: 0.2,
    }),
  );
  bulb.position.set(0, 10.35, 0);
  g.add(pole, cap, bulb);
  return g;
}

function createCar(x, z, colorHex = '#2a6f97', matPack) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const bodyMat = matPack.getMaterial('metal_painted', { color: colorHex, repeat: [2, 1], normalScale: 0.7 });
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(7.6, 1.8, 3.6), bodyMat);
  chassis.position.y = 1.4;
  chassis.castShadow = true;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.5, 3.2), bodyMat);
  cabin.position.set(-0.3, 2.9, 0);
  cabin.castShadow = true;
  const wheelMat = new THREE.MeshStandardMaterial({ color: '#1b1d22', roughness: 0.85 });
  const wheelGeo = new THREE.CylinderGeometry(0.75, 0.75, 0.5, 14);
  wheelGeo.rotateX(Math.PI / 2);
  for (const [wx, wz] of [[-2.3, 1.8], [2.3, 1.8], [-2.3, -1.8], [2.3, -1.8]]) {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.position.set(wx, 0.75, wz);
    g.add(w);
  }
  g.add(chassis, cabin);
  return g;
}

export function buildMainStreet(scene, matPack) {
  const root = new THREE.Group();
  root.name = 'place_main_street';
  const ground = new THREE.Group();
  const buildings = new THREE.Group();
  const props = new THREE.Group();
  const foliage = new THREE.Group();
  root.add(ground, buildings, props, foliage);

  // Road (seamless PBR asphalt + road line decal)
  const roadMat = matPack.getMaterial('asphalt_road', { repeat: [14, 2], normalScale: 0.9 });
  const road = new THREE.Mesh(new THREE.BoxGeometry(110, 0.4, 14), roadMat);
  road.position.set(0, -0.2, 0);
  road.receiveShadow = true;
  ground.add(road);

  // Dashed road centre markings
  const stripeMat = new THREE.MeshStandardMaterial({ color: '#f2c14e', roughness: 0.75 });
  for (let sx = -48; sx <= 48; sx += 8) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.03, 0.35), stripeMat);
    dash.position.set(sx, 0.015, 0);
    dash.receiveShadow = true;
    ground.add(dash);
  }

  // Sidewalks (seamless PBR concrete pavers)
  const swMat = matPack.getMaterial('sidewalk_paver', { repeat: [18, 2], normalScale: 1.1 });
  for (const sz of [-10, 10]) {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(110, 0.56, 6.2), swMat);
    sw.position.set(0, 0, sz);
    sw.receiveShadow = true;
    ground.add(sw);
  }

  // Stylized grass apron
  const grass = new THREE.Mesh(
    new THREE.PlaneGeometry(240, 240),
    matPack.getMaterial('grass_stylized', { repeat: [32, 32], normalScale: 0.9 }),
  );
  grass.rotation.x = -Math.PI / 2;
  grass.position.y = -0.22;
  grass.receiveShadow = true;
  ground.add(grass);

  // North side storefronts (hero side, facing +Z)
  buildings.add(
    createBuilding({ x: -16, z: -18.5, w: 14, h: 16, d: 10, materialName: 'brick_warm', signText: 'BAKERY', awningColor: '#2b6cb0', facingZ: 1 }, matPack),
    createBuilding({ x: 0, z: -18.5, w: 16, h: 15, d: 10, materialName: 'brick_cream', signText: 'TOWN BURGERS', awningColor: '#c92a2a', facingZ: 1 }, matPack),
    createBuilding({ x: 16.5, z: -18.5, w: 15, h: 18, d: 10, materialName: 'plaster_painted', tint: '#8fa9bf', signText: 'MARKET', awningColor: '#2f855a', facingZ: 1 }, matPack),
  );

  // South side storefronts (backdrop across the street, facing -Z)
  buildings.add(
    createBuilding({ x: -14, z: 18.5, w: 15, h: 17, d: 10, materialName: 'brick_warm', tint: '#d9b5a6', awningColor: '#b7791f', facingZ: -1 }, matPack),
    createBuilding({ x: 3, z: 18.5, w: 16, h: 14, d: 10, materialName: 'plaster_painted', tint: '#9fb395', signText: 'CINEMA', awningColor: '#6b46c1', facingZ: -1 }, matPack),
    createBuilding({ x: 20, z: 18.5, w: 14, h: 16, d: 10, materialName: 'brick_cream', awningColor: '#c05621', facingZ: -1 }, matPack),
  );

  // Props (metallic painted cars)
  props.add(createCar(12, -4.4, '#d9483b', matPack));
  props.add(createCar(-14, 4.4, '#2b6cb0', matPack));

  // Ghibli radial-normal leaf-card trees, glowing blossom bush planters, grass tufts & lantern lamps
  const foliageSys = createFoliageSystem(matPack);
  foliage.add(
    foliageSys.createGhibliTree(-12.5, -7.8, 1.05),
    foliageSys.createGhibliTree(13.5, -7.8, 1.1),
    foliageSys.createGhibliTree(-16, 7.8, 1.0),
    foliageSys.createGhibliTree(14, 7.8, 0.95),
    foliageSys.createGhibliBushPlanter(-7.8, -12.4, true),
    foliageSys.createGhibliBushPlanter(7.8, -12.4, true),
    foliageSys.createGrassTuft(-11.2, 0.28, -8.3, 1.0),
    foliageSys.createGrassTuft(-13.4, 0.28, -7.4, 0.85),
    foliageSys.createGrassTuft(12.2, 0.28, -8.2, 0.95),
    foliageSys.createGrassTuft(14.5, 0.28, -7.5, 1.1),
    createStreetLamp(-9.5, -7.3),
    createStreetLamp(9.5, -7.3),
    createStreetLamp(0, 7.3),
  );

  scene.add(root);

  const ray = new THREE.Raycaster();
  const down = new THREE.Vector3(0, -1, 0);
  function getGroundY(x, z) {
    ray.set(new THREE.Vector3(x, 50, z), down);
    const hits = ray.intersectObjects(ground.children, true);
    return hits.length > 0 ? hits[0].point.y : 0;
  }

  const anchors = {
    hero_start: { pos: [0, 0.28, -9.2], yaw: 0 },
    friend_spot: { pos: [3.6, 0.28, -8.8], yaw: -0.45 },
    cafe_front: { pos: [-4.5, 0.28, -9.5], yaw: 0.2 },
    crosswalk: { pos: [0, 0, -2.0], yaw: 0 },
    crowd_1: { pos: [-6.5, 0.28, -8.6], yaw: 0.45 },
    crowd_2: { pos: [6.2, 0.28, -9.2], yaw: -0.4 },
    crowd_3: { pos: [-11.0, 0.28, -9.0], yaw: 0.2 },
  };

  return { root, ground, buildings, props, foliage, anchors, getGroundY, updateWind: foliageSys.updateWind };
}

export function buildParkCourtyard(scene, matPack) {
  const root = new THREE.Group();
  root.name = 'place_park';
  const ground = new THREE.Group();
  const buildings = new THREE.Group();
  const props = new THREE.Group();
  const foliage = new THREE.Group();
  root.add(ground, buildings, props, foliage);

  // Lush stylized grass_07 park lawn
  const lawn = new THREE.Mesh(
    new THREE.PlaneGeometry(180, 180),
    matPack.getMaterial('grass_stylized', { repeat: [26, 26], normalScale: 1.0 }),
  );
  lawn.rotation.x = -Math.PI / 2;
  lawn.receiveShadow = true;
  ground.add(lawn);

  // Winding cobblestone path (ground_tiles_21) + central plaza circle
  const cobbleMat = matPack.getMaterial('cobblestone', { repeat: [2.5, 10], normalScale: 1.15 });
  const mainPath = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.14, 52), cobbleMat);
  mainPath.position.set(0, 0.05, 0);
  mainPath.receiveShadow = true;
  ground.add(mainPath);

  const plazaMat = matPack.getMaterial('cobblestone', { repeat: [4, 4], normalScale: 1.15 });
  const plaza = new THREE.Mesh(new THREE.CylinderGeometry(7.8, 8.0, 0.16, 28), plazaMat);
  plaza.position.set(0, 0.06, -4);
  plaza.receiveShadow = true;
  ground.add(plaza);

  // Low brick park wall in the background (bricks_wall_03)
  const wallMat = matPack.getMaterial('brick_warm', { repeat: [12, 1.2], normalScale: 1.1 });
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(58, 3.2, 1.4), wallMat);
  backWall.position.set(0, 1.6, -20);
  backWall.castShadow = backWall.receiveShadow = true;
  buildings.add(backWall);

  // Cozy wooden park gazebo / pavilion with roof_tiles_02 shingles
  const gazebo = new THREE.Group();
  gazebo.position.set(11.5, 0, -11.5);
  const deckMat = matPack.getMaterial('wood_planks', { repeat: [2, 2], normalScale: 1.0 });
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.8, 0.45, 8), deckMat);
  deck.position.y = 0.22;
  deck.receiveShadow = true;
  gazebo.add(deck);
  const postMat = matPack.getMaterial('wood_dark', { repeat: [1, 2] });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 5.6, 8), postMat);
    post.position.set(Math.cos(a) * 3.8, 3.0, Math.sin(a) * 3.8);
    post.castShadow = true;
    gazebo.add(post);
  }
  const roofMat = matPack.getMaterial('roof_shingles', { repeat: [4, 2], normalScale: 1.2 });
  const roof = new THREE.Mesh(new THREE.ConeGeometry(5.6, 3.0, 8), roofMat);
  roof.position.y = 7.2;
  roof.castShadow = true;
  gazebo.add(roof);
  buildings.add(gazebo);

  // Park benches along the plaza
  const benchMat = matPack.getMaterial('wood_planks', { repeat: [2, 1] });
  const legMat = matPack.getMaterial('metal_painted', { color: '#2b303a', repeat: [1, 1] });
  const addBench = (x, z, yaw) => {
    const b = new THREE.Group();
    b.position.set(x, 0.14, z);
    b.rotation.y = yaw;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.25, 1.1), benchMat);
    seat.position.y = 1.15; seat.castShadow = seat.receiveShadow = true;
    const back = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.0, 0.2), benchMat);
    back.position.set(0, 1.85, -0.48); back.rotation.x = -0.15; back.castShadow = true;
    const l1 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.15, 1.0), legMat);
    l1.position.set(-1.5, 0.57, 0);
    const l2 = l1.clone(); l2.position.x = 1.5;
    b.add(seat, back, l1, l2);
    props.add(b);
  };
  addBench(-6.4, -2.5, Math.PI / 2.3);
  addBench(6.4, -2.5, -Math.PI / 2.3);

  // Rich Ghibli foliage: Hero Giant Whispering Tree + sakura & golden grove + glowing blossom bushes
  const foliageSys = createFoliageSystem(matPack);
  foliage.add(
    // Giant Hero Whispering Tree behind the plaza
    foliageSys.createGhibliTree(0.0, -13.2, 1.45, 'green'),
    // Framing grove trees (sakura & golden accents!)
    foliageSys.createGhibliTree(-9.8, -10.5, 1.15, 'sakura'),
    foliageSys.createGhibliTree(-13.5, -2.5, 1.05, 'green'),
    foliageSys.createGhibliTree(9.5, -3.5, 1.1, 'golden'),
    foliageSys.createGhibliTree(-7.5, 6.5, 0.95, 'green'),
    foliageSys.createGhibliTree(8.2, 7.2, 1.05, 'sakura'),
    // Glowing blossom bush planters framing the cobblestone path
    foliageSys.createGhibliBushPlanter(-4.8, -8.5, true),
    foliageSys.createGhibliBushPlanter(4.8, -8.5, true),
    foliageSys.createGhibliBushPlanter(-5.2, 2.2, true),
    foliageSys.createGhibliBushPlanter(5.2, 2.2, true),
    // Stylized grass tufts along the path edges & tree roots
    foliageSys.createGrassTuft(-3.6, 0.05, -5.5, 1.15),
    foliageSys.createGrassTuft(3.7, 0.05, -6.0, 1.0),
    foliageSys.createGrassTuft(-3.5, 0.05, -0.5, 1.05),
    foliageSys.createGrassTuft(3.6, 0.05, 0.2, 0.95),
    foliageSys.createGrassTuft(-1.8, 0.05, -11.5, 1.3),
    foliageSys.createGrassTuft(2.1, 0.05, -11.8, 1.2),
    foliageSys.createGrassTuft(-4.0, 0.05, 4.5, 1.1),
    foliageSys.createGrassTuft(4.1, 0.05, 4.8, 1.0),
    // Warm glowing park lanterns
    createStreetLamp(-4.5, -5.5),
    createStreetLamp(4.5, -5.5),
    createStreetLamp(-4.2, 5.5),
    createStreetLamp(4.2, 5.5),
  );

  scene.add(root);

  const ray = new THREE.Raycaster();
  const down = new THREE.Vector3(0, -1, 0);
  function getGroundY(x, z) {
    ray.set(new THREE.Vector3(x, 50, z), down);
    const hits = ray.intersectObjects(ground.children, true);
    return hits.length > 0 ? hits[0].point.y : 0;
  }

  const anchors = {
    path_start: { pos: [0, 0.14, 3.5], yaw: Math.PI },
    plaza_center: { pos: [0, 0.14, -3.5], yaw: 0 },
    friend_park: { pos: [3.2, 0.14, -4.2], yaw: -0.55 },
    jogger_left: { pos: [-4.2, 0.14, -5.8], yaw: 0.45 },
    tree_spot: { pos: [0, 0.14, -10.0], yaw: 0 },
  };

  return { root, ground, buildings, props, foliage, anchors, getGroundY, updateWind: foliageSys.updateWind };
}

export function buildBedroom(scene, matPack) {
  const root = new THREE.Group();
  root.name = 'place_bedroom';
  const ground = new THREE.Group();
  const buildings = new THREE.Group();
  const props = new THREE.Group();
  const foliage = new THREE.Group();
  root.add(ground, buildings, props, foliage);

  // Warm wood_planks floor + apron extending forward so wide shots never show void
  const floorMat = matPack.getMaterial('wood_planks', { repeat: [6, 6], normalScale: 0.9 });
  const floor = new THREE.Mesh(new THREE.BoxGeometry(28, 0.4, 26), floorMat);
  floor.position.set(0, -0.2, 2);
  floor.receiveShadow = true;
  ground.add(floor);

  // Cozy rug
  const rug = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 0.06, 5.2),
    new THREE.MeshStandardMaterial({ color: '#c85a47', roughness: 0.95 }),
  );
  rug.position.set(0.5, 0.03, -2.5);
  rug.receiveShadow = true;
  ground.add(rug);

  // 3 film-set walls (open fourth wall on +Z for cameras)
  const wallMat = matPack.getMaterial('plaster_painted', { color: '#e8dfd1', repeat: [4, 2], normalScale: 0.8 });
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(18, 11, 0.6), wallMat);
  backWall.position.set(0, 5.5, -8.5);
  backWall.receiveShadow = true;
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.6, 11, 14), wallMat);
  leftWall.position.set(-9, 5.5, -1.5);
  leftWall.receiveShadow = true;
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.6, 11, 14), wallMat);
  rightWall.position.set(9, 5.5, -1.5);
  rightWall.receiveShadow = true;
  buildings.add(backWall, leftWall, rightWall);

  // Back wall glowing window (with solid backWall behind it acting as invisible window blocker)
  const winGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(4.6, 3.8),
    new THREE.MeshStandardMaterial({ color: '#cfe8ff', emissive: '#9ecbff', emissiveIntensity: 0.65, roughness: 0.2 }),
  );
  winGlow.position.set(0, 6.2, -8.15);
  props.add(winGlow);

  // Bed (left-back)
  const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.1, 6.8), matPack.getMaterial('wood_dark', { repeat: [1, 1] }));
  bedFrame.position.set(-5.6, 0.55, -4.6);
  bedFrame.castShadow = bedFrame.receiveShadow = true;
  const mattress = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.7, 6.3), new THREE.MeshStandardMaterial({ color: '#f5f0e6', roughness: 0.9 }));
  mattress.position.set(-5.6, 1.35, -4.6);
  const blanket = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.75, 4.2), new THREE.MeshStandardMaterial({ color: '#3b6ea5', roughness: 0.88 }));
  blanket.position.set(-5.6, 1.4, -3.5);
  const pillow = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.5, 1.3), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 }));
  pillow.position.set(-5.6, 1.85, -6.9);
  props.add(bedFrame, mattress, blanket, pillow);

  // Desk & warm bedside lamp (right-back)
  const desk = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.4, 2.4), matPack.getMaterial('wood_planks', { repeat: [2, 1] }));
  desk.position.set(5.2, 1.2, -6.8);
  desk.castShadow = desk.receiveShadow = true;
  const lampShade = new THREE.Mesh(
    new THREE.ConeGeometry(0.65, 0.9, 12),
    new THREE.MeshStandardMaterial({ color: '#ffe6b3', emissive: '#ffbd59', emissiveIntensity: 1.5 }),
  );
  lampShade.position.set(6.4, 3.3, -6.8);
  const lampLight = new THREE.PointLight('#ffbf69', 2.4, 20, 1.4);
  lampLight.position.set(6.4, 3.0, -6.2);
  props.add(desk, lampShade, lampLight);

  const anchors = {
    bed_side: { pos: [-2.2, 0, -4.2], yaw: 0.35 },
    room_center: { pos: [0.5, 0, -2.5], yaw: 0 },
    desk_spot: { pos: [4.8, 0, -4.5], yaw: -0.35 },
    door_entry: { pos: [5.5, 0, 1.0], yaw: -0.6 },
  };

  scene.add(root);
  return { root, ground, buildings, props, foliage, anchors, getGroundY: () => 0 };
}

export function buildDinerInterior(scene, matPack) {
  const root = new THREE.Group();
  root.name = 'place_diner';
  const ground = new THREE.Group();
  const buildings = new THREE.Group();
  const props = new THREE.Group();
  const foliage = new THREE.Group();
  root.add(ground, buildings, props, foliage);

  // Stylized diner_tile floor + open apron
  const floorMat = matPack.getMaterial('diner_tile', { repeat: [7, 6], normalScale: 0.9 });
  const floor = new THREE.Mesh(new THREE.BoxGeometry(30, 0.4, 26), floorMat);
  floor.position.set(0, -0.2, 2);
  floor.receiveShadow = true;
  ground.add(floor);

  // 3 film-set walls (brick_warm back wall + plaster side walls, open +Z for cameras)
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(22, 11, 0.6), matPack.getMaterial('brick_warm', { repeat: [5, 2.5], normalScale: 1.1 }));
  backWall.position.set(0, 5.5, -9.5);
  backWall.receiveShadow = true;
  const sideMat = matPack.getMaterial('plaster_painted', { color: '#f2e8d5', repeat: [3, 2] });
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.6, 11, 15), sideMat);
  leftWall.position.set(-11, 5.5, -2);
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.6, 11, 15), sideMat);
  rightWall.position.set(11, 5.5, -2);
  buildings.add(backWall, leftWall, rightWall);

  // Menu board on back wall
  const menuBoard = new THREE.Mesh(
    new THREE.PlaneGeometry(8.5, 2.4),
    new THREE.MeshBasicMaterial({ map: makeSignTexture('BURGERS  $5', '#1e2430', '#ffd166') }),
  );
  menuBoard.position.set(0, 7.6, -9.1);
  props.add(menuBoard);

  // Diner counter
  const counterBase = new THREE.Mesh(new THREE.BoxGeometry(12, 2.8, 2.4), matPack.getMaterial('wood_dark', { repeat: [4, 1] }));
  counterBase.position.set(0, 1.4, -5.8);
  counterBase.castShadow = counterBase.receiveShadow = true;
  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(12.4, 0.25, 2.8), matPack.getMaterial('metal_painted', { color: '#dce3eb', repeat: [3, 1] }));
  counterTop.position.set(0, 2.92, -5.8);
  props.add(counterBase, counterTop);

  // Warm hanging pendant lamps
  for (const lx of [-4, 0, 4]) {
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 12, 10),
      new THREE.MeshStandardMaterial({ color: '#fff2cc', emissive: '#ffbd59', emissiveIntensity: 2.2 }),
    );
    orb.position.set(lx, 8.6, -5.5);
    const pl = new THREE.PointLight('#ffbf69', 1.8, 22, 1.4);
    pl.position.set(lx, 7.8, -5.0);
    props.add(orb, pl);
  }

  const anchors = {
    counter_staff: { pos: [0, 0, -7.8], yaw: 0 },
    counter_front: { pos: [0, 0, -3.2], yaw: Math.PI },
    diner_hero: { pos: [-1.8, 0, -2.6], yaw: 0.35 },
    diner_friend: { pos: [2.2, 0, -2.6], yaw: -0.45 },
    booth_left: { pos: [-6.8, 0, -2.0], yaw: 0.6 },
    booth_right: { pos: [6.8, 0, -2.0], yaw: -0.6 },
  };

  scene.add(root);
  return { root, ground, buildings, props, foliage, anchors, getGroundY: () => 0 };
}
