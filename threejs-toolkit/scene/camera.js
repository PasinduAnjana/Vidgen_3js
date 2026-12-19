import * as THREE from 'three';

const SIZE_SPECS = {
  ecu: { fov: 25, dist: 3.6, height: 4.4 },
  cu: { fov: 30, dist: 5.2, height: 4.2 },
  mcu: { fov: 35, dist: 6.7, height: 3.9 },
  medium: { fov: 40, dist: 8.7, height: 3.6 },
  full: { fov: 45, dist: 12.1, height: 3.2 },
  low_hero: { fov: 50, dist: 9.2, height: 1.55 },
  player: { fov: 62, dist: 12.5, height: 8.5 },
  wide: { fov: 52, dist: 21.0, height: 10.0 },
  aerial: { fov: 58, dist: 34.0, height: 22.0 },
  drone: { fov: 60, dist: 42.0, height: 28.0 },
};

function smoothstep(x) {
  const u = Math.max(0, Math.min(1, x));
  return u * u * (3 - 2 * u);
}

function dirToAngles(d) {
  const len = Math.hypot(d.x, d.y, d.z) || 1;
  return {
    yaw: Math.atan2(-d.x, -d.z),
    pitch: Math.asin(Math.max(-1, Math.min(1, d.y / len))),
  };
}

