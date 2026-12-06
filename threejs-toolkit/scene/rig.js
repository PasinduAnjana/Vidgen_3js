import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

function makeShirtTexture(colorHex, accentHex, style = 'hoodie') {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = colorHex;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle fabric grain
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  for (let y = 0; y < 256; y += 6) ctx.fillRect(0, y, 256, 2);

  if (style === 'hoodie') {
    // Collar + drawstrings + front pocket
    ctx.fillStyle = accentHex;
    ctx.beginPath();
    ctx.arc(128, 0, 48, 0, Math.PI);
    ctx.fill();
    ctx.strokeStyle = '#f4f4f4';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(108, 36); ctx.lineTo(104, 100);
    ctx.moveTo(148, 36); ctx.lineTo(152, 100);
    ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.beginPath();
    ctx.roundRect(62, 158, 132, 66, 14);
    ctx.fill();
    // Simple geometric emblem on chest
    ctx.fillStyle = accentHex;
    ctx.beginPath();
    ctx.arc(128, 102, 22, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'jacket') {
    ctx.fillStyle = accentHex;
    ctx.fillRect(102, 0, 52, 256);
    ctx.strokeStyle = 'rgba(0,0,0,0.28)';
    ctx.lineWidth = 4;
    ctx.strokeRect(102, 0, 52, 256);
  } else if (style === 'apron') {
    ctx.fillStyle = '#f5f5f2';
    ctx.fillRect(54, 42, 148, 214);
    ctx.fillStyle = accentHex;
    ctx.fillRect(54, 42, 148, 18);
  } else {
    // tshirt
    ctx.fillStyle = accentHex;
    ctx.fillRect(0, 0, 256, 24);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePantsTexture(pantsHex, shoeHex = '#23252c') {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = pantsHex;
  ctx.fillRect(0, 0, 128, 256);
  // Belt at top
  ctx.fillStyle = '#222026';
  ctx.fillRect(0, 0, 128, 22);
  // Shoes at bottom 22%
  ctx.fillStyle = shoeHex;
  ctx.fillRect(0, 200, 128, 56);
  ctx.fillStyle = '#f2f2f2';
  ctx.fillRect(0, 242, 128, 14);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildAccessory(type, colorHex) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.65, metalness: 0.05 });

  if (type === 'cap') {
    const crown = new THREE.Mesh(new RoundedBoxGeometry(1.34, 0.45, 1.34, 2, 0.10), mat);
    crown.position.set(0, 0.62, 0);
    crown.castShadow = true;
    const brim = new THREE.Mesh(new RoundedBoxGeometry(1.28, 0.12, 0.72, 2, 0.04), mat);
    brim.position.set(0, 0.44, 0.72);
    brim.castShadow = true;
    g.add(crown, brim);
  } else if (type === 'chef_hat') {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.64, 0.38, 16), mat);
    band.position.set(0, 0.72, 0);
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.76, 16, 12), mat);
    puff.scale.set(1.05, 0.75, 1.05);
    puff.position.set(0, 1.15, 0);
    band.castShadow = puff.castShadow = true;
    g.add(band, puff);
  } else if (type === 'beanie') {
    const dome = new THREE.Mesh(new RoundedBoxGeometry(1.36, 0.52, 1.36, 2, 0.18), mat);
    dome.position.set(0, 0.66, 0);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), mat);
    pom.position.set(0, 1.02, 0);
    g.add(dome, pom);
  } else if (type === 'hair_short') {
    const top = new THREE.Mesh(new RoundedBoxGeometry(1.34, 0.34, 1.36, 2, 0.08), mat);
    top.position.set(0, 0.62, -0.04);
    const back = new THREE.Mesh(new RoundedBoxGeometry(1.34, 0.82, 0.28, 2, 0.06), mat);
    back.position.set(0, 0.20, -0.58);
    top.castShadow = back.castShadow = true;
    g.add(top, back);
  } else if (type === 'hair_long') {
    const top = new THREE.Mesh(new RoundedBoxGeometry(1.38, 0.36, 1.40, 2, 0.10), mat);
    top.position.set(0, 0.62, -0.04);
    const back = new THREE.Mesh(new RoundedBoxGeometry(1.38, 1.75, 0.34, 2, 0.08), mat);
    back.position.set(0, -0.25, -0.60);
    const sideL = new THREE.Mesh(new RoundedBoxGeometry(0.22, 1.35, 0.55, 2, 0.06), mat);
    sideL.position.set(0.66, -0.05, -0.22);
    const sideR = sideL.clone();
    sideR.position.x = -0.66;
    g.add(top, back, sideL, sideR);
  } else if (type === 'headphones') {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.08, 8, 20, Math.PI), mat);
    band.position.set(0, 0.12, 0);
    const cupL = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.18, 16), mat);
    cupL.rotation.z = Math.PI / 2;
    cupL.position.set(0.70, 0.02, 0);
    const cupR = cupL.clone();
    cupR.position.x = -0.70;
    g.add(band, cupL, cupR);
  }
  return g;
}

