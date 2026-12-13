import * as THREE from 'three';

function buildBurgerProp() {
  const g = new THREE.Group();
  const bunMat = new THREE.MeshStandardMaterial({ color: '#d99343', roughness: 0.7 });
  const pattyMat = new THREE.MeshStandardMaterial({ color: '#542d1a', roughness: 0.85 });
  const cheeseMat = new THREE.MeshStandardMaterial({ color: '#ffd43b', roughness: 0.5 });
  const lettuceMat = new THREE.MeshStandardMaterial({ color: '#51cf66', roughness: 0.8 });

  const botBun = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.45, 0.18, 12), bunMat);
  const patty = new THREE.Mesh(new THREE.CylinderGeometry(0.50, 0.50, 0.18, 12), pattyMat);
  patty.position.y = 0.18;
  const cheese = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.06, 0.86), cheeseMat);
  cheese.position.y = 0.28;
  const lettuce = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.48, 0.08, 10), lettuceMat);
  lettuce.position.y = 0.34;
  const topBun = new THREE.Mesh(new THREE.SphereGeometry(0.48, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), bunMat);
  topBun.position.y = 0.38;
  g.add(botBun, patty, cheese, lettuce, topBun);
  g.position.set(0, -0.1, 0.25);
  return g;
}

function buildPhoneProp() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.78, 0.08),
    new THREE.MeshStandardMaterial({ color: '#1b1d24', roughness: 0.3, metalness: 0.6 }),
  );
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.36, 0.66),
    new THREE.MeshStandardMaterial({ color: '#b8e8ff', emissive: '#6bcaff', emissiveIntensity: 1.4 }),
  );
  screen.position.z = 0.045;
  g.add(body, screen);
  g.rotation.x = -Math.PI / 3;
  g.position.set(0, -0.05, 0.3);
  return g;
}

function buildCupProp() {
  const g = new THREE.Group();
  const cup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.20, 0.72, 12),
    new THREE.MeshStandardMaterial({ color: '#e03e36', roughness: 0.55 }),
  );
  const lid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.30, 0.30, 0.08, 12),
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4 }),
  );
  lid.position.y = 0.38;
  const straw = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.035, 0.45, 8),
    new THREE.MeshStandardMaterial({ color: '#ffd43b', roughness: 0.4 }),
  );
  straw.position.set(0.05, 0.58, 0);
  straw.rotation.z = -0.15;
  g.add(cup, lid, straw);
  g.position.set(0, -0.05, 0.22);
  return g;
}

function buildBroomProp() {
  const g = new THREE.Group();
  const handle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, 3.8, 8),
    new THREE.MeshStandardMaterial({ color: '#b07d4b', roughness: 0.8 }),
  );
  handle.position.y = -0.5;
  const bristles = new THREE.Mesh(
    new THREE.BoxGeometry(0.85, 0.75, 0.26),
    new THREE.MeshStandardMaterial({ color: '#d9a74a', roughness: 0.95 }),
  );
  bristles.position.y = -2.45;
  g.add(handle, bristles);
  g.rotation.x = Math.PI / 4;
  return g;
}

function buildBoxProp() {
  const g = new THREE.Group();
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.85, 1.1),
    new THREE.MeshStandardMaterial({ color: '#c4945e', roughness: 0.88 }),
  );
  box.position.set(0.35, -0.1, 0.55);
  box.castShadow = true;
  g.add(box);
  return g;
}

const BUILDERS = {
  burger: buildBurgerProp,
  phone: buildPhoneProp,
  cup: buildCupProp,
  broom: buildBroomProp,
  box: buildBoxProp,
};

export function registerPropBuilder(name, builderFn) {
  if (typeof builderFn === 'function') BUILDERS[name] = builderFn;
}

export function registerPropBuilders(map = {}) {
  for (const [name, fn] of Object.entries(map)) {
    registerPropBuilder(name, fn);
  }
}

export function attachHandProp(rig, propName) {
  if (!rig._props) rig._props = new Map();
  for (const [k, mesh] of rig._props.entries()) {
    mesh.visible = k === propName;
  }
  if (!propName || propName === 'none') return;
  if (!rig._props.has(propName) && BUILDERS[propName]) {
    const mesh = BUILDERS[propName]();
    rig.rightHandAnchor.add(mesh);
    rig._props.set(propName, mesh);
  }
}
