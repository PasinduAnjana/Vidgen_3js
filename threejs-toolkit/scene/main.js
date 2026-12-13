import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildFaceBank } from './faces.js';
import { createR6Character } from './rig.js';
import { poseCharacter } from './animations.js';
import { buildMainStreet, buildParkCourtyard, buildBedroom, buildDinerInterior } from './places.js';
import { createLightingController, CinematicGradeShader } from './lighting.js';
import { updateCamera } from './camera.js';
import { createVanishBurst, drawOverlay } from './effects.js';
import { loadMaterialPack, MATERIAL_NAMES } from './materials.js';
import { createFoliageSystem } from './foliage.js';
import { attachHandProp, registerPropBuilders } from './props.js';

const webglCanvas = document.getElementById('webgl');
const overlayCanvas = document.getElementById('overlay');

const renderer = new THREE.WebGLRenderer({
  canvas: webglCanvas,
  antialias: true,
  preserveDrawingBuffer: true,
});
renderer.setSize(1080, 1920, false);
renderer.setPixelRatio(1);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, 1080 / 1920, 0.2, 300);

// Cinematic post-processing: MSAA render target -> selective bloom -> ACES OutputPass -> post-ACES split-tone grade
const rt = new THREE.WebGLRenderTarget(1080, 1920, { samples: 4, type: THREE.HalfFloatType });
const composer = new EffectComposer(renderer, rt);
const renderPass = new RenderPass(scene, camera);
const bloomPass = new UnrealBloomPass(new THREE.Vector2(1080, 1920), 0.18, 0.28, 0.94);
const outputPass = new OutputPass();
const gradePass = new ShaderPass(CinematicGradeShader);
composer.addPass(renderPass);
composer.addPass(bloomPass);
composer.addPass(outputPass);
composer.addPass(gradePass);

const faceBank = buildFaceBank(renderer);
const lighting = await createLightingController(scene, renderer, { bloomPass, gradePass });
const matPack = await loadMaterialPack(renderer);
const PLACE_BUILDERS = {
  main_street: buildMainStreet,
  park: buildParkCourtyard,
  bedroom: buildBedroom,
  diner_interior: buildDinerInterior,
};
const placeCache = new Map();
let place = buildMainStreet(scene, matPack);
placeCache.set('main_street', place);
let activePlaceName = 'main_street';
let activeMoodKey = '';
const vanishBurst = createVanishBurst(scene);

function switchPlace(name) {
  if (name === activePlaceName && place) return;
  if (place) place.root.visible = false;
  if (!placeCache.has(name)) {
    const builder = PLACE_BUILDERS[name] || buildMainStreet;
    placeCache.set(name, builder(scene, matPack));
  }
  place = placeCache.get(name);
  place.root.visible = true;
  activePlaceName = name;
}

let plan = null;
const cast = new Map();

function applyPlanCast(p) {
  for (const rig of cast.values()) scene.remove(rig.root);
  cast.clear();
  for (const spec of p.cast || []) {
    const rig = createR6Character(spec, faceBank);
    scene.add(rig.root);
    cast.set(spec.id, rig);
  }
}

function lerpAngle(a, b, u) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * u;
}

