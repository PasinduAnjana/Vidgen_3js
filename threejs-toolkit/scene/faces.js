import * as THREE from 'three';

const FACE_NAMES = [
  'neutral', 'talk_a', 'talk_b', 'talk_c', 'blink', 'smile', 'grin', 'laugh',
  'happy', 'wink', 'smug', 'side_eye', 'bored', 'worried', 'sad', 'cry', 'angry',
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

  // Bold TikTok/Roblox proportions: bigger eyes & mouth that read instantly on phones
  const lx = size * 0.34;
  const rx = size * 0.66;
  const ey = size * 0.41;
  const my = size * 0.66;
  const browW = female ? 13 : 18;

  // Cheek blush for happy / embarrassed / love / wink
  if (expr === 'embarrassed' || expr === 'love' || expr === 'happy' || expr === 'wink') {
    ctx.fillStyle = 'rgba(255, 110, 125, 0.42)';
    ctx.beginPath();
    ctx.ellipse(lx - 30, ey + 56, 36, 18, 0, 0, Math.PI * 2);
    ctx.ellipse(rx + 30, ey + 56, 36, 18, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tears / sweat
  if (expr === 'cry') {
    ctx.fillStyle = '#5bc8ff';
    ctx.beginPath();
    ctx.roundRect(lx - 15, ey + 30, 28, 90, 12);
    ctx.roundRect(rx - 13, ey + 30, 28, 90, 12);
    ctx.fill();
  }
  if (expr === 'nervous' || expr === 'embarrassed') {
    ctx.fillStyle = '#5bc8ff';
    ctx.beginPath();
    ctx.moveTo(size * 0.82, size * 0.24);
    ctx.quadraticCurveTo(size * 0.88, size * 0.34, size * 0.82, size * 0.39);
    ctx.quadraticCurveTo(size * 0.76, size * 0.34, size * 0.82, size * 0.24);
    ctx.fill();
  }

  // --- EYES (larger, bolder cartoon readability) ---
  const drawDotEye = (x, y, rxR = 26, ryR = 36, pupilOffsetX = 0, tinyPupil = false) => {
    if (tinyPupil) {
      ctx.fillStyle = white;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 13;
      ctx.beginPath();
      ctx.ellipse(x, y, rxR * 1.48, ryR * 1.38, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.arc(x + pupilOffsetX, y, 11, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.ellipse(x + pupilOffsetX, y, rxR, ryR, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = white;
    ctx.beginPath();
    ctx.arc(x + pupilOffsetX - rxR * 0.28, y - ryR * 0.28, Math.max(8, rxR * 0.34), 0, Math.PI * 2);
    ctx.fill();
    if (female) {
      ctx.strokeStyle = ink;
      ctx.lineWidth = 9;
      const side = x < size / 2 ? -1 : 1;
      ctx.beginPath();
      ctx.moveTo(x + side * rxR * 0.85, y - ryR * 0.55);
      ctx.lineTo(x + side * (rxR + 20), y - ryR * 0.95);
      ctx.stroke();
    }
  };

  const drawHappyArcEye = (x, y) => {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(x - 32, y + 10);
    ctx.quadraticCurveTo(x, y - 34, x + 32, y + 10);
    ctx.stroke();
  };

  if (expr === 'blink' || expr === 'sleepy') {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 16;
    for (const x of [lx, rx]) {
      ctx.beginPath();
      ctx.moveTo(x - 32, ey);
      ctx.quadraticCurveTo(x, ey + (expr === 'sleepy' ? 16 : 6), x + 32, ey);
      ctx.stroke();
    }
  } else if (expr === 'happy' || expr === 'laugh') {
    drawHappyArcEye(lx, ey);
    drawHappyArcEye(rx, ey);
  } else if (expr === 'wink') {
    drawDotEye(lx, ey, 26, 36, 0, false);
    drawHappyArcEye(rx, ey + 2);
  } else if (expr === 'dead') {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 17;
    for (const x of [lx, rx]) {
      ctx.beginPath();
      ctx.moveTo(x - 28, ey - 28); ctx.lineTo(x + 28, ey + 28);
      ctx.moveTo(x + 28, ey - 28); ctx.lineTo(x - 28, ey + 28);
      ctx.stroke();
    }
  } else if (expr === 'love') {
    ctx.fillStyle = '#ff2d55';
    for (const x of [lx, rx]) {
      ctx.beginPath();
      ctx.moveTo(x, ey + 30);
      ctx.bezierCurveTo(x - 46, ey - 4, x - 38, ey - 44, x, ey - 16);
      ctx.bezierCurveTo(x + 38, ey - 44, x + 46, ey - 4, x, ey + 30);
      ctx.fill();
    }
  } else if (expr === 'shocked' || expr === 'scared') {
    drawDotEye(lx, ey, 27, 34, 0, true);
    drawDotEye(rx, ey, 27, 34, 0, true);
  } else if (expr === 'side_eye' || expr === 'suspicious') {
    drawDotEye(lx, ey, 24, 32, 16, false);
    drawDotEye(rx, ey, 24, 32, 16, false);
  } else if (expr === 'bored') {
    drawDotEye(lx, ey + 4, 24, 24, 0, false);
    drawDotEye(rx, ey + 4, 24, 24, 0, false);
  } else if (expr === 'surprised') {
    drawDotEye(lx, ey, 30, 42, 0, false);
    drawDotEye(rx, ey, 30, 42, 0, false);
  } else {
    drawDotEye(lx, ey, 26, 36, 0, false);
    drawDotEye(rx, ey, 26, 36, 0, false);
  }

  // --- BROWS ---
  ctx.strokeStyle = ink;
  ctx.lineWidth = browW;
  const by = ey - 58;
  const drawBrow = (x1, y1, x2, y2) => {
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  };
  if (expr === 'angry' || expr === 'furious' || expr === 'evil' || expr === 'determined') {
    const dip = expr === 'furious' ? 28 : 20;
    drawBrow(lx - 36, by - 8, lx + 34, by + dip);
    drawBrow(rx + 36, by - 8, rx - 34, by + dip);
  } else if (expr === 'worried' || expr === 'sad' || expr === 'cry' || expr === 'scared' || expr === 'nervous') {
    drawBrow(lx - 34, by + 18, lx + 30, by - 12);
    drawBrow(rx + 34, by + 18, rx - 30, by - 12);
  } else if (expr === 'shocked' || expr === 'surprised') {
    drawBrow(lx - 32, by - 26, lx + 30, by - 32);
    drawBrow(rx - 30, by - 32, rx + 32, by - 26);
  } else if (expr === 'smug' || expr === 'suspicious' || expr === 'confused') {
    drawBrow(lx - 32, by + 4, lx + 30, by + 4);
    drawBrow(rx - 30, by - 20, rx + 32, by - 6);
  } else if (expr === 'bored' || expr === 'sleepy') {
    drawBrow(lx - 36, by + 18, lx + 36, by + 18);
    drawBrow(rx - 36, by + 18, rx + 36, by + 18);
  } else if (expr !== 'happy' && expr !== 'laugh' && expr !== 'wink') {
    drawBrow(lx - 28, by, lx + 28, by - 4);
    drawBrow(rx - 28, by - 4, rx + 28, by);
  }

  // --- MOUTH ---
  const mouthExpr = mouthOverride || expr;
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineWidth = 16;
  const drawBigOpenSmile = (widthScale = 1.0, depth = 76) => {
    const hw = 74 * widthScale;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(size * 0.5 - hw, my - 14);
    ctx.lineTo(size * 0.5 + hw, my - 14);
    ctx.quadraticCurveTo(size * 0.5 + hw * 0.9, my + depth, size * 0.5, my + depth);
    ctx.quadraticCurveTo(size * 0.5 - hw * 0.9, my + depth, size * 0.5 - hw, my - 14);
    ctx.closePath();
    ctx.fillStyle = '#2b1218';
    ctx.fill();
    ctx.clip();
    // Bright cartoon red tongue
    ctx.fillStyle = '#e84855';
    ctx.beginPath();
    ctx.ellipse(size * 0.5, my + depth * 0.85, hw * 0.72, depth * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Crisp outer stroke
    ctx.beginPath();
    ctx.moveTo(size * 0.5 - hw, my - 14);
    ctx.lineTo(size * 0.5 + hw, my - 14);
    ctx.quadraticCurveTo(size * 0.5 + hw * 0.9, my + depth, size * 0.5, my + depth);
    ctx.quadraticCurveTo(size * 0.5 - hw * 0.9, my + depth, size * 0.5 - hw, my - 14);
    ctx.closePath();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 15;
    ctx.stroke();
  };

  if (mouthExpr === 'neutral' || mouthExpr === 'blink' || mouthExpr === 'side_eye' || mouthExpr === 'suspicious' || mouthExpr === 'bored') {
    ctx.beginPath();
    ctx.moveTo(size * 0.40, my);
    ctx.quadraticCurveTo(size * 0.50, my + (mouthExpr === 'bored' ? -2 : 12), size * 0.60, my);
    ctx.stroke();
  } else if (mouthExpr === 'smile' || mouthExpr === 'love') {
    ctx.beginPath();
    ctx.moveTo(size * 0.36, my - 6);
    ctx.quadraticCurveTo(size * 0.50, my + 52, size * 0.64, my - 6);
    ctx.stroke();
  } else if (mouthExpr === 'happy' || mouthExpr === 'wink' || mouthExpr === 'laugh') {
    drawBigOpenSmile(mouthExpr === 'laugh' ? 1.12 : 1.0, mouthExpr === 'laugh' ? 84 : 74);
  } else if (mouthExpr === 'grin' || mouthExpr === 'evil') {
    ctx.fillStyle = white;
    ctx.beginPath();
    ctx.moveTo(size * 0.34, my - 10);
    ctx.quadraticCurveTo(size * 0.50, my + 68, size * 0.66, my - 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (mouthExpr === 'smug') {
    ctx.beginPath();
    ctx.moveTo(size * 0.38, my + 8);
    ctx.quadraticCurveTo(size * 0.54, my + 14, size * 0.66, my - 18);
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
