import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createFoliageSystem } from './foliage.js';

/**
 * BoxGeometry with world-space proportional UVs on all 6 faces so PBR textures
 * never stretch, squish, or rotate inconsistently regardless of box aspect ratio.
 */
export function makeWorldUVBox(w, h, d, tileU = 4.0, tileV = 4.0) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv;
  // Face order in BoxGeometry: +X (d,h), -X (d,h), +Y (w,d), -Y (w,d), +Z (w,h), -Z (w,h)
  const scales = [
    [d / tileU, h / tileV],
    [d / tileU, h / tileV],
    [w / tileU, d / tileV],
    [w / tileU, d / tileV],
    [w / tileU, h / tileV],
    [w / tileU, h / tileV],
  ];
  for (let f = 0; f < 6; f++) {
    const [su, sv] = scales[f];
    for (let v = 0; v < 4; v++) {
      const idx = f * 4 + v;
      uv.setXY(idx, uv.getX(idx) * su, uv.getY(idx) * sv);
    }
  }
  uv.needsUpdate = true;
  return geo;
}

function makeSignTexture(title, bg = '#c92a2a', fg = '#fff9db') {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 256);
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 14;
  ctx.strokeRect(16, 16, 992, 224);
  ctx.fillStyle = fg;
  ctx.font = '900 108px "CaptionDisplay", "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.4)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 5;
  ctx.fillText(title, 512, 134);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeAwningTexture(c1, c2) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? c1 : c2;
    ctx.fillRect(i * 64, 0, 64, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFramedWindow(w, h, frameMat, glassMat, mullions = true) {
  const g = new THREE.Group();
  const frameT = 0.22;
  const frameD = 0.34;
  const top = new THREE.Mesh(new THREE.BoxGeometry(w + frameT * 2, frameT, frameD), frameMat);
  top.position.y = h / 2 + frameT / 2;
  const bot = new THREE.Mesh(new THREE.BoxGeometry(w + frameT * 2 + 0.24, frameT * 1.25, frameD + 0.16), frameMat);
  bot.position.set(0, -h / 2 - frameT / 2, 0.06);
  const left = new THREE.Mesh(new THREE.BoxGeometry(frameT, h, frameD), frameMat);
  left.position.x = -w / 2 - frameT / 2;
  const right = new THREE.Mesh(new THREE.BoxGeometry(frameT, h, frameD), frameMat);
  right.position.x = w / 2 + frameT / 2;
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glassMat);
  glass.position.z = -0.04;
  g.add(top, bot, left, right, glass);

  if (mullions) {
    const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.11, h, 0.18), frameMat);
    const hBar = new THREE.Mesh(new THREE.BoxGeometry(w, 0.11, 0.18), frameMat);
    g.add(vBar, hBar);
  }
  return g;
}

