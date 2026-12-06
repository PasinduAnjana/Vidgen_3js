import * as THREE from 'three';

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function smoothstep(x) { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); }

export function poseCharacter(rig, t, state = {}) {
  const {
    anim = 'idle',
    pose = 'none',
    speed = 8.0,
    phase = 0,
    face = null,
    talking = false,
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

  // 2. Base animation curve
  if (anim === 'walk') {
    const omega = (speed / 14.5) * Math.PI * 2 * 2.2;
    const p = t * omega + phase;
    const s = Math.sin(p);
    rig.leftHip.rotation.x = s * 0.65;
    rig.rightHip.rotation.x = -s * 0.65;
    rig.leftShoulder.rotation.x = -s * 0.55;
    rig.rightShoulder.rotation.x = s * 0.55;
    rig.hip.position.y = 3.0 + Math.abs(Math.sin(p)) * 0.11;
    rig.hip.rotation.y = s * 0.06;
  } else if (anim === 'wave') {
    rig.rightShoulder.rotation.set(-2.55, 0, -0.35 + Math.sin(t * 10 + phase) * 0.35);
    rig.leftShoulder.rotation.z = 0.08;
    rig.hip.rotation.z = -0.05;
  } else if (anim === 'point') {
    rig.rightShoulder.rotation.set(-1.55, 0, -0.08);
    rig.hip.rotation.y = -0.18;
  } else if (anim === 'laugh') {
    const b = Math.sin(t * 14 + phase);
    rig.hip.rotation.x = -0.16 + b * 0.06;
    rig.leftShoulder.rotation.set(-0.5, 0, 0.25);
    rig.rightShoulder.rotation.set(-0.5, 0, -0.25);
  } else if (anim === 'cheer' || anim === 'dance') {
    const b = Math.sin(t * 8 + phase);
    rig.leftShoulder.rotation.set(-2.6, 0, 0.25 + b * 0.22);
    rig.rightShoulder.rotation.set(-2.6, 0, -0.25 - b * 0.22);
    rig.hip.position.y = 3.0 + Math.abs(b) * 0.16;
    rig.hip.rotation.z = b * 0.08;
  } else if (anim === 'jump') {
    const u = Math.sin((t * 3 + phase) % Math.PI);
    rig.hip.position.y = 3.0 + u * 1.4;
    rig.leftShoulder.rotation.x = -2.4 * u;
    rig.rightShoulder.rotation.x = -2.4 * u;
    rig.leftHip.rotation.x = 0.35 * u;
    rig.rightHip.rotation.x = -0.25 * u;
  } else if (anim === 'sit') {
    rig.hip.position.y = 2.05;
    rig.leftHip.rotation.x = -1.48;
    rig.rightHip.rotation.x = -1.48;
    rig.leftShoulder.rotation.x = -0.35;
    rig.rightShoulder.rotation.x = -0.35;
  } else if (anim === 'eat') {
    const chew = Math.sin(t * 5.2 + phase);
    rig.rightShoulder.rotation.set(-1.35 + chew * 0.42, 0.28, -0.15);
    rig.leftShoulder.rotation.set(-0.25, 0, 0.08);
    rig.neck.rotation.x = 0.08 + Math.max(0, chew) * 0.06;
  } else if (anim === 'phone') {
    rig.rightShoulder.rotation.set(-1.15, 0.32, -0.10);
    rig.leftShoulder.rotation.set(-1.05, -0.25, 0.10);
    rig.neck.rotation.x = 0.32;
  } else if (anim === 'flip_burger') {
    const flip = Math.sin(t * 4.5 + phase);
    rig.rightShoulder.rotation.set(-1.05 - Math.max(0, flip) * 0.65, 0, -0.15);
    rig.leftShoulder.rotation.set(-0.5, 0, 0.12);
    rig.hip.rotation.x = 0.08;
  } else {
    // idle moving hold (never a dead freeze)
    const breathe = Math.sin(t * 2.4 + phase);
    rig.hip.position.y = 3.0 + breathe * 0.03;
    rig.leftShoulder.rotation.z = 0.06 + breathe * 0.03;
    rig.rightShoulder.rotation.z = -0.06 - breathe * 0.03;
    rig.neck.rotation.y = Math.sin(t * 0.9 + phase) * 0.05;
  }

  // 3. Key pose overlay (skip arms during walk so they never fight)
  if (pose && pose !== 'none' && anim !== 'walk') {
    const drift = Math.sin(t * 2.2 + phase) * 0.03;
    if (pose === 'arms_up') {
      rig.leftShoulder.rotation.set(-2.75 + drift, 0, 0.25);
      rig.rightShoulder.rotation.set(-2.75 - drift, 0, -0.25);
    } else if (pose === 'shock') {
      rig.hip.rotation.x = -0.16;
      rig.leftShoulder.rotation.set(-1.45, 0, 0.72 + drift);
      rig.rightShoulder.rotation.set(-1.45, 0, -0.72 - drift);
    } else if (pose === 'shrug') {
      rig.leftShoulder.rotation.set(-0.85, 0, 0.55 + drift);
      rig.rightShoulder.rotation.set(-0.85, 0, -0.55 - drift);
      rig.neck.rotation.z = 0.16;
    } else if (pose === 'facepalm') {
      rig.rightShoulder.rotation.set(-2.35, 0.45, -0.20);
      rig.neck.rotation.x = 0.22;
    } else if (pose === 'head_down') {
      rig.neck.rotation.x = 0.42;
      rig.hip.rotation.x = 0.10;
    } else if (pose === 'point') {
      rig.rightShoulder.rotation.set(-1.58, 0, -0.06);
      rig.hip.rotation.y = -0.22;
    }
  }

  // 4. Optional lookAt (clamped to ±35 deg so face never turns away from body)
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

  // 5. Lying down rotation (e.g. knocked over / asleep)
  if (lying > 0) {
    const k = smoothstep(lying);
    rig.hip.rotation.x += (Math.PI / 2) * k;
    rig.hip.position.y = THREE.MathUtils.lerp(rig.hip.position.y, 0.55, k);
  }

  // 6. Face selection (explicit > talking lip-sync > periodic blink > default)
  let expr = face || rig.defaultFace || 'neutral';
  if (talking && (!face || face === 'neutral' || face === 'smile')) {
    const mouths = ['talk_a', 'talk_b', 'talk_c', 'neutral'];
    expr = mouths[Math.floor(t / 0.12) % mouths.length];
  } else if (expr === 'neutral' || expr === 'smile' || expr === 'bored') {
    const blinkCycle = (t + phase * 1.7) % 3.8;
    if (blinkCycle > 3.68) expr = 'blink';
  }
  rig.setFace(expr);
}
