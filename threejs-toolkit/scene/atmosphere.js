import * as THREE from 'three';

/**
 * Skybox-safe atmospheric depth helpers for outdoor places.
 * IMPORTANT: These NEVER replace or obscure `scene.background` (our 2K cubemap skyboxes);
 * they only add distant ground-level horizon silhouettes, translucent lamp cones,
 * and optional night-sky accents positioned cleanly in world space.
 */

/**
 * Rolling distant hills + optional silhouetted town rooftops far behind the street
 * so wide/aerial shots never see an abrupt empty horizon.
 */
export function createHorizonBackdrop({
  z = -78,
  hillColor = '#3f6e47',
  hillTintBack = '#2e523a',
  includeHouses = true,
  litWindows = true,
} = {}) {
  const g = new THREE.Group();
  g.name = 'horizon_backdrop';

  const frontHillMat = new THREE.MeshStandardMaterial({ color: hillColor, roughness: 0.95, metalness: 0.0 });
  const backHillMat = new THREE.MeshStandardMaterial({ color: hillTintBack, roughness: 0.96, metalness: 0.0 });

  // Soft rolling hills kept low along the horizon so the 2K skybox dominates the sky
  const hills = [
    [-75, -10, z - 12, 52, 24, 24, backHillMat],
    [-20, -11, z - 18, 62, 27, 26, backHillMat],
    [45, -10, z - 14, 58, 25, 24, backHillMat],
    [95, -11, z - 16, 48, 22, 24, backHillMat],
    [-50, -12, z, 44, 20, 20, frontHillMat],
    [15, -12, z + 2, 48, 21, 20, frontHillMat],
    [72, -12, z, 42, 19, 20, frontHillMat],
  ];
  for (const [hx, hy, hz, rx, ry, rz, mat] of hills) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), mat);
    m.scale.set(rx, ry, rz);
    m.position.set(hx, hy, hz);
    g.add(m);
  }

  if (includeHouses) {
    const bodyColors = ['#6e564d', '#5d5361', '#786153', '#4f5d6b'];
    const roofMat = new THREE.MeshStandardMaterial({ color: '#332b30', roughness: 0.9 });
    const winMat = new THREE.MeshStandardMaterial({
      color: '#ffe8a3',
      emissive: '#ffbe4f',
      emissiveIntensity: litWindows ? 1.7 : 0.0,
      roughness: 0.3,
    });
    for (let i = -5; i <= 5; i++) {
      const hx = i * 16 + ((i * 7) % 5);
      const hz = z + 16 + (Math.abs(i) % 3) * 4;
      const hw = 7.5 + (Math.abs(i) % 3) * 1.4;
      const hh = 7.2 + ((i + 10) % 3) * 1.8;
      const hd = 7.0;
      const houseMat = new THREE.MeshStandardMaterial({ color: bodyColors[Math.abs(i) % bodyColors.length], roughness: 0.9 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(hw, hh, hd), houseMat);
      body.position.set(hx, hh / 2 - 0.5, hz);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(hw * 0.78, 3.6, 4), roofMat);
      roof.rotation.y = Math.PI / 4;
      roof.position.set(hx, hh + 1.2, hz);
      g.add(body, roof);

      if (litWindows) {
        for (const wx of [-hw * 0.22, hw * 0.22]) {
          const w = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.5), winMat);
          w.position.set(hx + wx, hh * 0.58, hz + hd / 2 + 0.08);
          g.add(w);
        }
      }
    }
  }

  return g;
}

/**
 * Translucent volumetric-style streetlamp light cone (additive soft gradient, never blocks camera raycasts
 * when placed inside `place.foliage`).
 */
export function createLampLightCone({ color = '#ffd58a', height = 8.5, topRadius = 0.45, bottomRadius = 3.6, opacity = 0.14 } = {}) {
  const geo = new THREE.ConeGeometry(bottomRadius, height, 18, 1, true);
  // Shift apex to top (y = 0) and base down to -height
  geo.translate(0, -height / 2, 0);
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const cone = new THREE.Mesh(geo, mat);
  cone.name = 'lamp_light_cone';
  return cone;
}

/**
 * Optional crisp glowing moon positioned cleanly in night/blue-hour skies WITHOUT replacing the 2K cubemap skybox.
 * Place inside `place.foliage` so it never interferes with camera collision raycasts.
 */
export function createNightMoon({ pos = [-22, 48, -110], radius = 4.4, color = '#fff9e6' } = {}) {
  const g = new THREE.Group();
  g.name = 'night_moon';
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 20, 16),
    new THREE.MeshBasicMaterial({ color, fog: false }),
  );
  moon.position.set(...pos);

  // Subtle soft halo sprite around the moon that blends additively over any night skybox
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 12, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255, 248, 224, 0.55)');
  grad.addColorStop(0.45, 'rgba(180, 210, 255, 0.18)');
  grad.addColorStop(1, 'rgba(180, 210, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const haloTex = new THREE.CanvasTexture(c);
  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: haloTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }),
  );
  halo.position.set(...pos);
  halo.scale.set(radius * 5.2, radius * 5.2, 1);

  g.add(moon, halo);
  return g;
}
