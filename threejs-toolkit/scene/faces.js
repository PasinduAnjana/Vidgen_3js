import * as THREE from 'three';

const FACE_NAMES = [
  'neutral', 'talk_a', 'talk_b', 'talk_c', 'blink', 'smile', 'grin', 'laugh',
  'happy', 'smug', 'side_eye', 'bored', 'worried', 'sad', 'cry', 'angry',
  'furious', 'shocked', 'scared', 'surprised', 'suspicious', 'determined',
  'nervous', 'sleepy', 'evil', 'confused', 'embarrassed', 'love', 'dead',
];

function drawFaceCanvas(expr, female = false, mouthOverride = null) {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 1024, 1024);
  ctx.scale(2, 2);

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const ink = '#141418';
  const white = '#ffffff';

  // Feature bounds: inside middle ~70%, eyes at ~42%, mouth at ~65%
  const lx = size * 0.35;
  const rx = size * 0.65;
  const ey = size * 0.42;
  const my = size * 0.65;
  const browW = female ? 11 : 16;

  // Cheek blush for happy / embarrassed / love
  if (expr === 'embarrassed' || expr === 'love' || expr === 'happy') {
    ctx.fillStyle = 'rgba(255, 110, 125, 0.42)';
    ctx.beginPath();
    ctx.ellipse(lx - 26, ey + 52, 34, 18, 0, 0, Math.PI * 2);
    ctx.ellipse(rx + 26, ey + 52, 34, 18, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tears / sweat
  if (expr === 'cry') {
    ctx.fillStyle = '#5bc8ff';
    ctx.beginPath();
    ctx.roundRect(lx - 14, ey + 28, 26, 85, 12);
    ctx.roundRect(rx - 12, ey + 28, 26, 85, 12);
    ctx.fill();
  }
  if (expr === 'nervous' || expr === 'embarrassed') {
    ctx.fillStyle = '#5bc8ff';
    ctx.beginPath();
    ctx.moveTo(size * 0.80, size * 0.25);
    ctx.quadraticCurveTo(size * 0.86, size * 0.34, size * 0.80, size * 0.38);
    ctx.quadraticCurveTo(size * 0.74, size * 0.34, size * 0.80, size * 0.25);
    ctx.fill();
  }

  // --- EYES ---
  const drawDotEye = (x, y, rxR = 22, ryR = 30, pupilOffsetX = 0, tinyPupil = false) => {
    if (tinyPupil) {
      ctx.fillStyle = white;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.ellipse(x, y, rxR * 1.45, ryR * 1.35, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.arc(x + pupilOffsetX, y, 9, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.ellipse(x + pupilOffsetX, y, rxR, ryR, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = white;
    ctx.beginPath();
    ctx.arc(x + pupilOffsetX - rxR * 0.28, y - ryR * 0.30, Math.max(6, rxR * 0.30), 0, Math.PI * 2);
    ctx.fill();
    if (female) {
      ctx.strokeStyle = ink;
      ctx.lineWidth = 8;
      const side = x < size / 2 ? -1 : 1;
      ctx.beginPath();
      ctx.moveTo(x + side * rxR * 0.85, y - ryR * 0.55);
      ctx.lineTo(x + side * (rxR + 18), y - ryR * 0.95);
      ctx.stroke();
    }
  };

  if (expr === 'blink' || expr === 'sleepy') {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 14;
    for (const x of [lx, rx]) {
      ctx.beginPath();
      ctx.moveTo(x - 28, ey);
      ctx.quadraticCurveTo(x, ey + (expr === 'sleepy' ? 14 : 6), x + 28, ey);
      ctx.stroke();
    }
  } else if (expr === 'happy' || expr === 'laugh') {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 15;
    for (const x of [lx, rx]) {
      ctx.beginPath();
      ctx.arc(x, ey + 14, 28, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    }
  } else if (expr === 'dead') {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 15;
    for (const x of [lx, rx]) {
      ctx.beginPath();
      ctx.moveTo(x - 24, ey - 24); ctx.lineTo(x + 24, ey + 24);
      ctx.moveTo(x + 24, ey - 24); ctx.lineTo(x - 24, ey + 24);
      ctx.stroke();
    }
  } else if (expr === 'love') {
    ctx.fillStyle = '#ff2d55';
    for (const x of [lx, rx]) {
      ctx.beginPath();
      ctx.moveTo(x, ey + 26);
      ctx.bezierCurveTo(x - 42, ey - 4, x - 34, ey - 40, x, ey - 14);
      ctx.bezierCurveTo(x + 34, ey - 40, x + 42, ey - 4, x, ey + 26);
      ctx.fill();
    }
  } else if (expr === 'shocked' || expr === 'scared') {
    drawDotEye(lx, ey, 24, 30, 0, true);
    drawDotEye(rx, ey, 24, 30, 0, true);
  } else if (expr === 'side_eye' || expr === 'suspicious') {
    drawDotEye(lx, ey, 20, 26, 14, false);
    drawDotEye(rx, ey, 20, 26, 14, false);
  } else if (expr === 'bored') {
    drawDotEye(lx, ey + 4, 21, 20, 0, false);
    drawDotEye(rx, ey + 4, 21, 20, 0, false);
  } else if (expr === 'surprised') {
    drawDotEye(lx, ey, 27, 36, 0, false);
    drawDotEye(rx, ey, 27, 36, 0, false);
  } else {
    drawDotEye(lx, ey, 22, 30, 0, false);
    drawDotEye(rx, ey, 22, 30, 0, false);
  }

  // --- BROWS ---
  ctx.strokeStyle = ink;
  ctx.lineWidth = browW;
  const by = ey - 52;
  const drawBrow = (x1, y1, x2, y2) => {
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  };
  if (expr === 'angry' || expr === 'furious' || expr === 'evil' || expr === 'determined') {
    const dip = expr === 'furious' ? 24 : 18;
    drawBrow(lx - 32, by - 8, lx + 30, by + dip);
    drawBrow(rx + 32, by - 8, rx - 30, by + dip);
  } else if (expr === 'worried' || expr === 'sad' || expr === 'cry' || expr === 'scared' || expr === 'nervous') {
    drawBrow(lx - 32, by + 16, lx + 28, by - 12);
    drawBrow(rx + 32, by + 16, rx - 28, by - 12);
  } else if (expr === 'shocked' || expr === 'surprised') {
    drawBrow(lx - 30, by - 26, lx + 28, by - 32);
    drawBrow(rx - 28, by - 32, rx + 30, by - 26);
  } else if (expr === 'smug' || expr === 'suspicious' || expr === 'confused') {
    drawBrow(lx - 30, by + 4, lx + 28, by + 4);
    drawBrow(rx - 28, by - 18, rx + 30, by - 6);
  } else if (expr === 'bored' || expr === 'sleepy') {
    drawBrow(lx - 34, by + 16, lx + 34, by + 16);
    drawBrow(rx - 34, by + 16, rx + 34, by + 16);
  } else {
    drawBrow(lx - 26, by, lx + 26, by - 4);
    drawBrow(rx - 26, by - 4, rx + 26, by);
  }

  // --- MOUTH ---
  const mouthExpr = mouthOverride || expr;
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineWidth = 14;
  if (mouthExpr === 'neutral' || mouthExpr === 'blink' || mouthExpr === 'side_eye' || mouthExpr === 'suspicious' || mouthExpr === 'bored') {
    ctx.beginPath();
    ctx.moveTo(size * 0.41, my);
    ctx.quadraticCurveTo(size * 0.50, my + (mouthExpr === 'bored' ? -2 : 8), size * 0.59, my);
    ctx.stroke();
  } else if (mouthExpr === 'smile' || mouthExpr === 'happy' || mouthExpr === 'love') {
    ctx.beginPath();
    ctx.moveTo(size * 0.38, my - 4);
    ctx.quadraticCurveTo(size * 0.50, my + 44, size * 0.62, my - 4);
    ctx.stroke();
  } else if (mouthExpr === 'grin' || mouthExpr === 'laugh' || mouthExpr === 'evil') {
    ctx.fillStyle = white;
    ctx.beginPath();
    ctx.moveTo(size * 0.36, my - 8);
    ctx.quadraticCurveTo(size * 0.50, my + 58, size * 0.64, my - 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (mouthExpr === 'smug') {
    ctx.beginPath();
    ctx.moveTo(size * 0.40, my + 6);
    ctx.quadraticCurveTo(size * 0.54, my + 12, size * 0.64, my - 16);
    ctx.stroke();
  } else if (mouthExpr === 'talk_a') {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(size * 0.50, my + 10, 32, 24, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#3a141c';
    ctx.fill();
    ctx.clip();
    ctx.fillStyle = '#e06c75';
    ctx.beginPath();
    ctx.ellipse(size * 0.50, my + 26, 24, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = white;
    ctx.fillRect(size * 0.42, my - 14, size * 0.16, 11);
    ctx.restore();
    ctx.beginPath();
    ctx.ellipse(size * 0.50, my + 10, 32, 24, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (mouthExpr === 'talk_b') {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(size * 0.50, my + 8, 40, 14, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#3a141c';
    ctx.fill();
    ctx.clip();
    ctx.fillStyle = white;
    ctx.fillRect(size * 0.40, my - 8, size * 0.20, 9);
    ctx.restore();
    ctx.beginPath();
    ctx.ellipse(size * 0.50, my + 8, 40, 14, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (mouthExpr === 'talk_c') {
    ctx.fillStyle = '#3a141c';
    ctx.beginPath();
    ctx.arc(size * 0.50, my + 10, 19, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  } else if (mouthExpr === 'shocked' || mouthExpr === 'scared' || mouthExpr === 'surprised') {
    ctx.fillStyle = '#2d1118';
    ctx.beginPath();
    ctx.ellipse(size * 0.50, my + 18, 34, 48, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  } else if (mouthExpr === 'angry' || mouthExpr === 'furious') {
    ctx.fillStyle = white;
    ctx.beginPath();
    ctx.roundRect(size * 0.38, my - 6, size * 0.24, mouthExpr === 'furious' ? 38 : 26, 10);
    ctx.fill(); ctx.stroke();
  } else if (mouthExpr === 'sad' || mouthExpr === 'cry' || mouthExpr === 'worried' || mouthExpr === 'nervous') {
    ctx.beginPath();
    ctx.moveTo(size * 0.39, my + 20);
    ctx.quadraticCurveTo(size * 0.50, my - 18, size * 0.61, my + 20);
    ctx.stroke();
  } else if (mouthExpr === 'confused' || mouthExpr === 'embarrassed' || mouthExpr === 'determined') {
    ctx.beginPath();
    ctx.moveTo(size * 0.40, my + 6);
    ctx.quadraticCurveTo(size * 0.45, my - 8, size * 0.50, my + 4);
    ctx.quadraticCurveTo(size * 0.55, my + 16, size * 0.60, my);
    ctx.stroke();
  } else {
    // sleepy / dead
    ctx.beginPath();
    ctx.ellipse(size * 0.50, my + 8, 18, 12, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  return c;
}

export function buildFaceBank(renderer) {
  const bank = { male: new Map(), female: new Map() };
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  function makeTex(expr, female, mouthOverride = null) {
    const canvas = drawFaceCanvas(expr, female, mouthOverride);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    tex.needsUpdate = true;
    return tex;
  }

  for (const name of FACE_NAMES) {
    for (const gender of ['male', 'female']) {
      bank[gender].set(name, makeTex(name, gender === 'female', null));
    }
  }

  // Expression-preserving lip-sync lookup: keeps eyes & brows from `expr`, overrides only mouth when talking
  bank.get = (gender, expr, mouthOverride = null) => {
    const g = gender === 'female' ? 'female' : 'male';
    const map = bank[g];
    const baseExpr = map.has(expr) ? expr : 'neutral';
    if (!mouthOverride || mouthOverride === baseExpr) {
      return map.get(baseExpr);
    }
    const key = `${baseExpr}__${mouthOverride}`;
    if (!map.has(key)) {
      map.set(key, makeTex(baseExpr, g === 'female', mouthOverride));
    }
    return map.get(key);
  };

  return bank;
}
