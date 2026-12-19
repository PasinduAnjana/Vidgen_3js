import * as THREE from 'three';

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function smoothstep(x) { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); }

// Extreme silent/reaction faces that should NOT be overwritten by lip-sync frames
const NO_LIPSYNC_FACES = new Set(['shocked', 'furious', 'scared', 'cry', 'dead', 'sleepy']);

function snapshotRigPose(rig) {
  return {
    hipY: rig.hip.position.y,
    hipRot: rig.hip.rotation.clone(),
    neckRot: rig.neck.rotation.clone(),
    lShRot: rig.leftShoulder.rotation.clone(),
    rShRot: rig.rightShoulder.rotation.clone(),
    lHipRot: rig.leftHip.rotation.clone(),
    rHipRot: rig.rightHip.rotation.clone(),
  };
}

function applyBlendedPose(rig, a, b, alpha) {
  const k = smoothstep(alpha);
  rig.hip.position.y = THREE.MathUtils.lerp(a.hipY, b.hipY, k);
  const lerpEuler = (dst, e1, e2) => {
    dst.set(
      THREE.MathUtils.lerp(e1.x, e2.x, k),
      THREE.MathUtils.lerp(e1.y, e2.y, k),
      THREE.MathUtils.lerp(e1.z, e2.z, k),
    );
  };
  lerpEuler(rig.hip.rotation, a.hipRot, b.hipRot);
  lerpEuler(rig.neck.rotation, a.neckRot, b.neckRot);
  lerpEuler(rig.leftShoulder.rotation, a.lShRot, b.lShRot);
  lerpEuler(rig.rightShoulder.rotation, a.rShRot, b.rShRot);
  lerpEuler(rig.leftHip.rotation, a.lHipRot, b.lHipRot);
  lerpEuler(rig.rightHip.rotation, a.rHipRot, b.rHipRot);
}

function pickMouthForWord(activeWord, t) {
  if (activeWord && activeWord.w) {
    const clean = activeWord.w.toLowerCase().replace(/[^a-z]/g, '');
    const dur = Math.max(0.06, (activeWord.e ?? t + 0.12) - (activeWord.s ?? t));
    const u = clamp((t - (activeWord.s ?? t)) / dur, 0, 0.999);
    if (u > 0.86) return null; // brief close at end of word
    const idx = Math.floor(u * Math.max(1, clean.length));
    const ch = clean[idx] || 'a';
    if ('ouwy'.includes(ch)) return 'talk_c';
    if ('ei'.includes(ch)) return 'talk_b';
    if ('a'.includes(ch)) return 'talk_a';
    return ['talk_a', 'talk_b', 'talk_c'][Math.floor(u * 3) % 3];
  }
  const mouths = ['talk_a', 'talk_b', 'talk_c', null];
  return mouths[Math.floor(t / 0.11) % mouths.length];
}

