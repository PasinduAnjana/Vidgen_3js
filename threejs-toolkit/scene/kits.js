import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
const glbCache = new Map();

/**
 * Load a CC0 `.glb` / `.gltf` model (from `/assets/kits/...` or `/project/assets/kits/...`),
 * cache the template scene, normalize its height to `targetHeight` (R6 character = 5.0 units),
 * ground its bounding-box bottom cleanly at `y = 0`, and enable soft shadows on all meshes.
 */
export async function loadGLBAsset(url, { targetHeight = 5.0, castShadow = true, receiveShadow = true } = {}) {
  if (!glbCache.has(url)) {
    const gltf = await loader.loadAsync(url);
    glbCache.set(url, gltf.scene);
  }
  const clone = glbCache.get(url).clone(true);

  const box = new THREE.Box3().setFromObject(clone);
  const size = new THREE.Vector3();
  box.getSize(size);
  const h = Math.max(0.001, size.y);
  const scale = targetHeight / h;
  clone.scale.setScalar(scale);

  // Recompute bounds after scaling to center X/Z and rest feet/base exactly at y = 0
  clone.updateMatrixWorld(true);
  const scaledBox = new THREE.Box3().setFromObject(clone);
  const center = new THREE.Vector3();
  scaledBox.getCenter(center);
  clone.position.set(-center.x, -scaledBox.min.y, -center.z);

  const wrapper = new THREE.Group();
  wrapper.name = `glb_${url.split('/').pop()?.replace(/\.[^.]+$/, '') || 'asset'}`;
  clone.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = castShadow;
      o.receiveShadow = receiveShadow;
    }
  });
  wrapper.add(clone);
  return wrapper;
}
