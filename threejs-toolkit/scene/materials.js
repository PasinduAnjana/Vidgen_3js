import * as THREE from 'three';

export const MATERIAL_NAMES = [
  'brick_warm',
  'brick_cream',
  'plaster_painted',
  'wood_planks',
  'wood_dark',
  'asphalt_road',
  'sidewalk_paver',
  'cobblestone',
  'diner_tile',
  'grass_stylized',
  'metal_painted',
  'roof_shingles',
];

export async function loadMaterialPack(renderer) {
  const loader = new THREE.TextureLoader();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const sets = new Map();

  const loadTex = (url, isSRGB) =>
    new Promise((resolve, reject) => {
      loader.load(
        url,
        (tex) => {
          tex.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
          tex.wrapS = THREE.RepeatWrapping;
          tex.wrapT = THREE.RepeatWrapping;
          tex.anisotropy = maxAniso;
          resolve(tex);
        },
        undefined,
        reject,
      );
    });

  const tryLoadTex = (url, isSRGB) =>
    loadTex(url, isSRGB).catch(() => null);

  await Promise.all(
    MATERIAL_NAMES.map(async (name) => {
      const base = `/assets/materials/${name}`;
      const [map, normalMap, roughnessMap, metalnessMap, aoMap] = await Promise.all([
        loadTex(`${base}/albedo.png`, true),
        loadTex(`${base}/normal.png`, false),
        loadTex(`${base}/roughness.png`, false),
        loadTex(`${base}/metalness.png`, false),
        tryLoadTex(`${base}/ao.png`, false),
      ]);
      sets.set(name, { map, normalMap, roughnessMap, metalnessMap, aoMap });
    }),
  );

  function getMaterial(name, opts = {}) {
    const set = sets.get(name);
    if (!set) throw new Error(`Unknown material "${name}"`);
    const [rx, ry] = opts.repeat || [1, 1];
    const cloneTex = (t) => {
      if (!t || (rx === 1 && ry === 1)) return t;
      const c = t.clone();
      c.repeat.set(rx, ry);
      c.needsUpdate = true;
      return c;
    };
    return new THREE.MeshStandardMaterial({
      map: cloneTex(set.map),
      normalMap: cloneTex(set.normalMap),
      normalScale: new THREE.Vector2(opts.normalScale ?? 1.0, opts.normalScale ?? 1.0),
      roughnessMap: cloneTex(set.roughnessMap),
      metalnessMap: cloneTex(set.metalnessMap),
      ...(set.aoMap ? { aoMap: cloneTex(set.aoMap), aoMapIntensity: opts.aoMapIntensity ?? 0.65 } : {}),
      roughness: opts.roughness ?? 1.0, // multiplied by roughnessMap
      metalness: opts.metalness ?? 1.0, // multiplied by metalnessMap
      color: opts.color ? new THREE.Color(opts.color) : new THREE.Color('#ffffff'),
    });
  }

  return { sets, getMaterial };
}