function getBeatState(beats, t, anchorMap) {
  let pos = [0, 0.28, -9.2];
  let yaw = 0;
  let anim = 'idle';
  let pose = 'none';
  let face = null;
  let talking = false;
  let lookAt = null;
  let visible = true;
  let prop = 'none';
  let speed = 8.0;
  let explicitY = false;

  let prevSnap = null;
  let lastBeatAt = -10;
  const BLEND_DUR = 0.20;

  for (const b of beats || []) {
    const bAt = b.at ?? 0;
    if (t < bAt) continue;

    if (bAt > lastBeatAt) {
      prevSnap = { yaw, anim, pose, speed };
      lastBeatAt = bAt;
    }

    if (b.anchor && anchorMap[b.anchor]) {
      pos = [...anchorMap[b.anchor].pos];
      yaw = anchorMap[b.anchor].yaw;
    }
    if (b.pos) {
      pos = [...b.pos];
      explicitY = b.pos[1] !== undefined && b.pos[1] !== null;
    }
    if (b.yaw !== undefined) yaw = b.yaw;
    if (b.anim !== undefined) anim = b.anim;
    if (b.pose !== undefined) pose = b.pose;
    if (b.face !== undefined) face = b.face;
    if (b.talking !== undefined) talking = b.talking;
    if (b.lookAt !== undefined) lookAt = b.lookAt;
    if (b.visible !== undefined) visible = b.visible;
    if (b.prop !== undefined) prop = b.prop;

    // Walk segment interpolation with gentle ease and speed matched to actual travel distance
    if (b.walkTo && b.from !== undefined && b.to !== undefined && t >= b.from && t <= b.to) {
      const dur = Math.max(0.001, b.to - b.from);
      const rawU = (t - b.from) / dur;
      const u = rawU < 0.12 ? (rawU * rawU) / 0.24 + rawU * 0.5 : (rawU > 0.88 ? 1 - ((1 - rawU) * (1 - rawU)) / 0.24 - (1 - rawU) * 0.5 : rawU);
      const start = b.walkFrom || pos;
      const end = anchorMap[b.walkTo]?.pos || b.walkTo;
      const dist = Math.hypot(end[0] - start[0], end[2] - start[2]);
      pos = [
        THREE.MathUtils.lerp(start[0], end[0], u),
        place.getGroundY(
          THREE.MathUtils.lerp(start[0], end[0], u),
          THREE.MathUtils.lerp(start[2], end[2], u),
        ),
        THREE.MathUtils.lerp(start[2], end[2], u),
      ];
      yaw = Math.atan2(end[0] - start[0], end[2] - start[2]);
      anim = 'walk';
      speed = Math.max(2.5, Math.min(18.0, (dist / dur) * 1.15));
    }
  }

  let blend = 1;
  let prevState = null;
  if (prevSnap && lastBeatAt > 0 && t - lastBeatAt < BLEND_DUR) {
    blend = Math.max(0, Math.min(1, (t - lastBeatAt) / BLEND_DUR));
    const smoothK = blend * blend * (3 - 2 * blend);
    yaw = lerpAngle(prevSnap.yaw, yaw, smoothK);
    if (prevSnap.anim !== anim || prevSnap.pose !== pose) {
      prevState = { anim: prevSnap.anim, pose: prevSnap.pose, speed: prevSnap.speed };
    }
  }

  return { pos, yaw, anim, pose, face, talking, lookAt, visible, prop, speed, explicitY, prevState, blend };
}

async function loadProjectExtensions(newPlan, extensions = {}) {
  if (Array.isArray(extensions.materials) && extensions.materials.length > 0) {
    await matPack.loadCustomMaterials(extensions.materials);
  }

  const placesUrl = newPlan?.modules?.places || extensions.places;
  if (placesUrl) {
    const mod = await import(placesUrl);
    const customPlaces = mod.PLACES || mod.default || {};
    for (const [name, builder] of Object.entries(customPlaces)) {
      if (typeof builder !== 'function') continue;
      PLACE_BUILDERS[name] = builder;
      if (placeCache.has(name)) {
        const old = placeCache.get(name);
        if (old?.root) scene.remove(old.root);
        placeCache.delete(name);
        if (activePlaceName === name) activePlaceName = '';
      }
    }
  }

  const propsUrl = newPlan?.modules?.props || extensions.props;
  if (propsUrl) {
    const mod = await import(propsUrl);
    registerPropBuilders(mod.PROPS || mod.default || {});
  }
}

window.loadPlan = async (newPlan, extensions = {}) => {
  plan = newPlan;
  await loadProjectExtensions(plan, extensions);
  switchPlace(plan.place || 'main_street');
  const moodKey = `${plan.mood || 'day'}|${plan.skybox ?? ''}`;
  lighting.applyPreset(plan.mood || 'day', plan.skybox);
  activeMoodKey = moodKey;
  applyPlanCast(plan);
  return { ok: true, castCount: cast.size, place: activePlaceName };
};