function createBuilding({ x, z, w, h, d, materialName = 'brick_warm', tint, signText, awningColor, facingZ = 1 }, matPack) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);

  // Main building body with world-scaled UVs (zero brick/plaster stretching on any face)
  const wallMat = matPack.getMaterial(materialName, {
    repeat: [1, 1],
    color: tint,
    normalScale: 1.15,
  });
  const body = new THREE.Mesh(makeWorldUVBox(w, h, d, 5.2, 5.2), wallMat);
  body.name = `building_${signText || 'block'}`;
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Stone base plinth
  const trimMat = matPack.getMaterial('plaster_painted', { color: '#e6dfd5', repeat: [1, 1], normalScale: 0.8 });
  const plinth = new THREE.Mesh(makeWorldUVBox(w + 0.3, 1.1, d + 0.3, 4, 4), trimMat);
  plinth.position.y = 0.55;
  plinth.receiveShadow = true;
  g.add(plinth);

  // Two-tier roof cornice + shingled parapet cap
  const corniceLower = new THREE.Mesh(makeWorldUVBox(w + 0.5, 0.45, d + 0.5, 4, 4), trimMat);
  corniceLower.position.y = h + 0.22;
  corniceLower.castShadow = true;
  const corniceUpper = new THREE.Mesh(makeWorldUVBox(w + 0.9, 0.55, d + 0.9, 4, 4), trimMat);
  corniceUpper.position.y = h + 0.72;
  corniceUpper.castShadow = true;
  const roofCap = new THREE.Mesh(
    makeWorldUVBox(w + 0.2, 0.5, d + 0.2, 4, 4),
    matPack.getMaterial('roof_shingles', { repeat: [1, 1], normalScale: 1.15 }),
  );
  roofCap.position.y = h + 1.2;
  g.add(corniceLower, corniceUpper, roofCap);

  // Front facade elements
  const frontZ = facingZ * (d / 2 + 0.08);
  const frameMat = matPack.getMaterial('wood_dark', { repeat: [1, 1], normalScale: 0.9 });
  const winMat = new THREE.MeshStandardMaterial({
    color: '#ffe8b8',
    emissive: '#ffbe66',
    emissiveIntensity: 0.55,
    roughness: 0.18,
    metalness: 0.15,
  });

  // Recessed framed storefront display window
  const storeWin = createFramedWindow(w * 0.44, 4.0, frameMat, winMat, true);
  storeWin.position.set(-w * 0.16, 3.4, frontZ);
  if (facingZ < 0) storeWin.rotation.y = Math.PI;
  g.add(storeWin);

  // Framed wood door with brass handle + doorstep
  const doorGroup = new THREE.Group();
  doorGroup.position.set(w * 0.28, 2.75, frontZ);
  if (facingZ < 0) doorGroup.rotation.y = Math.PI;
  const doorLeaf = new THREE.Mesh(makeWorldUVBox(2.5, 5.1, 0.22, 3, 3), frameMat);
  const doorFrame = new THREE.Mesh(makeWorldUVBox(2.9, 5.35, 0.18, 3, 3), trimMat);
  doorFrame.position.z = -0.05;
  const doorGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.8), winMat);
  doorGlass.position.set(0, 0.95, 0.12);
  const handle = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 10, 8),
    new THREE.MeshStandardMaterial({ color: '#f5c542', roughness: 0.25, metalness: 0.85 }),
  );
  handle.position.set(0.85, -0.1, 0.2);
  const step = new THREE.Mesh(makeWorldUVBox(3.1, 0.28, 0.7, 3, 3), trimMat);
  step.position.set(0, -2.58, 0.25);
  doorGroup.add(doorFrame, doorLeaf, doorGlass, handle, step);
  g.add(doorGroup);

  // Upper floor framed windows
  if (h >= 14) {
    for (let wx = -w * 0.3; wx <= w * 0.31; wx += w * 0.3) {
      const uw = createFramedWindow(2.2, 2.8, frameMat, winMat, true);
      uw.position.set(wx, 11.2, frontZ);
      if (facingZ < 0) uw.rotation.y = Math.PI;
      g.add(uw);
    }
  }

  // Striped awning with front valance & side support brackets
  if (awningColor) {
    const awnTex = makeAwningTexture(awningColor, '#f7f3eb');
    const awnMat = new THREE.MeshStandardMaterial({ map: awnTex, roughness: 0.82 });
    const awn = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, 0.28, 2.5), awnMat);
    awn.position.set(0, 6.45, facingZ * (d / 2 + 1.15));
    awn.rotation.x = facingZ * 0.26;
    awn.castShadow = true;
    const valance = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, 0.42, 0.12), awnMat);
    valance.position.set(0, 5.98, facingZ * (d / 2 + 2.34));
    g.add(awn, valance);
  }

  // Framed storefront signboard (lit MeshStandardMaterial with subtle emissive so it reads cleanly day & night)
  if (signText) {
    const signTex = makeSignTexture(signText, awningColor || '#c92a2a');
    const signGroup = new THREE.Group();
    signGroup.position.set(0, 8.2, facingZ * (d / 2 + 0.2));
    if (facingZ < 0) signGroup.rotation.y = Math.PI;
    const signBacking = new THREE.Mesh(new THREE.BoxGeometry(w * 0.80, 2.25, 0.24), frameMat);
    const signFace = new THREE.Mesh(
      new THREE.PlaneGeometry(w * 0.76, 2.02),
      new THREE.MeshStandardMaterial({
        map: signTex,
        emissiveMap: signTex,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: 0.25,
        roughness: 0.45,
      }),
    );
    signFace.position.z = 0.13;
    signGroup.add(signBacking, signFace);
    g.add(signGroup);
  }

  return g;
}

function createStreetLamp(x, z, withLight = true) {
  const g = new THREE.Group();
  g.position.set(x, 0.28, z);
  const poleMat = new THREE.MeshStandardMaterial({ color: '#262b36', roughness: 0.38, metalness: 0.7 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.46, 0.9, 10), poleMat);
  base.position.y = 0.45;
  base.castShadow = true;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 9.6, 10), poleMat);
  pole.position.y = 5.4;
  pole.castShadow = true;
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.24, 0.32, 10), poleMat);
  collar.position.y = 9.9;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.78, 0.58, 8), poleMat);
  cap.position.y = 11.0;
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.52, 14, 12),
    new THREE.MeshStandardMaterial({
      color: '#fff4d2',
      emissive: '#ffbe55',
      emissiveIntensity: 2.2,
      roughness: 0.2,
    }),
  );
  bulb.position.y = 10.4;
  g.add(base, pole, collar, cap, bulb);

  if (withLight) {
    const pl = new THREE.PointLight('#ffbf69', 1.8, 22, 1.5);
    pl.position.set(0, 9.6, 0);
    g.add(pl);
  }
  return g;
}