export function createR6Character(spec, faceBank) {
  const {
    id = 'char',
    gender = 'male',
    skin = '#f2c79d',
    shirt = '#e03e36',
    shirtAccent = '#ffd166',
    shirtStyle = 'hoodie',
    pants = '#2b3a55',
    accessory = 'cap',
    accessoryColor = '#c8232c',
    defaultFace = 'neutral',
  } = spec;

  const skinMat = new THREE.MeshStandardMaterial({ color: skin, roughness: 0.72, metalness: 0.02 });
  const shirtTex = makeShirtTexture(shirt, shirtAccent, shirtStyle);
  const torsoMat = new THREE.MeshStandardMaterial({ map: shirtTex, roughness: 0.75, metalness: 0.02 });
  const sleeveMat = new THREE.MeshStandardMaterial({ color: shirt, roughness: 0.75, metalness: 0.02 });
  const pantsTex = makePantsTexture(pants);
  const legMat = new THREE.MeshStandardMaterial({ map: pantsTex, roughness: 0.78, metalness: 0.02 });

  const bodyMats = [skinMat, torsoMat, sleeveMat, legMat];

  const root = new THREE.Group();
  root.name = `char_${id}`;

  // Hip pivot at y = 3.0 (feet touch y = 0)
  const hip = new THREE.Group();
  hip.position.set(0, 3.0, 0);
  root.add(hip);

  const torso = new THREE.Mesh(new RoundedBoxGeometry(2.0, 2.0, 1.0, 2, 0.07), torsoMat);
  torso.castShadow = true;
  torso.receiveShadow = true;
  hip.add(torso);

  // Neck & Head
  const neck = new THREE.Group();
  neck.position.set(0, 1.0, 0);
  hip.add(neck);

  const head = new THREE.Mesh(new RoundedBoxGeometry(1.25, 1.25, 1.25, 3, 0.20), skinMat);
  head.position.set(0, 0.625, 0);
  head.castShadow = true;
  head.receiveShadow = true;
  neck.add(head);

  // Sharp face plane slightly in front of head (+Z = forward)
  const faceSet = faceBank[gender] || faceBank.male;
  const faceMat = new THREE.MeshBasicMaterial({
    map: faceSet.get(defaultFace) || faceSet.get('neutral'),
    transparent: true,
    alphaTest: 0.05,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const faceCard = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 1.16), faceMat);
  faceCard.position.set(0, 0, 0.635);
  head.add(faceCard);

  if (accessory && accessory !== 'none') {
    const acc = buildAccessory(accessory, accessoryColor);
    acc.traverse((o) => {
      if (o.isMesh && o.material) bodyMats.push(o.material);
    });
    head.add(acc);
  }

  // Arms (left is +X, right is -X when character faces +Z)
  const armGeo = new RoundedBoxGeometry(0.96, 1.96, 0.96, 2, 0.07);
  const leftShoulder = new THREE.Group();
  leftShoulder.position.set(1.5, 0.78, 0);
  hip.add(leftShoulder);
  const leftArm = new THREE.Mesh(armGeo, sleeveMat);
  leftArm.position.set(0, -0.78, 0);
  leftArm.castShadow = true;
  leftShoulder.add(leftArm);

  const rightShoulder = new THREE.Group();
  rightShoulder.position.set(-1.5, 0.78, 0);
  hip.add(rightShoulder);
  const rightArm = new THREE.Mesh(armGeo, sleeveMat);
  rightArm.position.set(0, -0.78, 0);
  rightArm.castShadow = true;
  rightShoulder.add(rightArm);

  const rightHandAnchor = new THREE.Group();
  rightHandAnchor.position.set(0, -1.78, 0.25);
  rightShoulder.add(rightHandAnchor);

  // Legs
  const legGeo = new RoundedBoxGeometry(0.96, 2.0, 0.96, 2, 0.07);
  const leftHip = new THREE.Group();
  leftHip.position.set(0.5, -1.0, 0);
  hip.add(leftHip);
  const leftLeg = new THREE.Mesh(legGeo, legMat);
  leftLeg.position.set(0, -1.0, 0);
  leftLeg.castShadow = true;
  leftHip.add(leftLeg);

  const rightHip = new THREE.Group();
  rightHip.position.set(-0.5, -1.0, 0);
  hip.add(rightHip);
  const rightLeg = new THREE.Mesh(legGeo, legMat);
  rightLeg.position.set(0, -1.0, 0);
  rightLeg.castShadow = true;
  rightHip.add(rightLeg);

  return {
    id,
    gender,
    defaultFace,
    root,
    hip,
    neck,
    head,
    faceCard,
    faceMat,
    faceSet,
    leftShoulder,
    rightShoulder,
    rightHandAnchor,
    leftHip,
    rightHip,
    bodyMats,
    setFace(name) {
      const tex = faceSet.get(name) || faceSet.get(defaultFace) || faceSet.get('neutral');
      if (faceMat.map !== tex) {
        faceMat.map = tex;
        faceMat.needsUpdate = true;
      }
    },
    setWhiteFlash(intensity) {
      for (const m of bodyMats) {
        if (!m.emissive) continue;
        if (intensity > 0) {
          m.emissive.setRGB(1, 1, 1);
          m.emissiveIntensity = intensity;
        } else {
          m.emissive.setRGB(0, 0, 0);
          m.emissiveIntensity = 0;
        }
      }
    },
    getHeadWorldPos(target = new THREE.Vector3()) {
      return head.getWorldPosition(target);
    },
  };
}