window.renderFrame = (t) => {
  if (!plan) throw new Error('Plan not loaded');

  // Support per-shot place & mood switching for multi-scene stories!
  const activeShot = (plan.shots || []).find((s) => t >= s.from && t < s.to) || (plan.shots || [])[(plan.shots || []).length - 1];
  const wantPlace = activeShot?.place || plan.place || 'main_street';
  if (wantPlace !== activePlaceName) switchPlace(wantPlace);
  const wantMood = activeShot?.mood || plan.mood || 'day';
  const wantSky = activeShot?.skybox !== undefined ? activeShot.skybox : plan.skybox;
  const wantMotes = activeShot?.motes !== undefined ? activeShot.motes : plan.motes;
  const moodKey = `${wantMood}|${wantSky ?? ''}|${wantMotes ?? ''}`;
  if (moodKey !== activeMoodKey) {
    lighting.applyPreset(wantMood, wantSky, { motes: wantMotes });
    activeMoodKey = moodKey;
  }

  // Determine exact active spoken word (for word-synced lip-sync & closing mouths during pauses)
  let activeWord = null;
  if (Array.isArray(plan.words) && plan.words.length > 0) {
    activeWord = plan.words.find((w) => t >= w.s - 0.02 && t <= w.e + 0.03) || null;
  } else if (Array.isArray(plan.captions) && plan.captions.length > 0) {
    const cap = plan.captions.find((c) => t >= c.from && t <= c.to);
    if (cap && Array.isArray(cap.words)) {
      activeWord = cap.words.find((w) => t >= w.s - 0.02 && t <= w.e + 0.03) || null;
    }
  }
  const hasWords = Array.isArray(plan.words) && plan.words.length > 0;
  const hasCaptions = Array.isArray(plan.captions) && plan.captions.length > 0;
  const isSpeakingNow = hasWords
    ? Boolean(activeWord)
    : (hasCaptions ? plan.captions.some((c) => t >= c.from && t <= c.to) : true);

  let idx = 0;
  for (const [id, rig] of cast.entries()) {
    const beats = plan.beats?.[id] || [];
    const st = getBeatState(beats, t, place.anchors);
    rig.root.visible = st.visible;
    const groundY = place.getGroundY(st.pos[0], st.pos[2]);
    const finalY = st.explicitY && st.pos[1] > groundY + 0.05 ? st.pos[1] : groundY;
    rig.root.position.set(st.pos[0], finalY, st.pos[2]);
    rig.root.rotation.set(0, st.yaw, 0);
    rig.setWhiteFlash(0);
    attachHandProp(rig, st.prop);

    let lookVec = null;
    if (typeof st.lookAt === 'string' && cast.has(st.lookAt)) {
      lookVec = cast.get(st.lookAt).getHeadWorldPos(new THREE.Vector3());
    } else if (Array.isArray(st.lookAt)) {
      lookVec = new THREE.Vector3(...st.lookAt);
    }

    poseCharacter(rig, t, {
      anim: st.anim,
      pose: st.pose,
      speed: st.speed,
      face: st.face,
      talking: st.talking,
      isSpeakingNow,
      activeWord,
      prevState: st.prevState,
      blend: st.blend,
      lookAt: lookVec,
      phase: idx * 1.37,
    });
    idx++;
  }

  vanishBurst.update(t, plan.vanish, cast);
  if (place.updateWind) place.updateWind(t);
  scene.updateMatrixWorld(true);

  updateCamera(camera, t, plan, { cast, place });
  lighting.updateForFrame(camera, t);

  composer.render();
  drawOverlay(overlayCanvas, t, plan, camera, cast);
  return { t, fov: camera.fov, camY: Number(camera.position.y.toFixed(2)) };
};

window.measureComposition = (t) => {
  window.renderFrame(t);
  const ray = new THREE.Raycaster();
  const obstacles = place.buildings.children;
  let visibleCount = 0;
  let maxHeadShare = 0;

  for (const rig of cast.values()) {
    if (!rig.root.visible) continue;
    const headCenter = rig.getHeadWorldPos(new THREE.Vector3());
    const top = headCenter.clone().add(new THREE.Vector3(0, 0.625, 0)).project(camera);
    const bot = headCenter.clone().add(new THREE.Vector3(0, -0.625, 0)).project(camera);
    const mid = headCenter.clone().project(camera);
    if (mid.z < -1 || mid.z > 1 || Math.abs(mid.x) > 1 || Math.abs(mid.y) > 1) continue;

    const dir = new THREE.Vector3().subVectors(headCenter, camera.position);
    const dist = dir.length();
    ray.set(camera.position, dir.normalize());
    ray.far = Math.max(0.1, dist - 0.8);
    if (ray.intersectObjects(obstacles, true).length > 0) continue;

    visibleCount++;
    const headShare = Math.abs(top.y - bot.y) * 0.5;
    if (headShare > maxHeadShare) maxHeadShare = headShare;
  }

  return {
    t: Number(t.toFixed(2)),
    peopleInFrame: visibleCount,
    maxHeadSharePct: Number((maxHeadShare * 100).toFixed(1)),
    fov: Number(camera.fov.toFixed(1)),
    camY: Number(camera.position.y.toFixed(2)),
  };
};