function createCar(x, z, colorHex = '#2a6f97', matPack) {
  const g = new THREE.Group();
  g.name = 'parked_car';
  g.position.set(x, 0, z);

  const bodyMat = matPack.getMaterial('metal_painted', { color: colorHex, repeat: [1, 1], normalScale: 0.55, roughness: 0.35, metalness: 0.45 });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#1b2b3a', roughness: 0.12, metalness: 0.85 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: '#d8dee9', roughness: 0.22, metalness: 0.9 });
  const headlightMat = new THREE.MeshStandardMaterial({ color: '#fff8dc', emissive: '#ffe082', emissiveIntensity: 1.8 });
  const taillightMat = new THREE.MeshStandardMaterial({ color: '#ff3b30', emissive: '#ff2d20', emissiveIntensity: 1.4 });

  // Sculpted rounded lower body + cabin
  const chassis = new THREE.Mesh(new RoundedBoxGeometry(7.6, 1.65, 3.6, 3, 0.28), bodyMat);
  chassis.position.y = 1.38;
  chassis.castShadow = chassis.receiveShadow = true;

  const cabin = new THREE.Mesh(new RoundedBoxGeometry(4.2, 1.45, 3.15, 3, 0.26), bodyMat);
  cabin.position.set(-0.25, 2.72, 0);
  cabin.castShadow = cabin.receiveShadow = true;

  // Front & rear windshields + side windows
  const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.05, 2.75), glassMat);
  frontGlass.position.set(1.82, 2.66, 0);
  frontGlass.rotation.z = 0.16;
  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.02, 2.75), glassMat);
  rearGlass.position.set(-2.30, 2.66, 0);
  rearGlass.rotation.z = -0.16;
  const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.96, 3.22), glassMat);
  sideGlass.position.set(-0.25, 2.68, 0);

  // Chrome bumpers
  const frontBumper = new THREE.Mesh(new RoundedBoxGeometry(0.45, 0.38, 3.68, 2, 0.08), chromeMat);
  frontBumper.position.set(3.72, 0.82, 0);
  const rearBumper = frontBumper.clone();
  rearBumper.position.x = -3.72;

  // Headlights & taillights
  for (const lz of [-1.15, 1.15]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.38, 0.62), headlightMat);
    hl.position.set(3.78, 1.48, lz);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.36, 0.62), taillightMat);
    tl.position.set(-3.78, 1.48, lz);
    g.add(hl, tl);
  }

  // Wheels with silver hubcaps
  const tireMat = new THREE.MeshStandardMaterial({ color: '#1b1d22', roughness: 0.88 });
  const tireGeo = new THREE.CylinderGeometry(0.76, 0.76, 0.48, 16);
  tireGeo.rotateX(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.52, 12);
  rimGeo.rotateX(Math.PI / 2);
  for (const [wx, wz] of [[-2.25, 1.72], [2.25, 1.72], [-2.25, -1.72], [2.25, -1.72]]) {
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.position.set(wx, 0.76, wz);
    tire.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, chromeMat);
    rim.position.set(wx, 0.76, wz);
    g.add(tire, rim);
  }

  g.add(chassis, cabin, frontGlass, rearGlass, sideGlass, frontBumper, rearBumper);
  return g;
}

function createFireHydrant(x, z) {
  const g = new THREE.Group();
  g.name = 'fire_hydrant';
  g.position.set(x, 0.28, z);
  const redMat = new THREE.MeshStandardMaterial({ color: '#d93829', roughness: 0.42, metalness: 0.35 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 1.25, 12), redMat);
  body.position.y = 0.62;
  body.castShadow = true;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.29, 12, 8), redMat);
  dome.position.y = 1.25;
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.78, 10), redMat);
  nozzle.rotation.z = Math.PI / 2;
  nozzle.position.y = 0.88;
  g.add(body, dome, nozzle);
  return g;
}

