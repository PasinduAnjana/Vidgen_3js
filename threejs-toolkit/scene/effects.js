import * as THREE from 'three';

export function createVanishBurst(scene) {
  const group = new THREE.Group();
  const geo = new THREE.BoxGeometry(0.45, 0.45, 0.45);
  const pools = new Map();
  scene.add(group);

  function getPool(key) {
    if (pools.has(key)) return pools.get(key);
    const cubes = [];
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
    pools.set(key, cubes);
    return cubes;
  }

  return {
    update(t, vanishEvents, cast) {
      for (const cubes of pools.values()) {
        for (const c of cubes) c.mesh.visible = false;
      }
      for (const ev of vanishEvents || []) {
        const rig = cast.get(ev.id);
        if (!rig) continue;
        const dt = t - ev.at;
        if (dt >= -0.8 && dt < -0.2) {
          const blink = Math.floor((dt + 0.8) * 15) % 3 === 0;
          rig.setWhiteFlash(blink ? 1.8 : 0);
        } else if (dt >= -0.2 && dt < 0) {
          rig.setWhiteFlash(2.5);
        } else if (dt >= 0) {
          rig.setWhiteFlash(0);
          rig.root.visible = false;
          if (dt < 0.65) {
            const cubes = getPool(`${ev.id}@${ev.at}`);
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
      const seed = Math.floor(t * 18);
      const count = st.count ?? 28;
      const cx = st.subject ? sx : W * 0.5;
      const cy = st.subject ? sy : H * 0.42;
      ctx.save();
      ctx.strokeStyle = st.color || 'rgba(255,255,255,0.82)';
      ctx.lineCap = 'round';
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + ((seed * 19 + i * 7) % 10) * 0.018;
        const r1 = (st.innerRadius ?? 300) + ((seed + i * 11) % 6) * 28;
        const r2 = Math.max(W, H) * 0.85;
        ctx.lineWidth = 4 + ((i + seed) % 4) * 2.5;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
        ctx.stroke();
      }
      ctx.restore();
    } else {
      const dt = t - st.from;
      const pop = dt < 0.12 ? 0.6 + (dt / 0.12) * 0.55 : 1.0;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.scale(pop, pop);
      ctx.font = '900 112px "CaptionDisplay", "Segoe UI", Arial, sans-serif';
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

  // 3. Captions: optional punchy 1-word centered TikTok style (plan.captionStyle === 'single') OR lower-third multi-word chunks
  if (plan.captionStyle === 'single' && Array.isArray(plan.words) && plan.words.length > 0) {
    const wObj = plan.words.find((w) => t >= w.s - 0.02 && t <= w.e + 0.08);
    if (wObj && wObj.w) {
      const cleanText = wObj.w.replace(/^["'“”]+|["'“”.,;:]+$/g, '');
      if (cleanText) {
        const dt = Math.max(0, t - wObj.s);
        const pop = dt < 0.05 ? 0.80 + (dt / 0.05) * 0.28 : (dt < 0.10 ? 1.08 - ((dt - 0.05) / 0.05) * 0.08 : 1.0);
        const isShout = cleanText.length >= 2 && (cleanText === cleanText.toUpperCase() || cleanText.endsWith('!'));
        ctx.save();
        ctx.translate(W * 0.5, H * 0.65);
        ctx.scale(pop, pop);
        let fontSize = isShout ? 104 : 92;
        ctx.font = `900 ${fontSize}px "CaptionDisplay", "Segoe UI", Arial, sans-serif`;
        const measured = ctx.measureText(cleanText).width;
        if (measured > W * 0.80) {
          fontSize = Math.max(54, Math.floor(fontSize * ((W * 0.80) / measured)));
          ctx.font = `900 ${fontSize}px "CaptionDisplay", "Segoe UI", Arial, sans-serif`;
        }
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        ctx.shadowColor = 'rgba(0,0,0,0.65)';
        ctx.shadowBlur = 18;
        ctx.shadowOffsetY = 8;
        ctx.lineWidth = Math.max(14, Math.round(fontSize * 0.22));
        ctx.strokeStyle = '#0d0e14';
        ctx.strokeText(cleanText, 0, 0);
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;
        ctx.fillStyle = isShout ? '#ffd43b' : '#ffffff';
        ctx.fillText(cleanText, 0, 0);
        ctx.restore();
      }
    }
    return;
  }

  const cap = (plan.captions || []).find((c) => t >= c.from && t < c.to);
  if (cap) {
    const words = cap.text.split(/\s+/).filter(Boolean);
    const y = H * 0.72;
    const maxW = W * 0.78;
    const dt = Math.max(0, t - cap.from);
    // Snappy elastic pop-in over first 0.11s
    const chunkPop = dt < 0.06
      ? 0.84 + (dt / 0.06) * 0.23
      : (dt < 0.11 ? 1.07 - ((dt - 0.06) / 0.05) * 0.07 : 1.0);

    // Determine active spoken word index (if per-word timings exist)
    let activeWordIdx = -1;
    if (Array.isArray(cap.words) && cap.words.length === words.length) {
      activeWordIdx = cap.words.findIndex((w) => t >= w.s - 0.02 && t <= w.e + 0.04);
      if (activeWordIdx === -1) {
        // Hold last spoken word until next starts
        for (let i = cap.words.length - 1; i >= 0; i--) {
          if (t >= cap.words[i].s) { activeWordIdx = i; break; }
        }
      }
    }

    ctx.save();
    let fontSize = 76;
    const gapBase = 24;
    ctx.font = `900 ${fontSize}px "CaptionDisplay", "Segoe UI", Arial, sans-serif`;
    let widths = words.map((w) => ctx.measureText(w).width);
    let totalW = widths.reduce((a, b) => a + b, 0) + gapBase * Math.max(0, words.length - 1);
    if (totalW > maxW) {
      const shrink = maxW / totalW;
      fontSize = Math.max(46, Math.floor(fontSize * shrink));
      ctx.font = `900 ${fontSize}px "CaptionDisplay", "Segoe UI", Arial, sans-serif`;
      widths = words.map((w) => ctx.measureText(w).width);
      totalW = widths.reduce((a, b) => a + b, 0) + gapBase * shrink * Math.max(0, words.length - 1);
    }
    const gap = words.length > 1 ? (totalW - widths.reduce((a, b) => a + b, 0)) / (words.length - 1) : 0;

    ctx.translate(W / 2, y);
    ctx.scale(chunkPop, chunkPop);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;

    let cursorX = -totalW / 2;
    for (let i = 0; i < words.length; i++) {
      const wCenter = cursorX + widths[i] / 2;
      const isHighlight = activeWordIdx !== -1
        ? i === activeWordIdx
        : Boolean(cap.stress && words[i].toLowerCase().replace(/[^a-z0-9]/g, '') === cap.stress.toLowerCase());

      ctx.save();
      ctx.translate(wCenter, 0);
      if (isHighlight) ctx.scale(1.09, 1.09);

      // Soft drop shadow for readability over bright skies/highlights
      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 6;
      ctx.lineWidth = Math.max(12, Math.round(fontSize * 0.22));
      ctx.strokeStyle = '#101116';
      ctx.strokeText(words[i], 0, 0);

      ctx.shadowColor = 'transparent';
      ctx.fillStyle = isHighlight ? '#ffd43b' : '#ffffff';
      ctx.fillText(words[i], 0, 0);
      ctx.restore();

      cursorX += widths[i] + gap;
    }
    ctx.restore();
  }
}
