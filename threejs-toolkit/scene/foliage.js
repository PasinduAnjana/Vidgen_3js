import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Three painterly Ghibli palettes matching the reference look:
// sunlit highlight -> lush mid -> cool/chromatic shadow (never muddy grey!)
export const TREE_PALETTES = {
  green: {
    topCol: '#b8f26b',
    midCol: '#45a856',
    botCol: '#174d59',
    emissive: '#16424a',
    emissiveIntensity: 0.25,
    leafStyle: 'feathery',
  },
  spring: {
    topCol: '#c6f538',
    midCol: '#6ec41b',
    botCol: '#2e6e18',
    emissive: '#224a0d',
    emissiveIntensity: 0.22,
    leafStyle: 'fine_spray',
  },
  sakura: {
    topCol: '#fff6fc',
    midCol: '#ffc2e6',
    botCol: '#9b74b8',
    emissive: '#78508f',
    emissiveIntensity: 0.34,
    leafStyle: 'blossom',
  },
  golden: {
    topCol: '#fff466',
    midCol: '#f7c11e',
    botCol: '#a66b12',
    emissive: '#6e4508',
    emissiveIntensity: 0.26,
    leafStyle: 'blossom',
  },
};

// High-value near-white painted leaf cluster alpha texture so vertexColors carry pure, vibrant colour!
function makeFeatheryClusterTexture(style = 'feathery') {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 512);

  let seed = style === 'blossom' ? 77 : 19;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  if (style === 'fine_spray') {
    // Delicate airy branch-tip spray of 90 tiny crisp oval leaves (lets dark twigs peek through!)
    const count = 90;
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2;
      const dist = Math.sqrt(rand()) * 195;
      const lx = 256 + Math.cos(a) * dist;
      const ly = 256 + Math.sin(a) * dist;
      const len = 18 + rand() * 18;
      const wid = 8 + rand() * 8;
      const rot = a + (rand() - 0.5) * 1.1;
      const shade = dist < 70 ? 205 : (ly < 245 ? 255 : 230);
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(rot);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, len * 0.55, wid * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (style === 'feathery') {
    const count = 82;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + (rand() - 0.5) * 0.4;
      const layer = i / count;
      const dist = layer < 0.25 ? rand() * 60 : 50 + rand() * 145;
      const lx = 256 + Math.cos(a) * dist;
      const ly = 256 + Math.sin(a) * dist;
      const len = 34 + rand() * 32;
      const wid = 13 + rand() * 12;
      const rot = a + (rand() - 0.5) * 0.7;

      const shade = layer < 0.3 ? 215 : (ly < 240 ? 255 : 235);
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(rot);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.beginPath();
      ctx.moveTo(-len * 0.6, 0);
      ctx.quadraticCurveTo(0, -wid, len * 0.8, 0);
      ctx.quadraticCurveTo(0, wid, -len * 0.6, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  } else {
    const count = 110;
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2;
      const rNorm = Math.sqrt(rand());
      const dist = rNorm * 185;
      const lx = 256 + Math.cos(a) * dist;
      const ly = 256 + Math.sin(a) * dist;
      const rad = 18 + rand() * 24;
      const shade = rNorm < 0.35 ? 218 : (ly < 250 ? 255 : 238);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.beginPath();
      ctx.ellipse(lx, ly, rad, rad * (0.75 + rand() * 0.3), rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeGrassTuftTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  const blades = 13;
  for (let i = 0; i < blades; i++) {
    const bx = 28 + (i / (blades - 1)) * 200;
    const h = 110 + ((i * 47) % 115);
    const lean = ((i - 6) / 6) * 52 + ((i % 3) - 1) * 14;
    const g = ctx.createLinearGradient(bx, 256, bx + lean, 256 - h);
    g.addColorStop(0, '#276b42');
    g.addColorStop(0.55, '#62bf4b');
    g.addColorStop(1, '#c4f56c');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(bx - 10, 256);
    ctx.quadraticCurveTo(bx + lean * 0.4, 256 - h * 0.55, bx + lean, 256 - h);
    ctx.quadraticCurveTo(bx + lean * 0.55 + 9, 256 - h * 0.5, bx + 10, 256);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Custom Ghibli Fluffy Foliage ShaderMaterial:
// - Uses radial sphere normals (smooth puffy cloud shading, zero harsh facets)
// - Half-Lambert wrapped diffuse mapped to a vibrant 3-stop chromatic ramp (shadow -> mid -> highlight)
// - Fake Subsurface Scattering (SSS) glow + subtle sky rim light
// - Keeps crisp alphaTest cutouts & casts dappled shadows onto trunk/ground via customDepthMaterial (no muddy self-shadowing!)
function createGhibliLeafMaterial(tex, pal) {
  const mat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.lights,
      THREE.UniformsLib.fog,
      {
        uMap: { value: tex },
        uColorShadow: { value: new THREE.Color(pal.botCol) },
        uColorMid: { value: new THREE.Color(pal.midCol) },
        uColorHighlight: { value: new THREE.Color(pal.topCol) },
      },
    ]),
    vertexShader: /* glsl */ `
      #include <common>
      #include <fog_pars_vertex>
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      varying float vHeightFactor;

      void main() {
        vUv = uv;
        // Normal attribute already stores smooth radial sphere normals from the canopy center!
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        // Bake vertical crown gradient (passed in vertex color.r) so bottom lobes stay gently shaded
        vHeightFactor = color.r;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <lights_pars_begin>
      #include <fog_pars_fragment>

      uniform sampler2D uMap;
      uniform vec3 uColorShadow;
      uniform vec3 uColorMid;
      uniform vec3 uColorHighlight;

      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      varying float vHeightFactor;

      void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.42) discard;

        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);

        // Read primary directional sun light (fallback to warm upper-right sun if none)
        vec3 L = normalize(vec3(0.55, 0.72, 0.42));
        vec3 sunTint = vec3(1.0);
        #if NUM_DIR_LIGHTS > 0
          L = normalize(directionalLights[0].direction);
          sunTint = clamp(directionalLights[0].color / 2.2, 0.45, 1.25);
        #endif

        // 1. Half-Lambert wrapped diffuse + gentle vertical crown gradient -> bright puffy volume!
        float ndl = dot(N, L);
        float halfLambert = ndl * 0.5 + 0.5;
        float shade = clamp(halfLambert * 0.72 + vHeightFactor * 0.32, 0.0, 1.0);

        // 2. Smooth painterly 3-stop Ghibli color ramp (chromatic shadow -> lush mid -> radiant highlight)
        vec3 col = mix(uColorShadow, uColorMid, smoothstep(0.18, 0.58, shade));
        col = mix(col, uColorHighlight, smoothstep(0.54, 0.90, shade));

        // Subtle leaf-texture internal variation (keeps feathery brushwork readable)
        col *= mix(0.84, 1.06, tex.r);

        // 3. Fake Subsurface Scattering (sunlight shining through bright puffy leaves)
        float sss = pow(clamp(dot(V, -L + N * 0.45), 0.0, 1.0), 2.5) * (0.45 + 0.55 * vHeightFactor);
        col += uColorHighlight * sss * 0.28;

        // 4. Soft sunlit top-edge rim highlight
        float rim = pow(1.0 - max(0.0, dot(V, N)), 3.0) * smoothstep(0.35, 0.95, halfLambert);
        col += uColorHighlight * rim * 0.24;

        // Apply scene sun tint gently so golden_hour / blue_hour / night moods color the trees naturally
        col *= mix(vec3(1.0), sunTint, 0.48);

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
    lights: true,
    fog: true,
    side: THREE.DoubleSide,
    vertexColors: true,
  });

  // Matching alpha-cutout depth material so trees still cast crisp dappled leaf shadows on ground & trunk!
  const depthMat = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: tex,
    alphaTest: 0.42,
  });

  return { mat, depthMat };
}

// High-density cumulus canopy with RADIAL SPHERE NORMALS + vertical height factor in vertex color.r
function createFluffyCanopyGeometry(lobes, palette, cardsPerLobe = 28) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const colors = [];
  const indices = [];
  let vOffset = 0;

  const cardCorners = [
    new THREE.Vector3(-0.5, -0.5, 0),
    new THREE.Vector3(0.5, -0.5, 0),
    new THREE.Vector3(0.5, 0.5, 0),
    new THREE.Vector3(-0.5, 0.5, 0),
  ];
  const cardUVs = [[0, 0], [1, 0], [1, 1], [0, 1]];

  const center = new THREE.Vector3();
  let minY = Infinity, maxY = -Infinity;
  for (const l of lobes) {
    center.add(new THREE.Vector3(l.x, l.y, l.z));
    if (l.y - l.r < minY) minY = l.y - l.r;
    if (l.y + l.r > maxY) maxY = l.y + l.r;
  }
  center.divideScalar(lobes.length);
  const ySpan = Math.max(1.0, maxY - minY);

  let seed = 31;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (const lobe of lobes) {
    for (let i = 0; i < cardsPerLobe; i++) {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / cardsPerLobe);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i + rand() * 0.45;
      const r = lobe.r * (0.62 + rand() * 0.42);
      const cx = lobe.x + Math.sin(phi) * Math.cos(theta) * r;
      const cy = lobe.y + Math.cos(phi) * r * 0.88;
      const cz = lobe.z + Math.sin(phi) * Math.sin(theta) * r;

      const cardPos = new THREE.Vector3(cx, cy, cz);
      // Blend whole-crown radial normal + per-lobe puff normal for soft billowing sub-clouds!
      const wholeRadial = cardPos.clone().sub(center).normalize();
      const lobeRadial = cardPos.clone().sub(new THREE.Vector3(lobe.x, lobe.y, lobe.z)).normalize();
      const radial = wholeRadial.lerp(lobeRadial, 0.35).normalize();
      const size = lobe.r * (0.92 + rand() * 0.42);

      const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), radial);
      const spin = new THREE.Quaternion().setFromAxisAngle(radial, rand() * Math.PI * 2);
      quat.premultiply(spin);

      const hNorm = THREE.MathUtils.clamp((cy - minY) / ySpan, 0, 1);

      // Emit TWO crossed quads (+ cross) per cluster so silhouettes stay puffy from every angle
      const crossRot = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
      const quats = [quat, quat.clone().multiply(crossRot)];
      for (const q of quats) {
        for (let c = 0; c < 4; c++) {
          const p = cardCorners[c].clone().multiplyScalar(size).applyQuaternion(q).add(cardPos);
          positions.push(p.x, p.y, p.z);
          normals.push(radial.x, radial.y, radial.z);
          uvs.push(cardUVs[c][0], cardUVs[c][1]);
          colors.push(hNorm, hNorm, hNorm);
        }
        indices.push(vOffset, vOffset + 1, vOffset + 2, vOffset, vOffset + 2, vOffset + 3);
        vOffset += 4;
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  return geo;
}

// Distinct iconic silhouettes matching the reference image!
const CROWN_SHAPES = {
  // Sprawling wide oak crown
  green: [
    { x: 0.0, y: 6.8, z: 0.0, r: 2.6 },
    { x: -2.2, y: 6.1, z: 0.5, r: 2.1 },
    { x: 2.4, y: 5.7, z: -0.4, r: 2.0 },
    { x: 3.4, y: 5.5, z: 0.8, r: 1.55 },
    { x: -1.2, y: 7.7, z: -0.6, r: 1.95 },
    { x: 1.0, y: 7.8, z: 0.6, r: 1.85 },
    { x: 0.2, y: 5.8, z: 1.9, r: 1.75 },
    { x: -0.5, y: 6.0, z: -1.8, r: 1.75 },
  ],
  // Tall tiered cumulus cherry blossom
  sakura: [
    { x: 0.0, y: 5.8, z: 0.0, r: 2.4 },
    { x: -2.0, y: 5.2, z: 0.6, r: 1.85 },
    { x: 1.9, y: 5.6, z: -0.5, r: 1.9 },
    { x: 0.4, y: 7.8, z: 0.2, r: 2.35 },
    { x: -1.4, y: 7.5, z: -0.6, r: 1.75 },
    { x: 1.5, y: 8.1, z: 0.7, r: 1.75 },
    { x: 0.0, y: 9.9, z: 0.0, r: 1.9 },
    { x: 0.2, y: 6.4, z: 1.8, r: 1.65 },
  ],
  // Compact radiant golden tree
  golden: [
    { x: 0.0, y: 5.2, z: 0.0, r: 2.15 },
    { x: -1.8, y: 4.7, z: 0.5, r: 1.6 },
    { x: 1.8, y: 4.8, z: -0.3, r: 1.65 },
    { x: 0.0, y: 6.6, z: 0.1, r: 1.65 },
    { x: 0.4, y: 4.9, z: 1.4, r: 1.4 },
    { x: -0.4, y: 5.0, z: -1.4, r: 1.4 },
  ],
};

export function createFoliageSystem(matPack) {
  const barkMat = matPack.getMaterial('wood_dark', { repeat: [1, 2], normalScale: 1.25 });

  // Build cached Ghibli ShaderMaterial + geometry per tree variant
  const variants = {};
  const sharedTex = {
    feathery: makeFeatheryClusterTexture('feathery'),
    blossom: makeFeatheryClusterTexture('blossom'),
    fine_spray: makeFeatheryClusterTexture('fine_spray'),
  };
  for (const [key, pal] of Object.entries(TREE_PALETTES)) {
    const { mat, depthMat } = createGhibliLeafMaterial(sharedTex[pal.leafStyle], pal);
    const shape = CROWN_SHAPES[key] || CROWN_SHAPES.green;
    const canopyGeo = createFluffyCanopyGeometry(shape, pal, 24);
    variants[key] = { pal, mat, depthMat, canopyGeo };
  }

  // Graceful two-tiered curved-branch tree matching the slender spring reference
  const tieredCanopyGeo = createFluffyCanopyGeometry([
    // Lower main foliage tier (wide, airy, letting curved branches show underneath)
    { x: -1.4, y: 5.5, z: 0.3, r: 1.55 },
    { x: 1.35, y: 5.2, z: -0.2, r: 1.50 },
    { x: 0.0, y: 6.2, z: 0.9, r: 1.45 },
    { x: -0.2, y: 6.0, z: -1.1, r: 1.40 },
    { x: -0.8, y: 7.0, z: -0.1, r: 1.35 },
    { x: 1.0, y: 6.7, z: 0.4, r: 1.30 },
    // Distinct airy upper-crown tier separated by a visible curving S-branch!
    { x: -0.7, y: 9.8, z: 0.1, r: 1.25 },
    { x: 0.85, y: 9.6, z: -0.15, r: 1.30 },
    { x: 0.1, y: 10.4, z: 0.3, r: 1.10 },
  ], TREE_PALETTES.spring, 22);

  function makeCurvedBranch(points, rStart, rEnd) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    const segs = 14, radSegs = 7;
    const geo = new THREE.TubeGeometry(curve, segs, rStart, radSegs, false);
    // Taper radius linearly along the tube from rStart -> rEnd
    const pos = geo.attributes.position;
    const center = new THREE.Vector3();
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      curve.getPointAt(t, center);
      const scale = THREE.MathUtils.lerp(1.0, rEnd / rStart, t);
      for (let j = 0; j <= radSegs; j++) {
        const idx = i * (radSegs + 1) + j;
        const vx = pos.getX(idx) - center.x;
        const vy = pos.getY(idx) - center.y;
        const vz = pos.getZ(idx) - center.z;
        pos.setXYZ(idx, center.x + vx * scale, center.y + vy * scale, center.z + vz * scale);
      }
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, barkMat);
    m.castShadow = m.receiveShadow = true;
    return m;
  }

  function createTieredTree(x, z, scale = 1.0, variant = 'spring') {
    const v = variants[variant] || variants.spring;
    const g = new THREE.Group();
    g.position.set(x, 0.28, z);
    g.scale.setScalar(scale);

    // Slender flared base -> tall graceful S-curved trunk reaching up into the upper tier
    const baseProfile = [
      new THREE.Vector2(0.46, 0.0),
      new THREE.Vector2(0.28, 0.45),
      new THREE.Vector2(0.20, 1.4),
      new THREE.Vector2(0.18, 3.6),
    ];
    const lowerTrunk = new THREE.Mesh(new THREE.LatheGeometry(baseProfile, 12), barkMat);
    lowerTrunk.castShadow = lowerTrunk.receiveShadow = true;
    g.add(lowerTrunk);

    // S-curving upper trunk & visible branching arms into both tiers
    g.add(
      makeCurvedBranch([[0, 3.4, 0], [-0.15, 5.2, 0.1], [0.45, 7.6, -0.1], [0.15, 9.6, 0.05]], 0.18, 0.05),
      // Lower tier graceful spreading branches + sub-twigs
      makeCurvedBranch([[0, 3.6, 0], [-0.9, 4.4, 0.2], [-1.7, 5.3, 0.35]], 0.12, 0.03),
      makeCurvedBranch([[0, 3.8, 0], [0.95, 4.5, -0.15], [1.65, 5.1, -0.25]], 0.12, 0.03),
      makeCurvedBranch([[0, 4.2, 0], [0.1, 5.1, 0.85], [0.15, 5.9, 1.25]], 0.10, 0.025),
      makeCurvedBranch([[0, 4.3, 0], [-0.2, 5.1, -0.8], [-0.3, 5.8, -1.2]], 0.10, 0.025),
      // Upper tier fork twigs
      makeCurvedBranch([[0.35, 7.8, -0.05], [-0.35, 8.7, 0.1], [-0.75, 9.5, 0.15]], 0.08, 0.02),
      makeCurvedBranch([[0.42, 8.0, -0.08], [0.95, 8.8, -0.15], [1.15, 9.4, -0.2]], 0.075, 0.02),
    );

    const crownGroup = new THREE.Group();
    const canopy = new THREE.Mesh(tieredCanopyGeo, v.mat);
    canopy.customDepthMaterial = v.depthMat;
    canopy.castShadow = true;
    canopy.receiveShadow = false; // no muddy self-shadowing on fluffy leaves!
    crownGroup.add(canopy);
    g.add(crownGroup);

    swayTargets.push({ obj: crownGroup, phase: x * 0.35 + z * 0.25, amp: 0.024 });
    return g;
  }

  const bushCanopyGeo = createFluffyCanopyGeometry([
    { x: -0.6, y: 0.85, z: 0, r: 0.85 },
    { x: 0.15, y: 1.1, z: 0.1, r: 0.96 },
    { x: 0.8, y: 0.82, z: -0.05, r: 0.78 },
  ], TREE_PALETTES.green, 20);

  const grassTex = makeGrassTuftTexture();
  const grassMat = new THREE.MeshStandardMaterial({
    map: grassTex,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.78,
    metalness: 0.0,
  });

  const swayTargets = [];

  function createGhibliTree(x, z, scale = 1.0, variant = 'green') {
    const v = variants[variant] || variants.green;
    const g = new THREE.Group();
    g.position.set(x, 0.28, z);
    g.scale.setScalar(scale);

    // Smooth flared organic trunk via LatheGeometry (no cylinder step seam!)
    const trunkH = variant === 'golden' ? 4.2 : 5.2;
    const profile = [
      new THREE.Vector2(1.05, 0.0),
      new THREE.Vector2(0.76, 0.65),
      new THREE.Vector2(0.58, trunkH * 0.45),
      new THREE.Vector2(0.46, trunkH * 0.85),
      new THREE.Vector2(0.36, trunkH),
    ];
    const trunk = new THREE.Mesh(new THREE.LatheGeometry(profile, 12), barkMat);
    trunk.castShadow = trunk.receiveShadow = true;

    const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.34, 3.0, 8), barkMat);
    b1.position.set(1.0, trunkH - 0.3, 0.2);
    b1.rotation.z = -0.62;
    b1.castShadow = true;
    const b2 = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.30, 2.8, 8), barkMat);
    b2.position.set(-0.95, trunkH - 0.4, -0.2);
    b2.rotation.z = 0.58;
    b2.castShadow = true;
    g.add(trunk, b1, b2);

    const crownGroup = new THREE.Group();
    const canopy = new THREE.Mesh(v.canopyGeo, v.mat);
    canopy.customDepthMaterial = v.depthMat;
    canopy.castShadow = true;
    canopy.receiveShadow = false; // no muddy self-shadowing on fluffy leaves!
    crownGroup.add(canopy);
    g.add(crownGroup);

    swayTargets.push({ obj: crownGroup, phase: x * 0.35 + z * 0.25, amp: 0.026 });
    return g;
  }

  function createGhibliBushPlanter(x, z, withBlossoms = true) {
    const g = new THREE.Group();
    g.position.set(x, 0.28, z);

    const box = new THREE.Mesh(
      new THREE.BoxGeometry(2.5, 0.85, 1.45),
      matPack.getMaterial('brick_warm', { repeat: [1.2, 0.5], normalScale: 1.1 }),
    );
    box.position.y = 0.425;
    box.castShadow = box.receiveShadow = true;
    g.add(box);

    const bushGroup = new THREE.Group();
    bushGroup.position.y = 0.45;
    const bush = new THREE.Mesh(bushCanopyGeo, variants.green.mat);
    bush.customDepthMaterial = variants.green.depthMat;
    bush.castShadow = true;
    bush.receiveShadow = false;
    bushGroup.add(bush);

    if (withBlossoms) {
      const bloomColors = ['#ffe082', '#ff9eb5', '#b8f2ff'];
      const flowerGeo = new THREE.SphereGeometry(0.14, 8, 6);
      const offsets = [[-0.7, 1.15, 0.55], [0.1, 1.45, 0.62], [0.85, 1.08, 0.45], [-0.25, 1.32, -0.55], [0.5, 1.25, -0.4]];
      offsets.forEach(([fx, fy, fz], idx) => {
        const col = bloomColors[idx % bloomColors.length];
        const fMat = new THREE.MeshStandardMaterial({
          color: col,
          emissive: col,
          emissiveIntensity: 1.2,
          roughness: 0.3,
        });
        const fl = new THREE.Mesh(flowerGeo, fMat);
        fl.position.set(fx, fy, fz);
        bushGroup.add(fl);
      });
    }
    g.add(bushGroup);
    swayTargets.push({ obj: bushGroup, phase: x * 0.5 + z * 0.3, amp: 0.022 });
    return g;
  }

  function createGrassTuft(x, y, z, scale = 1.0) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const p1 = new THREE.Mesh(new THREE.PlaneGeometry(1.1 * scale, 0.9 * scale), grassMat);
    p1.position.y = 0.45 * scale;
    const p2 = p1.clone();
    p2.rotation.y = Math.PI / 3;
    const p3 = p1.clone();
    p3.rotation.y = -Math.PI / 3;
    g.add(p1, p2, p3);
    swayTargets.push({ obj: g, phase: x * 0.7 + z * 0.5, amp: 0.065 });
    return g;
  }

  const gltfLoader = new GLTFLoader();
  async function loadCustomGLB(url, targetHeight = 7.0) {
    const gltf = await gltfLoader.loadAsync(url);
    const root = gltf.scene;
    const box = new THREE.Box3().setFromObject(root);
    const h = box.max.y - box.min.y || 1;
    const s = targetHeight / h;
    root.scale.setScalar(s);
    root.position.y = -box.min.y * s;
    root.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    return root;
  }

  function updateWind(t) {
    for (const s of swayTargets) {
      s.obj.rotation.z = Math.sin(t * 1.8 + s.phase) * s.amp;
      s.obj.rotation.x = Math.cos(t * 1.3 + s.phase * 0.7) * (s.amp * 0.5);
    }
  }

  return { createGhibliTree, createTieredTree, createGhibliBushPlanter, createGrassTuft, loadCustomGLB, updateWind };
}