// Post-creation overlap & clipping checker (characters, buildings, props, camera, ground contact)
window.checkOverlaps = (t) => {
  window.renderFrame(t);
  const issues = [];
  const visibleRigs = [];

  for (const [id, rig] of cast.entries()) {
    if (!rig.root.visible) continue;
    const p = rig.root.position;
    const groundY = place.getGroundY(p.x, p.z);
    if (Math.abs(p.y - groundY) > 0.25) {
      issues.push(`ground_gap: ${id} at y=${p.y.toFixed(2)} vs ground=${groundY.toFixed(2)}`);
    }
    // Tight torso/body box (avoids false positives from extended arms)
    const bodyBox = new THREE.Box3(
      new THREE.Vector3(p.x - 0.65, p.y + 0.35, p.z - 0.45),
      new THREE.Vector3(p.x + 0.65, p.y + 4.85, p.z + 0.45)
    );
    visibleRigs.push({ id, rig, box: bodyBox });
  }

  // 1. Character-to-character overlaps
  for (let i = 0; i < visibleRigs.length; i++) {
    for (let j = i + 1; j < visibleRigs.length; j++) {
      if (visibleRigs[i].box.intersectsBox(visibleRigs[j].box)) {
        issues.push(`char_overlap: ${visibleRigs[i].id} <-> ${visibleRigs[j].id}`);
      }
    }
  }

  // 2. Character-to-building/wall clipping & camera clipping
  const camBox = new THREE.Box3().setFromCenterAndSize(camera.position, new THREE.Vector3(0.6, 0.6, 0.6));
  const checkGroup = (group, label) => {
    if (!group) return;
    group.traverse((obj) => {
      if (!obj.isMesh || !obj.visible) return;
      const box = new THREE.Box3().setFromObject(obj);
      if (box.isEmpty()) return;
      // Ignore flat ground/floor planes
      const size = box.getSize(new THREE.Vector3());
      if (size.y < 0.15) return;
      if (camBox.intersectsBox(box)) {
        issues.push(`cam_clip(${label}): ${obj.name || 'mesh'}`);
      }
      for (const { id, box: cBox } of visibleRigs) {
        if (cBox.intersectsBox(box)) {
          issues.push(`${label}_clip: ${id} -> ${obj.name || 'mesh'}`);
        }
      }
    });
  };
  checkGroup(place.buildings, 'wall');
  checkGroup(place.props, 'prop');

  return { t: Number(t.toFixed(2)), issueCount: issues.length, issues: [...new Set(issues)] };
};