function blendLookDir(d1, d2, u) {
  const a1 = dirToAngles(d1);
  const a2 = dirToAngles(d2);
  let dy = ((a2.yaw - a1.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (dy < -Math.PI) dy += Math.PI * 2;
  const yaw = a1.yaw + dy * u;
  const pitch = a1.pitch + (a2.pitch - a1.pitch) * u;
  return new THREE.Vector3(
    -Math.sin(yaw) * Math.cos(pitch),
    Math.sin(pitch),
    -Math.cos(yaw) * Math.cos(pitch),
  );
}

function resolveStation(st, ctx) {
  const spec = SIZE_SPECS[st.size || 'player'] || SIZE_SPECS.player;
  const fov = st.fov ?? spec.fov;
  const subjectId = st.subject || st.target;
  let lookTarget;
  if (st.lookAt) {
    lookTarget = new THREE.Vector3(...st.lookAt);
  } else if (subjectId && ctx.cast.has(subjectId)) {
    const rig = ctx.cast.get(subjectId);
    lookTarget = rig.getHeadWorldPos(new THREE.Vector3());
    if (st.size === 'full' || st.size === 'wide' || st.size === 'player') {
      lookTarget.y -= 1.0;
    }
  } else {
    lookTarget = new THREE.Vector3(0, 3.8, -9);
  }

  let camPos;
  if (st.pos) {
    camPos = new THREE.Vector3(...st.pos);
  } else {
    const yawDeg = st.angleDeg ?? st.angle ?? 20;
    const rad = THREE.MathUtils.degToRad(yawDeg);
    const dist = st.dist ?? spec.dist;
    const minH = st.minHeight ?? 0.8;
    const h = Math.max(minH, st.height ?? spec.height);
    camPos = new THREE.Vector3(
      lookTarget.x + Math.sin(rad) * dist,
      h,
      lookTarget.z + Math.cos(rad) * dist,
    );
  }
  return { pos: camPos, lookAt: lookTarget, fov, at: st.at, minHeight: st.minHeight ?? 0.8 };
}

const ray = new THREE.Raycaster();
function avoidObstacles(camPos, lookTarget, place) {
  if (!place) return camPos;
  // Exclude thin/alpha-cutout foliage cards so grass tufts & leaves never snap the camera
  const obstacles = [
    ...(place.buildings?.children || []),
    ...(place.props?.children || []),
  ];
  const dir = new THREE.Vector3().subVectors(camPos, lookTarget);
  const maxDist = dir.length();
  if (maxDist < 0.01) return camPos;
  dir.normalize();
  ray.set(lookTarget, dir);
  ray.far = maxDist;
  const hits = ray.intersectObjects(obstacles, true);
  if (hits.length > 0 && hits[0].distance < maxDist - 0.5) {
    const safeDist = Math.max(2.2, hits[0].distance - 1.1);
    return lookTarget.clone().addScaledVector(dir, safeDist);
  }
  return camPos;
}

export function updateCamera(camera, t, plan, ctx) {
  const shots = plan.shots || [];
  let active = shots.find((s) => t >= s.from && t < s.to) || shots[shots.length - 1];
  if (!active) return;

  const stations = active.stations || [active];
  let pos, lookAt, fov;
  let minHeight = 0.8;

  if (stations.length === 1) {
    const r = resolveStation(stations[0], ctx);
    pos = r.pos; lookAt = r.lookAt; fov = r.fov; minHeight = r.minHeight;
  } else {
    const dur = Math.max(0.001, active.to - active.from);
    const resolved = stations.map((s, idx) => {
      const r = resolveStation(s, ctx);
      if (typeof r.at !== 'number') {
        r.at = active.from + (idx / (stations.length - 1)) * dur;
      }
      return r;
    });
    minHeight = Math.min(...resolved.map((r) => r.minHeight));

    // Find active time segment honoring stations[i].at timestamps
    let seg = 0;
    for (let i = 0; i < resolved.length - 1; i++) {
      if (t >= resolved[i].at) seg = i;
    }
    const segStart = resolved[seg].at;
    const segEnd = resolved[seg + 1].at;
    const localU = smoothstep((t - segStart) / Math.max(0.001, segEnd - segStart));
    const globalU = (seg + localU) / (resolved.length - 1);

    if (resolved.length === 2) {
      pos = new THREE.Vector3().lerpVectors(resolved[0].pos, resolved[1].pos, localU);
      const d1 = new THREE.Vector3().subVectors(resolved[0].lookAt, resolved[0].pos);
      const d2 = new THREE.Vector3().subVectors(resolved[1].lookAt, resolved[1].pos);
      const dir = blendLookDir(d1, d2, localU);
      lookAt = pos.clone().addScaledVector(dir, 10);
      fov = THREE.MathUtils.lerp(resolved[0].fov, resolved[1].fov, localU);
    } else {
      const posCurve = new THREE.CatmullRomCurve3(resolved.map((r) => r.pos));
      const lookCurve = new THREE.CatmullRomCurve3(resolved.map((r) => r.lookAt));
      pos = posCurve.getPoint(Math.max(0, Math.min(1, globalU)));
      lookAt = lookCurve.getPoint(Math.max(0, Math.min(1, globalU)));
      fov = THREE.MathUtils.lerp(resolved[seg].fov, resolved[seg + 1].fov, localU);
    }
  }

  pos = avoidObstacles(pos, lookAt, ctx.place);
  pos.y = Math.max(minHeight, pos.y);

  // Optional impact shake (trauma^2)
  if (active.shake && t >= active.shake.at && t < active.shake.at + (active.shake.dur || 0.45)) {
    const k = 1 - (t - active.shake.at) / (active.shake.dur || 0.45);
    const amp = k * k * (active.shake.amount || 0.18);
    pos.x += Math.sin(t * 71.3) * amp;
    pos.y += Math.cos(t * 59.7) * amp;
  }

  // Optional comic/dramatic crash zoom (snappy 3-5 frame FOV punch-in)
  if (active.crashZoom && t >= active.crashZoom.at) {
    const dur = active.crashZoom.dur || 0.16;
    const u = Math.min(1, (t - active.crashZoom.at) / Math.max(0.01, dur));
    const ease = u * u * (3 - 2 * u);
    const hold = active.crashZoom.hold ?? 0.6;
    let factor = ease;
    if (t > active.crashZoom.at + dur + hold) {
      const backU = Math.min(1, (t - (active.crashZoom.at + dur + hold)) / Math.max(0.01, dur * 1.5));
      factor = 1 - backU * backU * (3 - 2 * backU);
    }
    fov = Math.max(18, fov + (active.crashZoom.fovDelta ?? -12) * factor);
  }

  camera.fov = fov;
  camera.updateProjectionMatrix();
  camera.position.copy(pos);
  camera.lookAt(lookAt);
}
