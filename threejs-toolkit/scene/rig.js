import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

function drawStar(ctx, cx, cy, spikes, outerR, innerR, color) {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function makeShirtFrontOverlay(accentHex, style = 'hoodie', shirtText = '', emblem = 'star') {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 512);
  ctx.scale(2, 2);

  if (style === 'hoodie') {
    // Hood collar rim
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.arc(128, 4, 54, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = accentHex;
    ctx.beginPath();
    ctx.arc(128, 0, 44, 0, Math.PI);
    ctx.fill();

    // Bold hoodie drawstrings with aglet tips
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(104, 34); ctx.lineTo(100, 96);
    ctx.moveTo(152, 34); ctx.lineTo(156, 96);
    ctx.stroke();
    ctx.fillStyle = '#fff5cc';
    ctx.beginPath();
    ctx.arc(100, 98, 6, 0, Math.PI * 2);
    ctx.arc(156, 98, 6, 0, Math.PI * 2);
    ctx.fill();

    // Front kangaroo pocket with subtle top stitch
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.roundRect(56, 166, 144, 68, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Chest emblem or custom text
    if (shirtText) {
      ctx.fillStyle = accentHex;
      ctx.font = '900 28px "CaptionDisplay", "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(shirtText, 128, 132);
    } else if (emblem === 'star') {
      drawStar(ctx, 128, 124, 5, 24, 11, accentHex);
    } else {
      ctx.fillStyle = accentHex;
      ctx.beginPath();
      ctx.arc(128, 122, 20, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (style === 'jacket') {
    ctx.fillStyle = accentHex;
    ctx.fillRect(102, 0, 52, 256);
    ctx.strokeStyle = 'rgba(0,0,0,0.32)';
    ctx.lineWidth = 4;
    ctx.strokeRect(102, 0, 52, 256);
    // Lapel notches + buttons
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(72, 168, 22, 8);
    ctx.fillRect(162, 168, 22, 8);
  } else if (style === 'apron') {
    ctx.fillStyle = '#f5f5f2';
    ctx.fillRect(54, 42, 148, 214);
    ctx.fillStyle = accentHex;
    ctx.fillRect(54, 42, 148, 18);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(88, 152, 80, 52);
  } else {
    ctx.fillStyle = accentHex;
    ctx.fillRect(0, 0, 256, 24);
    if (emblem === 'star') {
      drawStar(ctx, 128, 116, 5, 22, 10, accentHex);
    }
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
  // Belt + buckle at top
  ctx.fillStyle = '#222026';
  ctx.fillRect(0, 0, 128, 22);
  ctx.fillStyle = '#d4a64a';
  ctx.fillRect(50, 4, 28, 14);
  // Shoes with crisp white sneaker sole at bottom 22%
  ctx.fillStyle = shoeHex;
  ctx.fillRect(0, 198, 128, 58);
  ctx.fillStyle = '#f4f4f6';
  ctx.fillRect(0, 240, 128, 16);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Classic smooth rounded cylindrical Roblox R6 head (LatheGeometry)
let _cachedR6HeadGeo = null;
function getR6HeadGeometry() {
  if (_cachedR6HeadGeo) return _cachedR6HeadGeo;
  const r = 0.64;
  const h = 0.64; // half-height -> total height 1.28
  const bevel = 0.20;
  const pts = [new THREE.Vector2(0, -h)];
  // Bottom rounded bevel
  for (let i = 0; i <= 6; i++) {
    const a = -Math.PI / 2 + (i / 6) * (Math.PI / 2);
    pts.push(new THREE.Vector2(r - bevel + Math.cos(a) * bevel, -h + bevel + Math.sin(a) * bevel));
  }
  // Top rounded bevel
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * (Math.PI / 2);
    pts.push(new THREE.Vector2(r - bevel + Math.cos(a) * bevel, h - bevel + Math.sin(a) * bevel));
  }
  pts.push(new THREE.Vector2(0, h));
  _cachedR6HeadGeo = new THREE.LatheGeometry(pts, 28);
  return _cachedR6HeadGeo;
}

function buildGlasses(frameColor = '#22242c') {
  const g = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: frameColor, roughness: 0.35, metalness: 0.4 });
  const lensMat = new THREE.MeshStandardMaterial({
    color: '#d8f0ff',
    roughness: 0.1,
    metalness: 0.15,
    transparent: true,
    opacity: 0.28,
  });
  for (const sx of [-0.24, 0.24]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.032, 8, 20), frameMat);
    rim.position.set(sx, 0.08, 0.64);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.16, 16), lensMat);
    lens.position.set(sx, 0.08, 0.635);
    g.add(rim, lens);
  }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.045, 0.04), frameMat);
  bridge.position.set(0, 0.10, 0.65);
  g.add(bridge);
  return g;
}

