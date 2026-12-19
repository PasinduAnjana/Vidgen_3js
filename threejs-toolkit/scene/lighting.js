import * as THREE from 'three';

export const SKYBOX_NAMES = ['sky_09', 'sky_clouds_06', 'sky_clouds_12', 'sky_87'];

const PRESETS = {
  day: {
    sky: '#7ec0f7',
    skybox: 'sky_09',
    envIntensity: 0.55,
    fog: '#c9e2fa',
    fogDensity: 0.0022,
    sunColor: '#fff2d6',
    sunIntensity: 2.7,
    sunPos: [38, 42, 26],
    rimColor: '#9ed8ff',
    rimIntensity: 1.1,
    rimPos: [-28, 22, -32],
    hemiSky: '#a8d5ff',
    hemiGround: '#7a6250',
    hemiIntensity: 0.85,
    exposure: 1.08,
    cameraFill: 0.25,
    cameraFillColor: '#fff5e4',
    bloomStrength: 0.14,
    bloomThreshold: 0.96,
    moteColor: '#fff4c2',
    moteOpacity: 0.65,
    grade: { shadowTint: [0.02, 0.04, 0.08], highlightTint: [0.05, 0.03, 0.0], vignette: 0.22 },
  },
  golden_hour: {
    sky: '#e89c68',
    skybox: 'sky_clouds_06',
    envIntensity: 0.65,
    fog: '#f0a675',
    fogDensity: 0.0030,
    sunColor: '#ffaa55',
    sunIntensity: 3.1,
    sunPos: [55, 18, 24],
    rimColor: '#ffd28a',
    rimIntensity: 1.5,
    rimPos: [-35, 14, -26],
    hemiSky: '#ffbe8a',
    hemiGround: '#4c3548',
    hemiIntensity: 0.82,
    exposure: 1.10,
    cameraFill: 0.45,
    cameraFillColor: '#ffdcb8',
    bloomStrength: 0.18,
    bloomThreshold: 0.94,
    moteColor: '#ffd875',
    moteOpacity: 0.85,
    grade: { shadowTint: [0.05, 0.01, 0.08], highlightTint: [0.08, 0.04, -0.01], vignette: 0.28 },
  },
  blue_hour: {
    sky: '#2d3f6b',
    skybox: 'sky_clouds_12',
    envIntensity: 0.50,
    fog: '#59426e',
    fogDensity: 0.0036,
    sunColor: '#ff96a8',
    sunIntensity: 1.35,
    sunPos: [-42, 16, 22],
    rimColor: '#a896ff',
    rimIntensity: 1.4,
    rimPos: [30, 18, -28],
    hemiSky: '#8c6da8',
    hemiGround: '#24223b',
    hemiIntensity: 0.82,
    exposure: 1.08,
    cameraFill: 1.35,
    cameraFillColor: '#ffe0c2',
    bloomStrength: 0.20,
    bloomThreshold: 0.93,
    moteColor: '#ffcf87',
    moteOpacity: 0.90,
    grade: { shadowTint: [0.04, 0.02, 0.10], highlightTint: [0.07, 0.02, 0.04], vignette: 0.30 },
  },
  night: {
    sky: '#0e1424',
    skybox: 'sky_87',
    envIntensity: 0.38,
    fog: '#141d38',
    fogDensity: 0.0044,
    sunColor: '#9bb8ff',
    sunIntensity: 0.85,
    sunPos: [-30, 42, 22],
    rimColor: '#78b8ff',
    rimIntensity: 1.45,
    rimPos: [24, 18, -28],
    hemiSky: '#3b528c',
    hemiGround: '#1a1e30',
    hemiIntensity: 0.65,
    exposure: 1.12,
    cameraFill: 2.1,
    cameraFillColor: '#ffe6c7',
    bloomStrength: 0.24,
    bloomThreshold: 0.92,
    moteColor: '#9be7ff',
    moteOpacity: 0.95,
    grade: { shadowTint: [0.01, 0.04, 0.11], highlightTint: [0.05, 0.04, 0.02], vignette: 0.34 },
  },
  cold_room: {
    sky: '#b9d6eb',
    skybox: null,
    envIntensity: 0,
    fog: '#b9d6eb',
    fogDensity: 0.01,
    sunColor: '#d8f0ff',
    sunIntensity: 1.9,
    sunPos: [10, 40, 15],
    rimColor: '#8cd9ff',
    rimIntensity: 1.0,
    rimPos: [-18, 16, -20],
    hemiSky: '#cbe6ff',
    hemiGround: '#5d738a',
    hemiIntensity: 0.9,
    exposure: 1.02,
    cameraFill: 1.1,
    cameraFillColor: '#e0f4ff',
    bloomStrength: 0.14,
    bloomThreshold: 0.96,
    moteColor: '#d8f4ff',
    moteOpacity: 0.5,
    grade: { shadowTint: [0.0, 0.05, 0.09], highlightTint: [0.0, 0.02, 0.04], vignette: 0.24 },
  },
  warm_interior: {
    sky: '#3d2f28',
    skybox: null,
    envIntensity: 0,
    fog: '#3d2f28',
    fogDensity: 0.004,
    sunColor: '#ffbe78',
    sunIntensity: 2.1,
    sunPos: [15, 24, 15],
    rimColor: '#ffd49e',
    rimIntensity: 0.9,
    rimPos: [-15, 14, -18],
    hemiSky: '#ffe3c2',
    hemiGround: '#594538',
    hemiIntensity: 0.80,
    exposure: 1.04,
    cameraFill: 0.6,
    cameraFillColor: '#ffe3bf',
    bloomStrength: 0.18,
    bloomThreshold: 0.94,
    moteColor: '#ffdf9e',
    moteOpacity: 0.6,
    grade: { shadowTint: [0.04, 0.02, 0.04], highlightTint: [0.06, 0.03, 0.0], vignette: 0.28 },
  },
  danger: {
    sky: '#2b1218',
    skybox: 'sky_clouds_12',
    envIntensity: 0.3,
    fog: '#3b151a',
    fogDensity: 0.0052,
    sunColor: '#ff4b2b',
    sunIntensity: 2.4,
    sunPos: [25, 30, 25],
    rimColor: '#ff7043',
    rimIntensity: 1.6,
    rimPos: [-22, 16, -24],
    hemiSky: '#73262c',
    hemiGround: '#1c0f14',
    hemiIntensity: 0.58,
    exposure: 1.12,
    cameraFill: 1.4,
    cameraFillColor: '#ffd4c4',
    bloomStrength: 0.26,
    bloomThreshold: 0.90,
    moteColor: '#ff8a5c',
    moteOpacity: 0.9,
    grade: { shadowTint: [0.08, 0.0, 0.03], highlightTint: [0.09, 0.02, 0.0], vignette: 0.36 },
  },
};

function makeSoftGlowTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.65)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const CinematicGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uShadowTint: { value: new THREE.Vector3(0.02, 0.04, 0.08) },
    uHighlightTint: { value: new THREE.Vector3(0.05, 0.03, 0.0) },
    uVignette: { value: 0.24 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec3 uShadowTint;
    uniform vec3 uHighlightTint;
    uniform float uVignette;
    varying vec2 vUv;
    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 col = tex.rgb;
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      // Subtle split-toning in post-ACES sRGB space (preserves deep blacks, no pre-ACES HDR clipping)
      float shadowMask = (1.0 - smoothstep(0.0, 0.55, luma)) * smoothstep(0.0, 0.06, luma);
      col += uShadowTint * shadowMask;
      col += uHighlightTint * smoothstep(0.45, 1.0, luma);
      // Soft filmic vignette
      vec2 d = (vUv - 0.5) * vec2(1.0, 1.25);
      float vig = 1.0 - dot(d, d) * uVignette;
      col *= clamp(vig, 0.65, 1.0);
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), tex.a);
    }
  `,
};

export async function createLightingController(scene, renderer, postPasses = {}) {
  const group = new THREE.Group();
  group.name = 'lighting_preset';
  scene.add(group);

  // Camera-attached warm/soft fill light (keeps faces cinematic & readable in every mood)
  const cameraFill = new THREE.PointLight('#ffe6c7', 0, 32, 1.2);
  cameraFill.castShadow = false;
  scene.add(cameraFill);

  // Deterministic floating magic dust / firefly motes (pure function of t)
  const MOTE_COUNT = 90;
  const moteBase = [];
  const motePositions = new Float32Array(MOTE_COUNT * 3);
  for (let i = 0; i < MOTE_COUNT; i++) {
    const bx = (((i * 37.3) % 1) * 2 - 1) * 26;
    const by = 1.2 + (((i * 19.7) % 1) * 10.5);
    const bz = -15 + (((i * 53.1) % 1) * 28);
    moteBase.push({ bx, by, bz, phase: i * 1.13, speed: 0.4 + (i % 5) * 0.15 });
    motePositions[i * 3] = bx;
    motePositions[i * 3 + 1] = by;
    motePositions[i * 3 + 2] = bz;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = new THREE.PointsMaterial({
    map: makeSoftGlowTexture(),
    color: '#ffd875',
    size: 0.42,
    transparent: true,
    opacity: 0.75,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  motes.name = 'magic_motes';
  scene.add(motes);

  // Preload all 4 stylized cubemap skyboxes + PMREM environment maps
  const cubeLoader = new THREE.CubeTextureLoader();
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileCubemapShader();

  const skyboxes = new Map();
  await Promise.all(
    SKYBOX_NAMES.map(
      (name) =>
        new Promise((resolve) => {
          cubeLoader
            .setPath(`/assets/skyboxes/${name}/`)
            .load(
              ['px.png', 'nx.png', 'py.png', 'ny.png', 'pz.png', 'nz.png'],
              (cubeTex) => {
                cubeTex.colorSpace = THREE.SRGBColorSpace;
                const envRT = pmrem.fromCubemap(cubeTex);
                skyboxes.set(name, { cubeTex, envMap: envRT.texture });
                resolve();
              },
              undefined,
              () => resolve(),
            );
        }),
    ),
  );
  pmrem.dispose();

  let currentMood = null;

  function applyPreset(mood = 'day', skyboxOverride = undefined, opts = {}) {
    const p = PRESETS[mood] || PRESETS.day;
    currentMood = mood;
    while (group.children.length > 0) group.remove(group.children[0]);

    const skyKey = skyboxOverride === 'none' ? null : (skyboxOverride || p.skybox);
    const sb = skyKey ? skyboxes.get(skyKey) : null;
    if (sb) {
      scene.background = sb.cubeTex;
      scene.environment = sb.envMap;
      scene.environmentIntensity = p.envIntensity ?? 0.5;
    } else {
      scene.background = new THREE.Color(p.sky);
      scene.environment = null;
    }

    scene.fog = new THREE.FogExp2(p.fog, p.fogDensity);
    renderer.toneMappingExposure = p.exposure;

    const hemi = new THREE.HemisphereLight(p.hemiSky, p.hemiGround, p.hemiIntensity);
    group.add(hemi);

    // Key light (casts soft shadows)
    const sun = new THREE.DirectionalLight(p.sunColor, p.sunIntensity);
    sun.position.set(...p.sunPos);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.00035;
    sun.shadow.normalBias = 0.03;
    const d = 34;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 140;
    sun.shadow.camera.updateProjectionMatrix();
    group.add(sun);

    // Magical Rim / Backlight (carves glowing edges on characters & foliage)
    const rim = new THREE.DirectionalLight(p.rimColor, p.rimIntensity);
    rim.position.set(...p.rimPos);
    rim.castShadow = false;
    group.add(rim);

    cameraFill.intensity = p.cameraFill;
    cameraFill.color.set(p.cameraFillColor || '#ffe6c7');

    const defaultMotes = mood === 'golden_hour' || mood === 'blue_hour' || mood === 'night' || mood === 'danger';
    motes.visible = opts.motes !== undefined ? Boolean(opts.motes) : defaultMotes;
    moteMat.color.set(p.moteColor || '#ffd875');
    moteMat.opacity = (p.moteOpacity ?? 0.7) * 0.75;

    if (postPasses.bloomPass) {
      postPasses.bloomPass.strength = p.bloomStrength ?? 0.38;
      postPasses.bloomPass.threshold = p.bloomThreshold ?? 0.78;
    }
    if (postPasses.gradePass && p.grade) {
      postPasses.gradePass.uniforms.uShadowTint.value.set(...p.grade.shadowTint);
      postPasses.gradePass.uniforms.uHighlightTint.value.set(...p.grade.highlightTint);
      postPasses.gradePass.uniforms.uVignette.value = p.grade.vignette;
    }
  }

  function updateForFrame(camera, t) {
    if (cameraFill.intensity > 0) {
      const fwd = new THREE.Vector3();
      camera.getWorldDirection(fwd);
      cameraFill.position.copy(camera.position).addScaledVector(fwd, 5.0);
    }
    // Animate floating magic motes deterministically from t (centered loosely near camera XZ)
    if (motes.visible) {
      const cx = Math.round(camera.position.x / 20) * 20;
      const cz = Math.round(camera.position.z / 20) * 20;
      const attr = moteGeo.getAttribute('position');
      for (let i = 0; i < MOTE_COUNT; i++) {
        const b = moteBase[i];
        attr.setXYZ(
          i,
          cx + b.bx + Math.sin(t * b.speed + b.phase) * 0.9,
          b.by + Math.cos(t * b.speed * 0.7 + b.phase) * 0.55,
          cz + b.bz + Math.sin(t * b.speed * 0.5 + b.phase * 1.3) * 0.7,
        );
      }
      attr.needsUpdate = true;
    }

    if (currentMood === 'danger') {
      const sun = group.children.find((o) => o.isDirectionalLight && o.castShadow);
      if (sun) sun.intensity = 1.8 + Math.sin(t * Math.PI * 2 * 1.5) * 0.7;
    }
  }

  return { applyPreset, updateForFrame, skyboxes };
}
