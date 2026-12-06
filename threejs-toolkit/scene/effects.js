import * as THREE from 'three';

export function createVanishBurst(scene) {
  const group = new THREE.Group();
  const cubes = [];
  const geo = new THREE.BoxGeometry(0.45, 0.45, 0.45);
  for (let i = 0; i < 30; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? '#ffffff' : '#7ae7ff' });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.visible = false;
    const angle = (i / 30) * Math.PI * 2 + (i % 3) * 0.4;
    const elev = ((i * 7) % 10) / 10 * 2.2 - 0.5;
    const speed = 3.0 + ((i * 13) % 7) * 0.65;
    cubes.push({ mesh, dir: new THREE.Vector3(Math.cos(angle), elev, Math.sin(angle)).normalize(), speed });
    group.add(mesh);
  }
  scene.add(group);

  return {
    update(t, vanishEvents, cast) {
      for (const c of cubes) c.mesh.visible = false;
      for (const ev of vanishEvents || []) {
        const rig = cast.get(ev.id);
        if (!rig) continue;
        const dt = t - ev.at;
        if (dt >= -0.8 && dt < -0.2) {
          // 3-4 single-frame white blinks before vanish
          const blink = Math.floor((dt + 0.8) * 15) % 3 === 0;
          rig.setWhiteFlash(blink ? 1.8 : 0);
        } else if (dt >= -0.2 && dt < 0) {
          rig.setWhiteFlash(2.5);
        } else if (dt >= 0) {
          rig.setWhiteFlash(0);
          rig.root.visible = false;
          if (dt < 0.65) {
            const origin = rig.root.position.clone().add(new THREE.Vector3(0, 2.8, 0));
            const s = Math.max(0.001, 1 - dt / 0.65);
            for (const c of cubes) {
              c.mesh.visible = true;
              c.mesh.position.copy(origin).addScaledVector(c.dir, c.speed * dt);
              c.mesh.scale.setScalar(s);
              c.mesh.rotation.set(dt * 6, dt * 4, 0);
            }
          }
        }
      }
    },
  };
}

export function drawOverlay(overlayCanvas, t, plan, camera, cast) {
  const ctx = overlayCanvas.getContext('2d');
  const W = overlayCanvas.width;
  const H = overlayCanvas.height;
  ctx.clearRect(0, 0, W, H);

  // 1. Comic stickers anchored to characters
  for (const st of plan.stickers || []) {
    if (t < st.from || t > st.to) continue;
    let sx = W * 0.5, sy = H * 0.35;
    if (st.subject && cast.has(st.subject)) {
      const rig = cast.get(st.subject);
      const head = rig.getHeadWorldPos(new THREE.Vector3());
      head.y += st.offsetY ?? 1.4;
      head.project(camera);
      sx = (head.x * 0.5 + 0.5) * W + (st.offsetPxX ?? 0);
      sy = (-head.y * 0.5 + 0.5) * H + (st.offsetPxY ?? -60);
    }

    if (st.type === 'speed_lines') {
      const seed = Math.floor(t * 15);
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.88)';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2 + ((seed * 19 + i * 7) % 10) * 0.02;
        const r1 = 220 + ((seed + i * 11) % 5) * 18;
        const r2 = r1 + 110 + ((seed * 3 + i * 5) % 6) * 20;
        ctx.beginPath();
        ctx.moveTo(sx + Math.cos(a) * r1, sy + Math.sin(a) * r1);
        ctx.lineTo(sx + Math.cos(a) * r2, sy + Math.sin(a) * r2);
        ctx.stroke();
      }
      ctx.restore();
    } else {
      const dt = t - st.from;
      const pop = dt < 0.12 ? 0.6 + (dt / 0.12) * 0.55 : 1.0;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.scale(pop, pop);
      ctx.font = '900 110px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 18;
      ctx.strokeStyle = '#141418';
      ctx.strokeText(st.text || '!', 0, 0);
      ctx.fillStyle = st.color || '#ffd166';
      ctx.fillText(st.text || '!', 0, 0);
      ctx.restore();
    }
  }

  // 2. Full-frame post effects (flash / red tint / black)
  for (const fx of plan.post || []) {
    if (t < fx.from || t > fx.to) continue;
    const k = 1 - (t - fx.from) / Math.max(0.01, fx.to - fx.from);
    if (fx.type === 'white_flash') {
      ctx.fillStyle = `rgba(255,255,255,${(fx.alpha ?? 0.85) * k})`;
      ctx.fillRect(0, 0, W, H);
    } else if (fx.type === 'red_tint') {
      ctx.fillStyle = `rgba(220,30,30,${fx.alpha ?? 0.25})`;
      ctx.fillRect(0, 0, W, H);
    } else if (fx.type === 'black') {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, W, H);
    }
  }

  // 3. Lower-third captions (TikTok/Shorts safe box, 1-3 words, stressed word highlighted)
  const cap = (plan.captions || []).find((c) => t >= c.from && t < c.to);
  if (cap) {
    const words = cap.text.split(' ');
    const y = H * 0.72;
    ctx.save();
    ctx.font = '900 74px "Segoe UI", Arial, sans-serif';
    ctx.textBaseline = 'middle';
    const gap = 22;
    const widths = words.map((w) => ctx.measureText(w).width);
    const totalW = widths.reduce((a, b) => a + b, 0) + gap * (words.length - 1);
    let x = (W - totalW) / 2;

    for (let i = 0; i < words.length; i++) {
      const isStress = cap.stress && words[i].toLowerCase().replace(/[^a-z0-9]/g, '') === cap.stress.toLowerCase();
      ctx.textAlign = 'left';
      ctx.lineWidth = 16;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#111218';
      ctx.strokeText(words[i], x, y);
      ctx.fillStyle = isStress ? '#ffd43b' : '#ffffff';
      ctx.fillText(words[i], x, y);
      x += widths[i] + gap;
    }
    ctx.restore();
  }
}