function buildAccessory(type, colorHex, accentHex = '#ffd166') {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.62, metalness: 0.05 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.45, metalness: 0.15 });

  if (type === 'cap') {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.69, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), mat);
    dome.position.set(0, 0.34, 0);
    dome.castShadow = true;
    const brim = new THREE.Mesh(new RoundedBoxGeometry(1.18, 0.10, 0.68, 2, 0.04), mat);
    brim.position.set(0, 0.38, 0.62);
    brim.castShadow = true;
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), accentMat);
    btn.position.set(0, 1.03, 0);
    g.add(dome, brim, btn);
  } else if (type === 'chef_hat') {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.66, 0.40, 20), mat);
    band.position.set(0, 0.68, 0);
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.78, 18, 12), mat);
    puff.scale.set(1.05, 0.72, 1.05);
    puff.position.set(0, 1.12, 0);
    band.castShadow = puff.castShadow = true;
    g.add(band, puff);
  } else if (type === 'beanie') {
    // Classic snug Roblox-style beanie with thick ribbed cuff + front star badge
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.69, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.58), mat);
    dome.position.set(0, 0.36, 0);
    dome.scale.set(1.0, 1.08, 1.0);
    dome.castShadow = true;
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.13, 10, 24), mat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(0, 0.38, 0);
    cuff.castShadow = true;
    // Star badge on front of cuff
    const badgeCanvas = document.createElement('canvas');
    badgeCanvas.width = 128; badgeCanvas.height = 128;
    const bctx = badgeCanvas.getContext('2d');
    drawStar(bctx, 64, 64, 5, 52, 22, accentHex);
    const badgeTex = new THREE.CanvasTexture(badgeCanvas);
    badgeTex.colorSpace = THREE.SRGBColorSpace;
    const badge = new THREE.Mesh(
      new THREE.PlaneGeometry(0.32, 0.32),
      new THREE.MeshBasicMaterial({ map: badgeTex, transparent: true }),
    );
    badge.position.set(0, 0.40, 0.80);
    g.add(dome, cuff, badge);
  } else if (type === 'party_hat') {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.96, 18), mat);
    cone.position.set(0, 1.05, 0);
    cone.castShadow = true;
    const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.055, 8, 18), accentMat);
    stripe.rotation.x = Math.PI / 2;
    stripe.position.set(0, 0.88, 0);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), accentMat);
    pom.position.set(0, 1.56, 0);
    g.add(cone, stripe, pom);
  } else if (type === 'hair_short') {
    // Sculpted rounded cap-hair hugging the cylindrical R6 head
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.68, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), mat);
    cap.position.set(0, 0.30, -0.02);
    cap.scale.set(1.02, 0.92, 1.04);
    const back = new THREE.Mesh(new THREE.CylinderGeometry(0.67, 0.66, 0.72, 18, 1, false, Math.PI * 0.58, Math.PI * 0.84), mat);
    back.position.set(0, 0.06, -0.02);
    const bang = new THREE.Mesh(new RoundedBoxGeometry(1.12, 0.24, 0.32, 2, 0.08), mat);
    bang.position.set(0, 0.52, 0.46);
    cap.castShadow = back.castShadow = bang.castShadow = true;
    g.add(cap, back, bang);
  } else if (type === 'hair_long') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.70, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), mat);
    cap.position.set(0, 0.30, -0.02);
    const back = new THREE.Mesh(new RoundedBoxGeometry(1.36, 1.65, 0.42, 2, 0.14), mat);
    back.position.set(0, -0.32, -0.54);
    const sideL = new THREE.Mesh(new RoundedBoxGeometry(0.24, 1.32, 0.56, 2, 0.08), mat);
    sideL.position.set(0.64, -0.14, -0.16);
    const sideR = sideL.clone();
    sideR.position.x = -0.64;
    cap.castShadow = back.castShadow = true;
    g.add(cap, back, sideL, sideR);
  } else if (type === 'headphones') {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.08, 8, 22, Math.PI), mat);
    band.position.set(0, 0.10, 0);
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
    shirtText = '',
    emblem = 'star',
    pants = '#2b3a55',
    accessory = 'cap',
    accessoryColor = '#c8232c',
    glasses = false,
    defaultFace = 'neutral',
  } = spec;

  const skinMat = new THREE.MeshStandardMaterial({ color: skin, roughness: 0.70, metalness: 0.02 });
  const torsoMat = new THREE.MeshStandardMaterial({ color: shirt, roughness: 0.76, metalness: 0.02 });
  const shirtFrontMat = new THREE.MeshStandardMaterial({
    map: makeShirtFrontOverlay(shirtAccent, shirtStyle, shirtText, emblem),
    transparent: true,
    alphaTest: 0.05,
    roughness: 0.76,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const sleeveMat = new THREE.MeshStandardMaterial({ color: shirt, roughness: 0.76, metalness: 0.02 });
  const pantsTex = makePantsTexture(pants);
  const legMat = new THREE.MeshStandardMaterial({ map: pantsTex, roughness: 0.78, metalness: 0.02 });

  const bodyMats = [skinMat, torsoMat, sleeveMat, legMat];

  const root = new THREE.Group();
  root.name = `char_${id}`;

  // Grounded radial contact-shadow disc at feet (y = 0.015) so characters never look floaty in dusk/night/interiors
  if (!createR6Character._contactTex) {
    const sc = document.createElement('canvas');
    sc.width = 128; sc.height = 128;
    const sctx = sc.getContext('2d');
    const grad = sctx.createRadialGradient(64, 64, 8, 64, 64, 60);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.44)');
    grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.22)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 128, 128);
    createR6Character._contactTex = new THREE.CanvasTexture(sc);
  }
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.1, 2.3),
    new THREE.MeshBasicMaterial({
      map: createR6Character._contactTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, 0.018, 0);
  contactShadow.name = 'contact_shadow';
  root.add(contactShadow);

  // Hip pivot at y = 3.0 (feet touch y = 0)
  const hip = new THREE.Group();
  hip.position.set(0, 3.0, 0);
  root.add(hip);

  const torso = new THREE.Mesh(new RoundedBoxGeometry(2.0, 2.0, 1.0, 2, 0.08), torsoMat);
  torso.castShadow = true;
  torso.receiveShadow = true;
  hip.add(torso);

  // Front-only shirt graphic plane
  const shirtFront = new THREE.Mesh(new THREE.PlaneGeometry(1.88, 1.88), shirtFrontMat);
  shirtFront.position.set(0, 0, 0.508);
  torso.add(shirtFront);

  // Neck & classic rounded cylindrical R6 Head
  const neck = new THREE.Group();
  neck.position.set(0, 1.0, 0);
  hip.add(neck);

  const head = new THREE.Mesh(getR6HeadGeometry(), skinMat);
  head.position.set(0, 0.64, 0);
  head.castShadow = true;
  head.receiveShadow = true;
  neck.add(head);

  // Curved cylindrical face wrap hugging the front of the R6 head (+Z = forward, zero floating edges!)
  const faceSet = faceBank[gender] || faceBank.male;
  const initFaceTex = faceBank.get ? faceBank.get(gender, defaultFace) : (faceSet.get(defaultFace) || faceSet.get('neutral'));
  const faceMat = new THREE.MeshStandardMaterial({
    map: initFaceTex,
    roughness: 0.68,
    metalness: 0.0,
    transparent: true,
    alphaTest: 0.05,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  // thetaStart = -0.82 rad, thetaLength = 1.64 rad centered on +Z (theta=0 in Three.js CylinderGeometry is +Z!)
  const faceGeo = new THREE.CylinderGeometry(0.652, 0.652, 1.06, 24, 1, true, -0.82, 1.64);
  const faceCard = new THREE.Mesh(faceGeo, faceMat);
  faceCard.position.set(0, -0.02, 0);
  head.add(faceCard);

  if (accessory && accessory !== 'none') {
    const acc = buildAccessory(accessory, accessoryColor, shirtAccent);
    acc.traverse((o) => {
      if (o.isMesh && o.material) bodyMats.push(o.material);
    });
    head.add(acc);
  }
  if (glasses) {
    const gl = buildGlasses('#22242c');
    head.add(gl);
  }

  // Arms with visible skin-colored hands (left is +X, right is -X when character faces +Z)
  const sleeveGeo = new RoundedBoxGeometry(0.96, 1.56, 0.96, 2, 0.08);
  const handGeo = new RoundedBoxGeometry(0.90, 0.44, 0.90, 2, 0.09);
  const leftShoulder = new THREE.Group();
  leftShoulder.position.set(1.5, 0.78, 0);
  hip.add(leftShoulder);
  const leftArm = new THREE.Mesh(sleeveGeo, sleeveMat);
  leftArm.position.set(0, -0.58, 0);
  leftArm.castShadow = true;
  leftArm.receiveShadow = true;
  const leftHand = new THREE.Mesh(handGeo, skinMat);
  leftHand.position.set(0, -1.56, 0);
  leftHand.castShadow = true;
  leftHand.receiveShadow = true;
  leftShoulder.add(leftArm, leftHand);

  const rightShoulder = new THREE.Group();
  rightShoulder.position.set(-1.5, 0.78, 0);
  hip.add(rightShoulder);
  const rightArm = new THREE.Mesh(sleeveGeo, sleeveMat);
  rightArm.position.set(0, -0.58, 0);
  rightArm.castShadow = true;
  rightArm.receiveShadow = true;
  const rightHand = new THREE.Mesh(handGeo, skinMat);
  rightHand.position.set(0, -1.56, 0);
  rightHand.castShadow = true;
  rightHand.receiveShadow = true;
  rightShoulder.add(rightArm, rightHand);

  const rightHandAnchor = new THREE.Group();
  rightHandAnchor.position.set(0, -1.78, 0.25);
  rightShoulder.add(rightHandAnchor);

  // Legs
  const legGeo = new RoundedBoxGeometry(0.96, 2.0, 0.96, 2, 0.08);
  const leftHip = new THREE.Group();
  leftHip.position.set(0.5, -1.0, 0);
  hip.add(leftHip);
  const leftLeg = new THREE.Mesh(legGeo, legMat);
  leftLeg.position.set(0, -1.0, 0);
  leftLeg.castShadow = true;
  leftLeg.receiveShadow = true;
  leftHip.add(leftLeg);

  const rightHip = new THREE.Group();
  rightHip.position.set(-0.5, -1.0, 0);
  hip.add(rightHip);
  const rightLeg = new THREE.Mesh(legGeo, legMat);
  rightLeg.position.set(0, -1.0, 0);
  rightLeg.castShadow = true;
  rightLeg.receiveShadow = true;
  rightHip.add(rightLeg);

  let currentFace = defaultFace;

  return {
    id,
    gender,
    defaultFace,
    root,
    hip,
    torso,
    neck,
    head,
    faceMat,
    leftShoulder,
    rightShoulder,
    rightHandAnchor,
    leftHip,
    rightHip,
    bodyMats,
    setFace(name, mouthOverride = null) {
      const key = mouthOverride ? `${name}__${mouthOverride}` : name;
      if (key === currentFace) return;
      const tex = faceBank.get
        ? faceBank.get(gender, name, mouthOverride)
        : (faceSet.get(name) || faceSet.get(defaultFace) || faceSet.get('neutral'));
      if (tex) {
        faceMat.map = tex;
        faceMat.needsUpdate = true;
        currentFace = key;
      }
    },
    setWhiteFlash(intensity) {
      for (const m of bodyMats) {
        if (!m.emissive) continue;
        m.emissive.setHex(intensity > 0 ? 0xffffff : 0x000000);
        m.emissiveIntensity = intensity;
      }
    },
    getHeadWorldPos(target = new THREE.Vector3()) {
      head.getWorldPosition(target);
      return target;
    },
  };
}