window.renderMaterialSheet = () => {
  const prevScene = scene;
  const previewScene = new THREE.Scene();
  previewScene.background = new THREE.Color('#1c202a');
  previewScene.add(new THREE.HemisphereLight('#c4dcff', '#4b4036', 0.9));
  const key = new THREE.DirectionalLight('#fff5e6', 2.6);
  key.position.set(10, 14, 14);
  previewScene.add(key);
  const rim = new THREE.DirectionalLight('#8ec5ff', 0.9);
  rim.position.set(-10, 6, -10);
  previewScene.add(rim);

  const cols = 3, rows = 4;
  const geo = new THREE.SphereGeometry(1.15, 48, 36);
  MATERIAL_NAMES.forEach((name, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const mat = matPack.getMaterial(name, { repeat: [2, 2], normalScale: 1.1 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set((col - 1) * 3.1, (1.5 - row) * 3.1, 0);
    previewScene.add(mesh);
  });

  const pCam = new THREE.PerspectiveCamera(38, 1080 / 1920, 0.1, 100);
  pCam.position.set(0, 0, 18.5);
  pCam.lookAt(0, 0, 0);
  renderer.render(previewScene, pCam);

  // Label each sphere on the 2D overlay
  const ctx = overlayCanvas.getContext('2d');
  ctx.clearRect(0, 0, 1080, 1920);
  ctx.font = 'bold 34px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#101218';
  ctx.fillStyle = '#f8f9fa';
  MATERIAL_NAMES.forEach((name, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const p = new THREE.Vector3((col - 1) * 3.1, (1.5 - row) * 3.1 - 1.38, 0).project(pCam);
    const sx = (p.x * 0.5 + 0.5) * 1080;
    const sy = (-p.y * 0.5 + 0.5) * 1920;
    ctx.strokeText(name, sx, sy);
    ctx.fillText(name, sx, sy);
  });
  return MATERIAL_NAMES;
};

window.renderTreeShowcase = () => {
  // 16:9 meadow showcase matching the reference composition: green oak (left), sakura (center-right), golden (right)
  renderer.setSize(1280, 720, false);
  composer.setSize(1280, 720);
  const sScene = new THREE.Scene();
  const sb = lighting.skyboxes.get('sky_09');
  if (sb) {
    sScene.background = sb.cubeTex;
    sScene.environment = sb.envMap;
    sScene.environmentIntensity = 0.55;
  }
  sScene.fog = new THREE.FogExp2('#c9e6fa', 0.006);
  sScene.add(new THREE.HemisphereLight('#b5dcff', '#7aa852', 0.95));
  const sun = new THREE.DirectionalLight('#fff4d6', 2.8);
  sun.position.set(35, 38, 25);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -28; sun.shadow.camera.right = 28;
  sun.shadow.camera.top = 28; sun.shadow.camera.bottom = -28;
  sun.shadow.camera.updateProjectionMatrix();
  sScene.add(sun);

  const lawn = new THREE.Mesh(
    new THREE.PlaneGeometry(180, 180),
    matPack.getMaterial('grass_stylized', { repeat: [26, 26], color: '#c8f084', normalScale: 0.7 }),
  );
  lawn.rotation.x = -Math.PI / 2;
  lawn.receiveShadow = true;
  sScene.add(lawn);

  const fs = createFoliageSystem(matPack);
  sScene.add(
    fs.createGhibliTree(-8.2, -3.5, 1.25, 'green'),
    fs.createGhibliTree(3.2, -4.5, 1.32, 'sakura'),
    fs.createGhibliTree(8.5, -2.0, 0.92, 'golden'),
  );
  // Grass tufts & meadow wildflowers
  for (let i = 0; i < 24; i++) {
    const gx = -12 + ((i * 7.3) % 24);
    const gz = -4 + ((i * 3.9) % 10);
    sScene.add(fs.createGrassTuft(gx, 0, gz, 0.9 + (i % 3) * 0.25));
  }

  const sCam = new THREE.PerspectiveCamera(42, 1280 / 720, 0.2, 250);
  sCam.position.set(0.5, 3.6, 17.5);
  sCam.lookAt(0.5, 5.8, -3.5);
  renderer.render(sScene, sCam);
  return true;
};

window.renderTieredTreePreview = () => {
  renderer.setSize(1280, 720, false);
  const sScene = new THREE.Scene();
  sScene.background = new THREE.Color('#4c4e54');
  sScene.add(new THREE.HemisphereLight('#e4f2ff', '#4a4a4e', 1.0));
  const sun = new THREE.DirectionalLight('#fff8e6', 2.6);
  sun.position.set(16, 22, 18);
  sun.castShadow = true;
  sScene.add(sun);

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(14, 32),
    new THREE.ShadowMaterial({ opacity: 0.28 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  sScene.add(floor);

  const fs = createFoliageSystem(matPack);
  const tree = fs.createTieredTree(0, 0, 1.0, 'spring');
  tree.position.y = 0;
  sScene.add(tree);

  const sCam = new THREE.PerspectiveCamera(36, 1280 / 720, 0.2, 100);
  sCam.position.set(0, 5.6, 21.5);
  sCam.lookAt(0, 5.6, 0);
  renderer.render(sScene, sCam);
  return true;
};

await document.fonts.ready;
window.__READY__ = true;