function createTrashBin(x, z, matPack) {
  const g = new THREE.Group();
  g.name = 'trash_bin';
  g.position.set(x, 0.28, z);
  const mat = matPack.getMaterial('metal_painted', { color: '#3b4a5e', repeat: [1, 1], roughness: 0.5, metalness: 0.55 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.42, 1.45, 12), mat);
  body.position.y = 0.72;
  body.castShadow = true;
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.14, 12), mat);
  lid.position.y = 1.48;
  g.add(body, lid);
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

  // Road with world-scaled PBR asphalt
  const roadMat = matPack.getMaterial('asphalt_road', { repeat: [1, 1], normalScale: 0.9 });
  const road = new THREE.Mesh(makeWorldUVBox(110, 0.4, 14, 7.5, 7.5), roadMat);
  road.position.set(0, -0.2, 0);
  road.receiveShadow = true;
  ground.add(road);

  // Dashed road centre markings + crosswalk zebra stripes
  const stripeMat = new THREE.MeshStandardMaterial({ color: '#f2c14e', roughness: 0.75 });
  for (let sx = -48; sx <= 48; sx += 8) {
    if (Math.abs(sx) < 5) continue;
    const dash = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.03, 0.35), stripeMat);
    dash.position.set(sx, 0.015, 0);
    dash.receiveShadow = true;
    ground.add(dash);
  }
  const whitePaint = new THREE.MeshStandardMaterial({ color: '#f1f3f5', roughness: 0.8 });
  for (let cz = -5.2; cz <= 5.21; cz += 1.7) {
    const zebra = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.025, 0.82), whitePaint);
    zebra.position.set(0, 0.013, cz);
    zebra.receiveShadow = true;
    ground.add(zebra);
  }

  // Sidewalks with world-scaled concrete pavers + raised stone curbs
  const swMat = matPack.getMaterial('sidewalk_paver', { repeat: [1, 1], normalScale: 1.05 });
  const curbMat = matPack.getMaterial('plaster_painted', { color: '#d0cdc7', repeat: [1, 1], normalScale: 0.8 });
  for (const sz of [-10, 10]) {
    const sw = new THREE.Mesh(makeWorldUVBox(110, 0.56, 6.2, 5.5, 5.5), swMat);
    sw.position.set(0, 0, sz);
    sw.receiveShadow = true;
    const curb = new THREE.Mesh(makeWorldUVBox(110, 0.34, 0.36, 4, 4), curbMat);
    curb.position.set(0, 0.14, sz > 0 ? 6.95 : -6.95);
    curb.receiveShadow = true;
    ground.add(sw, curb);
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

  // Street props (clear of all character anchors)
  props.add(
    createCar(12, -4.4, '#d9483b', matPack),
    createCar(-14, 4.4, '#2b6cb0', matPack),
    createFireHydrant(-8.4, -7.45),
    createTrashBin(8.4, -7.45, matPack),
  );

  // Ghibli trees, blossom planters, grass tufts & practical street lamps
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
    createStreetLamp(-9.5, -7.3, true),
    createStreetLamp(9.5, -7.3, true),
    createStreetLamp(0, 7.3, true),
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

  // Lush stylized grass park lawn
  const lawn = new THREE.Mesh(
    new THREE.PlaneGeometry(180, 180),
    matPack.getMaterial('grass_stylized', { repeat: [26, 26], normalScale: 1.0 }),
  );
  lawn.rotation.x = -Math.PI / 2;
  lawn.receiveShadow = true;
  ground.add(lawn);

  // Cobblestone path + central stone plaza with stone curb ring
  const cobbleMat = matPack.getMaterial('cobblestone', { repeat: [1, 1], normalScale: 1.15 });
  const mainPath = new THREE.Mesh(makeWorldUVBox(6.4, 0.14, 52, 3.6, 3.6), cobbleMat);
  mainPath.position.set(0, 0.05, 0);
  mainPath.receiveShadow = true;
  ground.add(mainPath);

  const plazaMat = matPack.getMaterial('cobblestone', { repeat: [4, 4], normalScale: 1.15 });
  const plaza = new THREE.Mesh(new THREE.CylinderGeometry(7.8, 8.0, 0.16, 32), plazaMat);
  plaza.position.set(0, 0.06, -4);
  plaza.receiveShadow = true;
  const plazaCurb = new THREE.Mesh(
    new THREE.TorusGeometry(7.9, 0.18, 8, 36),
    matPack.getMaterial('sidewalk_paver', { repeat: [12, 1], normalScale: 0.9 }),
  );
  plazaCurb.rotation.x = Math.PI / 2;
  plazaCurb.position.set(0, 0.14, -4);
  ground.add(plaza, plazaCurb);

  // Brick park wall with stone coping cap & pilasters (world-scaled UVs)
  const wallMat = matPack.getMaterial('brick_warm', { repeat: [1, 1], normalScale: 1.1 });
  const stoneCapMat = matPack.getMaterial('plaster_painted', { color: '#dcd5c9', repeat: [1, 1], normalScale: 0.85 });
  const backWall = new THREE.Mesh(makeWorldUVBox(58, 3.2, 1.4, 4.5, 4.5), wallMat);
  backWall.name = 'park_back_wall';
  backWall.position.set(0, 1.6, -20);
  backWall.castShadow = backWall.receiveShadow = true;
  const wallCap = new THREE.Mesh(makeWorldUVBox(58.4, 0.32, 1.7, 4, 4), stoneCapMat);
  wallCap.position.set(0, 3.36, -20);
  buildings.add(backWall, wallCap);
  for (let px = -24; px <= 24; px += 8) {
    const pilaster = new THREE.Mesh(makeWorldUVBox(1.4, 3.6, 1.9, 4, 4), wallMat);
    pilaster.position.set(px, 1.8, -20);
    pilaster.castShadow = pilaster.receiveShadow = true;
    const pCap = new THREE.Mesh(makeWorldUVBox(1.75, 0.34, 2.2, 4, 4), stoneCapMat);
    pCap.position.set(px, 3.75, -20);
    buildings.add(pilaster, pCap);
  }

  // Ornate wooden park gazebo with railings, shingled roof & finial
  const gazebo = new THREE.Group();
  gazebo.position.set(11.5, 0, -11.5);
  const deckMat = matPack.getMaterial('wood_planks', { repeat: [2, 2], normalScale: 1.0 });
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.8, 0.45, 8), deckMat);
  deck.position.y = 0.22;
  deck.receiveShadow = true;
  gazebo.add(deck);
  const postMat = matPack.getMaterial('wood_dark', { repeat: [1, 1] });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 5.6, 8), postMat);
    post.position.set(Math.cos(a) * 3.8, 3.0, Math.sin(a) * 3.8);
    post.castShadow = true;
    gazebo.add(post);
    // Wooden railing between posts (leave front opening)
    if (i !== 2) {
      const aNext = ((i + 1) / 6) * Math.PI * 2;
      const mx = (Math.cos(a) + Math.cos(aNext)) * 1.9;
      const mz = (Math.sin(a) + Math.sin(aNext)) * 1.9;
      const rail = new THREE.Mesh(makeWorldUVBox(3.7, 0.22, 0.18, 3, 3), postMat);
      rail.position.set(mx, 1.55, mz);
      rail.rotation.y = -Math.atan2(Math.sin(aNext) - Math.sin(a), Math.cos(aNext) - Math.cos(a));
      gazebo.add(rail);
    }
  }
  const roofMat = matPack.getMaterial('roof_shingles', { repeat: [4, 2], normalScale: 1.2 });
  const roof = new THREE.Mesh(new THREE.ConeGeometry(5.6, 3.0, 8), roofMat);
  roof.position.y = 7.2;
  roof.castShadow = true;
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), postMat);
  finial.position.y = 8.85;
  gazebo.add(roof, finial);
  buildings.add(gazebo);

  // Detailed slatted park benches with armrests
  const benchMat = matPack.getMaterial('wood_planks', { repeat: [1, 1] });
  const legMat = matPack.getMaterial('metal_painted', { color: '#2b303a', repeat: [1, 1], metalness: 0.6 });
  const addBench = (x, z, yaw) => {
    const b = new THREE.Group();
    b.name = 'park_bench';
    b.position.set(x, 0.14, z);
    b.rotation.y = yaw;
    for (const sz of [-0.28, 0.24]) {
      const slat = new THREE.Mesh(makeWorldUVBox(3.8, 0.16, 0.44, 3, 3), benchMat);
      slat.position.set(0, 1.12, sz);
      slat.castShadow = slat.receiveShadow = true;
      b.add(slat);
    }
    for (const by of [1.62, 2.04]) {
      const bSlat = new THREE.Mesh(makeWorldUVBox(3.8, 0.34, 0.14, 3, 3), benchMat);
      bSlat.position.set(0, by, -0.50);
      bSlat.rotation.x = -0.15;
      bSlat.castShadow = true;
      b.add(bSlat);
    }
    for (const lx of [-1.55, 1.55]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.12, 1.05), legMat);
      leg.position.set(lx, 0.56, 0);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 1.0), legMat);
      arm.position.set(lx, 1.56, 0);
      b.add(leg, arm);
    }
    props.add(b);
  };
  addBench(-6.4, -2.5, Math.PI / 2.3);
  addBench(6.4, -2.5, -Math.PI / 2.3);

  // Rich Ghibli foliage & warm park lanterns
  const foliageSys = createFoliageSystem(matPack);
  foliage.add(
    foliageSys.createGhibliTree(0.0, -13.2, 1.45, 'green'),
    foliageSys.createGhibliTree(-9.8, -10.5, 1.15, 'sakura'),
    foliageSys.createGhibliTree(-13.5, -2.5, 1.05, 'green'),
    foliageSys.createGhibliTree(9.5, -3.5, 1.1, 'golden'),
    foliageSys.createGhibliTree(-7.5, 6.5, 0.95, 'green'),
    foliageSys.createGhibliTree(8.2, 7.2, 1.05, 'sakura'),
    foliageSys.createGhibliBushPlanter(-4.8, -8.5, true),
    foliageSys.createGhibliBushPlanter(4.8, -8.5, true),
    foliageSys.createGhibliBushPlanter(-5.2, 2.2, true),
    foliageSys.createGhibliBushPlanter(5.2, 2.2, true),
    foliageSys.createGrassTuft(-3.6, 0.05, -5.5, 1.15),
    foliageSys.createGrassTuft(3.7, 0.05, -6.0, 1.0),
    foliageSys.createGrassTuft(-3.5, 0.05, -0.5, 1.05),
    foliageSys.createGrassTuft(3.6, 0.05, 0.2, 0.95),
    foliageSys.createGrassTuft(-1.8, 0.05, -11.5, 1.3),
    foliageSys.createGrassTuft(2.1, 0.05, -11.8, 1.2),
    foliageSys.createGrassTuft(-4.0, 0.05, 4.5, 1.1),
    foliageSys.createGrassTuft(4.1, 0.05, 4.8, 1.0),
    createStreetLamp(-4.5, -5.5, true),
    createStreetLamp(4.5, -5.5, true),
    createStreetLamp(-4.2, 5.5, false),
    createStreetLamp(4.2, 5.5, false),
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

  // Warm wood_planks floor with world-scaled UVs
  const floorMat = matPack.getMaterial('wood_planks', { repeat: [1, 1], normalScale: 0.9 });
  const floor = new THREE.Mesh(makeWorldUVBox(28, 0.4, 26, 4.5, 4.5), floorMat);
  floor.position.set(0, -0.2, 2);
  floor.receiveShadow = true;
  ground.add(floor);

  // Layered cozy rug with subtle border
  const rugBorder = new THREE.Mesh(
    new RoundedBoxGeometry(7.6, 0.06, 5.6, 2, 0.02),
    new THREE.MeshStandardMaterial({ color: '#8f3a2e', roughness: 0.95 }),
  );
  rugBorder.position.set(0.5, 0.03, -2.5);
  rugBorder.receiveShadow = true;
  const rugInner = new THREE.Mesh(
    new RoundedBoxGeometry(6.8, 0.07, 4.8, 2, 0.02),
    new THREE.MeshStandardMaterial({ color: '#c85a47', roughness: 0.95 }),
  );
  rugInner.position.set(0.5, 0.035, -2.5);
  rugInner.receiveShadow = true;
  ground.add(rugBorder, rugInner);

  // 3 film-set walls + ceiling + baseboards + crown molding (zero void on low-angle shots!)
  const wallMat = matPack.getMaterial('plaster_painted', { color: '#e8dfd1', repeat: [1, 1], normalScale: 0.8 });
  const woodTrimMat = matPack.getMaterial('wood_dark', { repeat: [1, 1], normalScale: 0.8 });
  const ceilingMat = matPack.getMaterial('plaster_painted', { color: '#f4efe6', repeat: [1, 1], normalScale: 0.4 });

  const backWall = new THREE.Mesh(makeWorldUVBox(18.6, 11, 0.6, 5, 5), wallMat);
  backWall.name = 'bedroom_back_wall';
  backWall.position.set(0, 5.5, -8.5);
  backWall.receiveShadow = true;
  const leftWall = new THREE.Mesh(makeWorldUVBox(0.6, 11, 16, 5, 5), wallMat);
  leftWall.name = 'bedroom_left_wall';
  leftWall.position.set(-9, 5.5, -0.5);
  leftWall.receiveShadow = true;
  const rightWall = new THREE.Mesh(makeWorldUVBox(0.6, 11, 16, 5, 5), wallMat);
  rightWall.name = 'bedroom_right_wall';
  rightWall.position.set(9, 5.5, -0.5);
  rightWall.receiveShadow = true;
  const ceiling = new THREE.Mesh(makeWorldUVBox(19, 0.5, 17, 6, 6), ceilingMat);
  ceiling.position.set(0, 11.2, -0.5);

  // Baseboards along all 3 walls
  const bbBack = new THREE.Mesh(makeWorldUVBox(18, 0.55, 0.18, 4, 4), woodTrimMat);
  bbBack.position.set(0, 0.275, -8.12);
  const bbLeft = new THREE.Mesh(makeWorldUVBox(0.18, 0.55, 15.6, 4, 4), woodTrimMat);
  bbLeft.position.set(-8.62, 0.275, -0.5);
  const bbRight = bbLeft.clone();
  bbRight.position.x = 8.62;
  buildings.add(backWall, leftWall, rightWall, ceiling, bbBack, bbLeft, bbRight);

  // Framed window with mullions, sill, curtains & warm sky glow
  const winGlowMat = new THREE.MeshStandardMaterial({ color: '#d8eeff', emissive: '#9ecbff', emissiveIntensity: 0.7, roughness: 0.2 });
  const bedroomWin = createFramedWindow(4.6, 3.8, woodTrimMat, winGlowMat, true);
  bedroomWin.position.set(0, 6.2, -8.15);
  const curtainMat = new THREE.MeshStandardMaterial({ color: '#4a6b8a', roughness: 0.88 });
  const curtainRod = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 6.4, 8), woodTrimMat);
  curtainRod.rotation.z = Math.PI / 2;
  curtainRod.position.set(0, 8.45, -7.95);
  for (const cx of [-2.7, 2.7]) {
    const cur = new THREE.Mesh(new RoundedBoxGeometry(1.0, 4.6, 0.28, 2, 0.08), curtainMat);
    cur.position.set(cx, 6.05, -7.95);
    cur.castShadow = true;
    props.add(cur);
  }
  props.add(bedroomWin, curtainRod);

  // Detailed bed with headboard, footboard, rounded mattress, duvet & 2 pillows
  const bedWood = matPack.getMaterial('wood_dark', { repeat: [1, 1] });
  const bedFrame = new THREE.Mesh(makeWorldUVBox(4.8, 0.95, 7.0, 3, 3), bedWood);
  bedFrame.name = 'bed_frame';
  bedFrame.position.set(-5.6, 0.48, -4.6);
  bedFrame.castShadow = bedFrame.receiveShadow = true;
  const headboard = new THREE.Mesh(makeWorldUVBox(4.9, 3.2, 0.35, 3, 3), bedWood);
  headboard.position.set(-5.6, 1.6, -7.95);
  headboard.castShadow = true;
  const footboard = new THREE.Mesh(makeWorldUVBox(4.9, 1.5, 0.32, 3, 3), bedWood);
  footboard.position.set(-5.6, 0.75, -1.15);
  const mattress = new THREE.Mesh(
    new RoundedBoxGeometry(4.35, 0.72, 6.4, 3, 0.16),
    new THREE.MeshStandardMaterial({ color: '#f5f0e6', roughness: 0.9 }),
  );
  mattress.position.set(-5.6, 1.28, -4.6);
  const blanket = new THREE.Mesh(
    new RoundedBoxGeometry(4.48, 0.78, 4.3, 3, 0.18),
    new THREE.MeshStandardMaterial({ color: '#3b6ea5', roughness: 0.88 }),
  );
  blanket.position.set(-5.6, 1.34, -3.55);
  for (const px of [-6.55, -4.65]) {
    const pillow = new THREE.Mesh(
      new RoundedBoxGeometry(1.75, 0.48, 1.15, 3, 0.16),
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 }),
    );
    pillow.position.set(px, 1.82, -6.9);
    props.add(pillow);
  }
  props.add(bedFrame, headboard, footboard, mattress, blanket);

  // Detailed wooden desk with legs, glowing laptop, wall shelf + books, and warm lamp
  const deskMat = matPack.getMaterial('wood_planks', { repeat: [1, 1] });
  const deskTop = new THREE.Mesh(makeWorldUVBox(5.0, 0.26, 2.5, 3, 3), deskMat);
  deskTop.name = 'bedroom_desk';
  deskTop.position.set(5.2, 2.35, -6.8);
  deskTop.castShadow = deskTop.receiveShadow = true;
  const deskDrawer = new THREE.Mesh(makeWorldUVBox(1.5, 2.2, 2.2, 3, 3), bedWood);
  deskDrawer.position.set(6.8, 1.1, -6.8);
  deskDrawer.castShadow = true;
  for (const lz of [-7.8, -5.8]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.25, 0.24), bedWood);
    leg.position.set(2.9, 1.12, lz);
    props.add(leg);
  }
  // Laptop on desk
  const laptopBase = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 0.9), new THREE.MeshStandardMaterial({ color: '#2b2f3a', roughness: 0.3, metalness: 0.7 }));
  laptopBase.position.set(4.5, 2.52, -6.6);
  const laptopLid = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.85, 0.07), new THREE.MeshStandardMaterial({ color: '#2b2f3a', roughness: 0.3, metalness: 0.7 }));
  laptopLid.position.set(4.5, 2.94, -7.02);
  laptopLid.rotation.x = -0.18;
  const laptopScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 0.72), new THREE.MeshStandardMaterial({ color: '#9ee0ff', emissive: '#62c4ff', emissiveIntensity: 1.1 }));
  laptopScreen.position.set(4.5, 2.94, -6.97);
  laptopScreen.rotation.x = -0.18;

  // Wall shelf + colorful books
  const shelf = new THREE.Mesh(makeWorldUVBox(4.4, 0.22, 0.9, 3, 3), bedWood);
  shelf.position.set(5.2, 5.8, -7.75);
  const bookColors = ['#d9483b', '#f2c14e', '#2f855a', '#3b6ea5', '#805ad5'];
  bookColors.forEach((col, i) => {
    const book = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.95 + (i % 3) * 0.14, 0.65),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.75 }),
    );
    book.position.set(3.8 + i * 0.38, 6.4 + (i % 3) * 0.07, -7.72);
    props.add(book);
  });

  // Desk lamp + practical warm light
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.75, 12), bedWood);
  lampBase.position.set(6.6, 2.85, -6.8);
  const lampShade = new THREE.Mesh(
    new THREE.ConeGeometry(0.68, 0.95, 14),
    new THREE.MeshStandardMaterial({ color: '#ffe6b3', emissive: '#ffbd59', emissiveIntensity: 1.4 }),
  );
  lampShade.position.set(6.6, 3.55, -6.8);
  const lampLight = new THREE.PointLight('#ffbf69', 2.4, 22, 1.4);
  lampLight.position.set(6.4, 3.2, -6.0);
  props.add(deskTop, deskDrawer, laptopBase, laptopLid, laptopScreen, shelf, lampBase, lampShade, lampLight);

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

  // Stylized diner_tile floor with world-scaled UVs
  const floorMat = matPack.getMaterial('diner_tile', { repeat: [1, 1], normalScale: 0.9 });
  const floor = new THREE.Mesh(makeWorldUVBox(30, 0.4, 26, 4.2, 4.2), floorMat);
  floor.position.set(0, -0.2, 2);
  floor.receiveShadow = true;
  ground.add(floor);

  // 3 film-set walls + ceiling + wainscoting + chrome trim strip
  const backWall = new THREE.Mesh(
    makeWorldUVBox(22.6, 11, 0.6, 4.5, 4.5),
    matPack.getMaterial('brick_warm', { repeat: [1, 1], normalScale: 1.1 }),
  );
  backWall.name = 'diner_back_wall';
  backWall.position.set(0, 5.5, -9.5);
  backWall.receiveShadow = true;

  const sideMat = matPack.getMaterial('plaster_painted', { color: '#f2e8d5', repeat: [1, 1], normalScale: 0.75 });
  const leftWall = new THREE.Mesh(makeWorldUVBox(0.6, 11, 17, 5, 5), sideMat);
  leftWall.name = 'diner_left_wall';
  leftWall.position.set(-11, 5.5, -1);
  leftWall.receiveShadow = true;
  const rightWall = new THREE.Mesh(makeWorldUVBox(0.6, 11, 17, 5, 5), sideMat);
  rightWall.name = 'diner_right_wall';
  rightWall.position.set(11, 5.5, -1);
  rightWall.receiveShadow = true;
  const ceiling = new THREE.Mesh(
    makeWorldUVBox(23, 0.5, 18, 6, 6),
    matPack.getMaterial('plaster_painted', { color: '#eae2d3', repeat: [1, 1], normalScale: 0.4 }),
  );
  ceiling.position.set(0, 11.2, -1);

  const chromeMat = new THREE.MeshStandardMaterial({ color: '#d8dee9', roughness: 0.22, metalness: 0.9 });
  const redVinylMat = new THREE.MeshStandardMaterial({ color: '#c92a2a', roughness: 0.42, metalness: 0.08 });
  const woodDarkMat = matPack.getMaterial('wood_dark', { repeat: [1, 1], normalScale: 0.9 });

  // Wainscoting on side walls
  for (const sx of [-10.62, 10.62]) {
    const wain = new THREE.Mesh(makeWorldUVBox(0.18, 3.2, 16.4, 4, 4), woodDarkMat);
    wain.position.set(sx, 1.6, -1);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 16.4), chromeMat);
    strip.position.set(sx, 3.25, -1);
    buildings.add(wain, strip);
  }
  buildings.add(backWall, leftWall, rightWall, ceiling);

  // Framed Menu board on back wall (CaptionDisplay font, lit MeshStandardMaterial)
  const menuTex = makeSignTexture('BURGERS  $5', '#1e2430', '#ffd166');
  const menuFrame = new THREE.Mesh(new THREE.BoxGeometry(8.9, 2.7, 0.22), woodDarkMat);
  menuFrame.position.set(0, 7.6, -9.15);
  const menuBoard = new THREE.Mesh(
    new THREE.PlaneGeometry(8.5, 2.4),
    new THREE.MeshStandardMaterial({ map: menuTex, emissiveMap: menuTex, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0.3, roughness: 0.45 }),
  );
  menuBoard.position.set(0, 7.6, -9.02);
  props.add(menuFrame, menuBoard);

  // Detailed Diner counter with chrome footrest rail + cash register + 4 chrome/red bar stools
  const counterBase = new THREE.Mesh(makeWorldUVBox(12, 2.8, 2.4, 3.5, 3.5), woodDarkMat);
  counterBase.name = 'diner_counter';
  counterBase.position.set(0, 1.4, -5.8);
  counterBase.castShadow = counterBase.receiveShadow = true;
  const counterTop = new THREE.Mesh(
    new RoundedBoxGeometry(12.5, 0.28, 2.85, 2, 0.06),
    matPack.getMaterial('metal_painted', { color: '#dce3eb', repeat: [3, 1], roughness: 0.28, metalness: 0.65 }),
  );
  counterTop.position.set(0, 2.94, -5.8);
  const footRail = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 11.6, 10), chromeMat);
  footRail.rotation.z = Math.PI / 2;
  footRail.position.set(0, 0.45, -4.35);
  const register = new THREE.Mesh(new RoundedBoxGeometry(1.1, 0.9, 0.9, 2, 0.06), chromeMat);
  register.position.set(4.2, 3.5, -5.8);
  props.add(counterBase, counterTop, footRail, register);

  // 4 chrome-and-red diner bar stools (clear of counter_front [0,-3.2], diner_hero [-1.8,-2.6], diner_friend [2.2,-2.6])
  for (const sx of [-4.6, -2.0, 2.0, 4.6]) {
    const stool = new THREE.Group();
    stool.name = 'diner_stool';
    stool.position.set(sx, 0, -4.05);
    const sBase = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, 0.14, 14), chromeMat);
    sBase.position.y = 0.07;
    const sPost = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.75, 10), chromeMat);
    sPost.position.y = 0.95;
    const sSeat = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.54, 0.28, 16), redVinylMat);
    sSeat.position.y = 1.92;
    sSeat.castShadow = true;
    stool.add(sBase, sPost, sSeat);
    props.add(stool);
  }

  // Diner booths & tables along left and right walls (clear of booth_left [-6.8,-2.0] and booth_right [6.8,-2.0])
  const buildBooth = (wallSign) => {
    const bx = wallSign * 9.0;
    const bg = new THREE.Group();
    bg.name = 'diner_booth';
    const tableTop = new THREE.Mesh(new RoundedBoxGeometry(2.6, 0.18, 2.4, 2, 0.05), chromeMat);
    tableTop.position.set(bx, 2.15, -2.0);
    tableTop.castShadow = true;
    const tableLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.42, 2.1, 12), chromeMat);
    tableLeg.position.set(bx, 1.05, -2.0);
    // Two facing red-vinyl padded booth benches
    for (const dz of [-1.75, 1.75]) {
      const seat = new THREE.Mesh(new RoundedBoxGeometry(2.6, 1.15, 1.05, 2, 0.12), redVinylMat);
      seat.position.set(bx, 0.62, -2.0 + dz);
      seat.castShadow = true;
      const back = new THREE.Mesh(new RoundedBoxGeometry(2.6, 1.65, 0.34, 2, 0.10), redVinylMat);
      back.position.set(bx, 1.75, -2.0 + dz + Math.sign(dz) * 0.42);
      back.castShadow = true;
      bg.add(seat, back);
    }
    bg.add(tableTop, tableLeg);
    return bg;
  };
  props.add(buildBooth(-1), buildBooth(1));

  // Warm hanging pendant lamps with ceiling cords & shades
  for (const lx of [-4, 0, 4]) {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.5, 6), chromeMat);
    cord.position.set(lx, 9.85, -5.5);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.75, 0.55, 14, 1, true), new THREE.MeshStandardMaterial({ color: '#c92a2a', roughness: 0.35, metalness: 0.3, side: THREE.DoubleSide }));
    shade.position.set(lx, 8.85, -5.5);
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 12, 10),
      new THREE.MeshStandardMaterial({ color: '#fff2cc', emissive: '#ffbd59', emissiveIntensity: 2.2 }),
    );
    orb.position.set(lx, 8.55, -5.5);
    const pl = new THREE.PointLight('#ffbf69', 1.8, 22, 1.4);
    pl.position.set(lx, 7.8, -5.0);
    props.add(cord, shade, orb, pl);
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