function applySinglePose(rig, t, state = {}) {
  const {
    anim = 'idle',
    pose = 'none',
    speed = 8.0,
    phase = 0,
    talking = false,
    isSpeakingNow = true,
    lookAt = null,
    lying = 0, // 0..1
  } = state;

  // 1. Always reset to exact rest pose (pure function of t)
  rig.hip.position.set(0, 3.0, 0);
  rig.hip.rotation.set(0, 0, 0);
  rig.neck.rotation.set(0, 0, 0);
  rig.leftShoulder.rotation.set(0, 0, 0);
  rig.rightShoulder.rotation.set(0, 0, 0);
  rig.leftHip.rotation.set(0, 0, 0);
  rig.rightHip.rotation.set(0, 0, 0);

  // Continuous living micro-motion so NO character ever looks like a frozen statue
  const breathe = Math.sin(t * 2.8 + phase);
  const weightShift = Math.sin(t * 1.35 + phase * 0.7);
  const headDriftY = Math.sin(t * 1.15 + phase * 1.3) * 0.11;
  const headDriftX = Math.sin(t * 1.7 + phase * 0.5) * 0.04;

  // 2. Base animation curve
  if (anim === 'walk') {
    const omega = (speed / 14.5) * Math.PI * 2 * 2.2;
    const p = t * omega + phase;
    const s = Math.sin(p);
    rig.leftHip.rotation.x = s * 0.65;
    rig.rightHip.rotation.x = -s * 0.65;
    rig.leftShoulder.rotation.x = -s * 0.55;
    rig.rightShoulder.rotation.x = s * 0.55;
    rig.hip.position.y = 3.0 + Math.abs(Math.sin(p)) * 0.12;
    rig.hip.rotation.y = s * 0.07;
    rig.neck.rotation.x = Math.abs(s) * 0.04;
  } else if (anim === 'wave') {
    rig.rightShoulder.rotation.set(-2.55, 0, -0.35 + Math.sin(t * 10 + phase) * 0.38);
    rig.leftShoulder.rotation.set(breathe * 0.08, 0, 0.10 + breathe * 0.04);
    rig.hip.position.y = 3.0 + Math.abs(Math.sin(t * 5 + phase)) * 0.05;
    rig.hip.rotation.z = -0.06 + Math.sin(t * 5 + phase) * 0.04;
    rig.neck.rotation.z = 0.08 + Math.sin(t * 5 + phase) * 0.05;
  } else if (anim === 'point') {
    const pulse = Math.sin(t * 4.5 + phase) * 0.07;
    rig.rightShoulder.rotation.set(-1.55 + pulse, 0, -0.08);
    rig.leftShoulder.rotation.set(0.12 + breathe * 0.06, 0, 0.10);
    rig.hip.position.y = 3.0 + breathe * 0.04;
    rig.hip.rotation.y = -0.18 + weightShift * 0.04;
    rig.neck.rotation.y = 0.12 + headDriftY * 0.4;
  } else if (anim === 'laugh') {
    const b = Math.sin(t * 14 + phase);
    rig.hip.position.y = 3.0 + Math.abs(b) * 0.08;
    rig.hip.rotation.x = -0.16 + b * 0.08;
    rig.leftShoulder.rotation.set(-0.55 + b * 0.12, 0, 0.28);
    rig.rightShoulder.rotation.set(-0.55 - b * 0.12, 0, -0.28);
    rig.neck.rotation.x = -0.12 + b * 0.08;
  } else if (anim === 'cheer' || anim === 'dance') {
    const b = Math.sin(t * 8 + phase);
    rig.leftShoulder.rotation.set(-2.6, 0, 0.25 + b * 0.24);
    rig.rightShoulder.rotation.set(-2.6, 0, -0.25 - b * 0.24);
    rig.hip.position.y = 3.0 + Math.abs(b) * 0.18;
    rig.hip.rotation.z = b * 0.09;
    rig.neck.rotation.z = -b * 0.08;
  } else if (anim === 'jump') {
    const u = Math.sin((t * 3 + phase) % Math.PI);
    rig.hip.position.y = 3.0 + u * 1.4;
    rig.leftShoulder.rotation.x = -2.4 * u;
    rig.rightShoulder.rotation.x = -2.4 * u;
    rig.leftHip.rotation.x = 0.35 * u;
    rig.rightHip.rotation.x = -0.25 * u;
  } else if (anim === 'sit') {
    rig.hip.position.y = 2.05 + breathe * 0.03;
    rig.hip.rotation.z = weightShift * 0.03;
    rig.leftHip.rotation.x = -1.48;
    rig.rightHip.rotation.x = -1.48;
    rig.leftShoulder.rotation.set(-0.35 + breathe * 0.06, 0, 0.06);
    rig.rightShoulder.rotation.set(-0.35 - breathe * 0.06, 0, -0.06);
    rig.neck.rotation.y = headDriftY;
    rig.neck.rotation.x = headDriftX;
  } else if (anim === 'eat') {
    const chew = Math.sin(t * 5.2 + phase);
    rig.hip.position.y = 3.0 + breathe * 0.04;
    rig.rightShoulder.rotation.set(-1.35 + chew * 0.45, 0.28, -0.15);
    rig.leftShoulder.rotation.set(-0.25 + breathe * 0.05, 0, 0.08);
    rig.neck.rotation.x = 0.08 + Math.max(0, chew) * 0.09;
  } else if (anim === 'phone') {
    const scroll = Math.sin(t * 3.6 + phase);
    rig.hip.position.y = 3.0 + breathe * 0.035;
    rig.hip.rotation.z = weightShift * 0.03;
    rig.rightShoulder.rotation.set(-1.15 + scroll * 0.06, 0.32, -0.10);
    rig.leftShoulder.rotation.set(-1.05 - scroll * 0.04, -0.25, 0.10);
    rig.neck.rotation.x = 0.32 + Math.sin(t * 2.1 + phase) * 0.05;
    rig.neck.rotation.y = Math.sin(t * 1.4 + phase) * 0.06;
  } else if (anim === 'flip_burger') {
    const flip = Math.sin(t * 4.5 + phase);
    rig.hip.position.y = 3.0 + Math.abs(flip) * 0.05;
    rig.rightShoulder.rotation.set(-1.05 - Math.max(0, flip) * 0.72, 0, -0.15);
    rig.leftShoulder.rotation.set(-0.5 + breathe * 0.08, 0, 0.12);
    rig.hip.rotation.x = 0.08 + Math.max(0, flip) * 0.05;
    rig.neck.rotation.x = 0.12 - Math.max(0, flip) * 0.08;
  } else if (anim === 'run' || anim === 'sprint') {
    const p = t * 14.5 + phase;
    const s = Math.sin(p);
    rig.hip.rotation.x = 0.22;
    rig.hip.position.y = 3.0 + Math.abs(s) * 0.26;
    rig.hip.rotation.y = s * 0.14;
    rig.leftHip.rotation.x = s * 1.08;
    rig.rightHip.rotation.x = -s * 1.08;
    rig.leftShoulder.rotation.x = -s * 1.05;
    rig.rightShoulder.rotation.x = s * 1.05;
    rig.neck.rotation.x = -0.14;
  } else if (anim === 'flinch') {
    const tremor = Math.sin(t * 22 + phase) * 0.04;
    rig.hip.position.y = 2.86 + Math.abs(tremor) * 0.6;
    rig.hip.rotation.x = -0.26 + tremor;
    rig.leftShoulder.rotation.set(-1.65, 0.28, 0.45 + tremor);
    rig.rightShoulder.rotation.set(-1.65, -0.28, -0.45 - tremor);
    rig.leftHip.rotation.x = 0.24;
    rig.rightHip.rotation.x = -0.18;
    rig.neck.rotation.x = -0.16;
  } else if (anim === 'look_around') {
    const scan = Math.sin(t * 2.6 + phase);
    rig.hip.position.y = 3.0 + breathe * 0.04;
    rig.hip.rotation.y = scan * 0.24;
    rig.neck.rotation.y = scan * 0.58;
    rig.neck.rotation.x = Math.sin(t * 5.2 + phase) * 0.06;
    rig.leftShoulder.rotation.set(-0.28, 0, 0.14);
    rig.rightShoulder.rotation.set(-0.28, 0, -0.14);
  } else if (anim === 'cover_eyes') {
    const sway = Math.sin(t * 3.4 + phase) * 0.05;
    rig.hip.position.y = 3.0 + breathe * 0.04;
    rig.hip.rotation.z = sway;
    rig.leftShoulder.rotation.set(-2.25, -0.48, 0.34);
    rig.rightShoulder.rotation.set(-2.25, 0.48, -0.34);
    rig.neck.rotation.x = 0.14;
  } else if (anim === 'dribble') {
    const b = Math.sin(t * 9.5 + phase);
    rig.hip.position.y = 2.88 + Math.abs(b) * 0.16;
    rig.hip.rotation.x = 0.14;
    rig.hip.rotation.z = b * 0.06;
    rig.rightShoulder.rotation.set(-0.85 - Math.max(0, b) * 0.52, 0.15, -0.22);
    rig.leftShoulder.rotation.set(-0.45, 0, 0.32 + b * 0.08);
    rig.leftHip.rotation.x = -0.16;
    rig.rightHip.rotation.x = 0.16;
  } else if (anim === 'throw') {
    const u = ((t * 2.2 + phase) % 1 + 1) % 1;
    const armX = u < 0.4 ? THREE.MathUtils.lerp(-0.4, -2.85, u / 0.4) : THREE.MathUtils.lerp(-2.85, -0.75, (u - 0.4) / 0.6);
    rig.rightShoulder.rotation.set(armX, 0.1, -0.15);
    rig.leftShoulder.rotation.set(-0.5, 0, 0.25);
    rig.hip.position.y = 3.0 + (u > 0.35 && u < 0.65 ? 0.32 : 0);
    rig.hip.rotation.x = u > 0.4 ? 0.14 : -0.10;
  } else {
    // Lively idle moving hold (breathing + weight shift + subtle arm & head life)
    rig.hip.position.y = 3.0 + breathe * 0.055;
    rig.hip.rotation.z = weightShift * 0.035;
    rig.hip.rotation.y = weightShift * 0.04;
    rig.leftShoulder.rotation.set(breathe * 0.06, 0, 0.08 + breathe * 0.045);
    rig.rightShoulder.rotation.set(-breathe * 0.06, 0, -0.08 - breathe * 0.045);
    rig.neck.rotation.y = headDriftY;
    rig.neck.rotation.x = headDriftX;
  }

  // 3. Lively talking body language (gestures + expressive head nods whenever speaking!)
  const activelySpeaking = Boolean(talking && isSpeakingNow);
  if (activelySpeaking && anim !== 'walk' && lying <= 0 && (!pose || pose === 'none')) {
    const g1 = Math.sin(t * 6.2 + phase);
    const g2 = Math.sin(t * 3.7 + phase * 1.9);
    const nod = Math.sin(t * 7.4 + phase * 0.6);
    rig.hip.position.y += Math.abs(g1) * 0.04;
    rig.hip.rotation.y += g2 * 0.06;
    rig.hip.rotation.x += Math.max(0, nod) * 0.035;
    rig.neck.rotation.x += nod * 0.08;
    rig.neck.rotation.z += g2 * 0.06;
    if (anim === 'idle' || anim === 'sit') {
      // Expressive conversational hand gestures
      rig.rightShoulder.rotation.x -= 0.55 + Math.max(0, g1) * 0.55;
      rig.rightShoulder.rotation.z -= 0.14 + Math.abs(g2) * 0.16;
      rig.leftShoulder.rotation.x -= 0.35 + Math.max(0, -g1) * 0.45;
      rig.leftShoulder.rotation.z += 0.12 + Math.abs(g1) * 0.14;
    }
  }

  // 4. Key pose overlay (always animated with living motion — never frozen!)
  if (pose && pose !== 'none' && anim !== 'walk') {
    const pulse = Math.sin(t * 4.2 + phase) * 0.08;
    const sway = Math.sin(t * 2.4 + phase) * 0.05;
    rig.hip.position.y = 3.0 + breathe * 0.05;
    if (pose === 'arms_up') {
      rig.leftShoulder.rotation.set(-2.75 + pulse, 0, 0.25 + sway);
      rig.rightShoulder.rotation.set(-2.75 - pulse, 0, -0.25 - sway);
      rig.hip.rotation.z = sway * 0.6;
    } else if (pose === 'shock') {
      const tremble = Math.sin(t * 18 + phase) * 0.035;
      rig.hip.rotation.x = -0.18 + tremble;
      rig.leftShoulder.rotation.set(-1.45 + pulse * 0.5, 0, 0.72 + tremble);
      rig.rightShoulder.rotation.set(-1.45 - pulse * 0.5, 0, -0.72 - tremble);
      rig.neck.rotation.x = -0.08 + tremble;
    } else if (pose === 'shrug') {
      rig.leftShoulder.rotation.set(-0.85 + pulse, 0, 0.55 + sway);
      rig.rightShoulder.rotation.set(-0.85 + pulse, 0, -0.55 - sway);
      rig.neck.rotation.z = 0.16 + sway;
      rig.hip.rotation.z = -sway * 0.5;
    } else if (pose === 'facepalm') {
      rig.rightShoulder.rotation.set(-2.35 + sway * 0.5, 0.45, -0.20);
      rig.leftShoulder.rotation.set(0.08 + breathe * 0.05, 0, 0.10);
      rig.neck.rotation.x = 0.22 + Math.sin(t * 3.0 + phase) * 0.05;
      rig.neck.rotation.y = Math.sin(t * 2.5 + phase) * 0.08;
    } else if (pose === 'head_down') {
      rig.neck.rotation.x = 0.42 + breathe * 0.05;
      rig.hip.rotation.x = 0.10 + breathe * 0.03;
      rig.leftShoulder.rotation.z = 0.08 + breathe * 0.03;
      rig.rightShoulder.rotation.z = -0.08 - breathe * 0.03;
    } else if (pose === 'point') {
      rig.rightShoulder.rotation.set(-1.58 + pulse, 0, -0.06);
      rig.leftShoulder.rotation.set(0.10 + breathe * 0.06, 0, 0.10);
      rig.hip.rotation.y = -0.22 + sway * 0.5;
    }
    if (activelySpeaking) {
      rig.neck.rotation.x += Math.sin(t * 7.2 + phase) * 0.06;
    }
  }

  // 5. Optional lookAt (clamped to ±35 deg so face never turns away from body)
  if (lookAt) {
    rig.root.updateMatrixWorld(true);
    const headPos = rig.getHeadWorldPos();
    const toTarget = new THREE.Vector3().subVectors(lookAt, headPos);
    const bodyYaw = rig.root.rotation.y;
    const worldYaw = Math.atan2(toTarget.x, toTarget.z);
    let relYaw = ((worldYaw - bodyYaw + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (relYaw < -Math.PI) relYaw += Math.PI * 2;
    const maxYaw = THREE.MathUtils.degToRad(35);
    rig.neck.rotation.y = clamp(relYaw, -maxYaw, maxYaw);
    const horiz = Math.hypot(toTarget.x, toTarget.z) || 1;
    rig.neck.rotation.x = clamp(-Math.atan2(toTarget.y, horiz), -0.38, 0.38);
  }

  // 6. Lying down rotation (e.g. knocked over / asleep)
  if (lying > 0) {
    const k = smoothstep(lying);
    rig.hip.rotation.x += (Math.PI / 2) * k;
    rig.hip.position.y = THREE.MathUtils.lerp(rig.hip.position.y, 0.55, k);
  }
}

export function poseCharacter(rig, t, state = {}) {
  const {
    phase = 0,
    face = null,
    talking = false,
    isSpeakingNow = true,
    activeWord = null,
    prevState = null,
    blend = 1,
  } = state;

  if (prevState && blend < 1) {
    applySinglePose(rig, t, { ...state, ...prevState });
    const poseA = snapshotRigPose(rig);
    applySinglePose(rig, t, state);
    const poseB = snapshotRigPose(rig);
    applyBlendedPose(rig, poseA, poseB, blend);
  } else {
    applySinglePose(rig, t, state);
  }

  // 7. Expression-preserving lip-sync (keeps angry/sad/happy/smug eyes & brows while moving mouth!)
  let expr = face || rig.defaultFace || 'neutral';
  const activelySpeaking = Boolean(talking && isSpeakingNow);
  if (activelySpeaking && !NO_LIPSYNC_FACES.has(expr)) {
    const mouth = pickMouthForWord(activeWord, t);
    rig.setFace(expr, mouth);
  } else {
    if (expr === 'neutral' || expr === 'smile' || expr === 'bored' || expr === 'happy' || expr === 'smug') {
      const blinkCycle = (t + phase * 1.7) % 3.4;
      if (blinkCycle > 3.28) expr = 'blink';
    }
    rig.setFace(expr, null);
  }
}
