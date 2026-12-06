import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import { findChromeExecutable, ROOT_DIR } from './browser.mjs';

const OUT_ROOT = path.join(ROOT_DIR, 'assets', 'materials');
fs.mkdirSync(OUT_ROOT, { recursive: true });

// Runs inside Chromium for fast Canvas2D + heightfield -> Sobel Normal Map generation
const GENERATOR_HTML = `<!DOCTYPE html><html><body><script>
const S = 512;

// Periodic hash & 2D seamless fBm noise (exact toroidal tiling over period P)
function hash2(ix, iy, seed) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}
function periodicNoise(u, v, period, seed) {
  const x = u * period, y = v * period;
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const fx = x - x0, fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const ix0 = ((x0 % period) + period) % period;
  const iy0 = ((y0 % period) + period) % period;
  const ix1 = (ix0 + 1) % period;
  const iy1 = (iy0 + 1) % period;
  const a = hash2(ix0, iy0, seed);
  const b = hash2(ix1, iy0, seed);
  const c = hash2(ix0, iy1, seed);
  const d = hash2(ix1, iy1, seed);
  return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
}
function fbm(u, v, basePeriod, octaves, seed) {
  let sum = 0, amp = 0.5, norm = 0, p = basePeriod;
  for (let o = 0; o < octaves; o++) {
    sum += periodicNoise(u, v, p, seed + o * 31) * amp;
    norm += amp;
    amp *= 0.5;
    p *= 2;
  }
  return sum / norm;
}
function clamp(v, lo = 0, hi = 1) { return Math.max(lo, Math.min(hi, v)); }
function lerp(a, b, t) { return a + (b - a) * t; }
function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

// Convert height Float32Array [0..1] to seamless tangent-space Normal Map RGBA
function heightToNormal(height, strength = 4.0) {
  const out = new Uint8ClampedArray(S * S * 4);
  const at = (x, y) => height[((y + S) % S) * S + ((x + S) % S)];
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      // Sobel filter (toroidally wrapped -> 100% seamless)
      const tl = at(x - 1, y - 1), t = at(x, y - 1), tr = at(x + 1, y - 1);
      const l  = at(x - 1, y),                        r  = at(x + 1, y);
      const bl = at(x - 1, y + 1), b = at(x, y + 1), br = at(x + 1, y + 1);
      const dx = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const dy = (bl + 2 * b + br) - (tl + 2 * t + tr);
      let nx = -dx * strength;
      let ny =  dy * strength; // OpenGL +Y up for Three.js
      let nz = 1.0;
      const inv = 1 / Math.hypot(nx, ny, nz);
      nx *= inv; ny *= inv; nz *= inv;
      const i = (y * S + x) * 4;
      out[i]     = Math.round((nx * 0.5 + 0.5) * 255);
      out[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      out[i + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      out[i + 3] = 255;
    }
  }
  return out;
}

function rgbaToPngBase64(rgba) {
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  ctx.putImageData(new ImageData(rgba, S, S), 0, 0);
  return c.toDataURL('image/png').split(',')[1];
}

function grayToRgba(arr) {
  const out = new Uint8ClampedArray(S * S * 4);
  for (let i = 0; i < S * S; i++) {
    const v = Math.round(clamp(arr[i]) * 255);
    out[i * 4] = out[i * 4 + 1] = out[i * 4 + 2] = v;
    out[i * 4 + 3] = 255;
  }
  return out;
}

function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// --- MATERIAL RECIPES (all mathematically seamless over [0,1) x [0,1)) ---
function buildBrick({ base, alt, mortar, seed, normalStrength = 4.5 }) {
  const albedo = new Uint8ClampedArray(S * S * 4);
  const height = new Float32Array(S * S);
  const rough = new Float32Array(S * S);
  const metal = new Float32Array(S * S);
  const cBase = hexRgb(base), cAlt = hexRgb(alt), cMort = hexRgb(mortar);
  const rows = 8, cols = 4;

  for (let y = 0; y < S; y++) {
    const v = y / S;
    const row = Math.floor(v * rows);
    const rv = (v * rows) - row;
    const shift = (row % 2) * 0.5;
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const cu = (u * cols + shift) % cols;
      const col = Math.floor(cu);
      const ru = cu - col;

      const n = fbm(u, v, 8, 4, seed);
      const grain = fbm(u, v, 32, 2, seed + 99);
      const warp = (n - 0.5) * 0.035;

      // Stylized beveled mortar groove
      const gx = smoothstep(0.03, 0.09, ru + warp) * smoothstep(0.03, 0.09, 1 - ru - warp);
      const gy = smoothstep(0.06, 0.16, rv + warp) * smoothstep(0.06, 0.16, 1 - rv - warp);
      const mask = gx * gy;

      const brickId = hash2(col, row, seed + 7);
      const h = lerp(0.18 + grain * 0.08, 0.78 + n * 0.16 + grain * 0.06, mask);
      const idx = y * S + x;
      height[idx] = h;
      rough[idx] = lerp(0.94, 0.68 + grain * 0.14, mask);
      metal[idx] = 0.0;

      // Hand-painted colour variation + crevice AO
      const ao = lerp(0.74, 1.04, mask);
      const mix = brickId * 0.65 + (n - 0.5) * 0.25;
      const br = clamp(lerp(cBase[0], cAlt[0], mix) * ao / 255) * 255;
      const bg = clamp(lerp(cBase[1], cAlt[1], mix) * ao / 255) * 255;
      const bb = clamp(lerp(cBase[2], cAlt[2], mix) * ao / 255) * 255;

      const i4 = idx * 4;
      albedo[i4]     = Math.round(lerp(cMort[0], br, mask));
      albedo[i4 + 1] = Math.round(lerp(cMort[1], bg, mask));
      albedo[i4 + 2] = Math.round(lerp(cMort[2], bb, mask));
      albedo[i4 + 3] = 255;
    }
  }
  return { albedo, normal: heightToNormal(height, normalStrength), rough, metal };
}

function buildWood({ base, dark, seed }) {
  const albedo = new Uint8ClampedArray(S * S * 4);
  const height = new Float32Array(S * S);
  const rough = new Float32Array(S * S);
  const metal = new Float32Array(S * S);
  const c1 = hexRgb(base), c2 = hexRgb(dark);
  const planks = 6;

  for (let y = 0; y < S; y++) {
    const v = y / S;
    const row = Math.floor(v * planks);
    const rv = v * planks - row;
    const seamOffset = hash2(row, 1, seed) * 0.7;
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const su = (u + seamOffset) % 1;
      const plankTone = hash2(row, Math.floor((u + seamOffset) * 2) % 2, seed + 13);

      // Elongated stylized wood grain
      const grain = Math.sin((v * 42 + fbm(u, v, 4, 3, seed) * 3.8) * Math.PI * 2) * 0.5 + 0.5;
      const fine = fbm(u, v, 16, 3, seed + 55);
      const gy = smoothstep(0.02, 0.08, rv) * smoothstep(0.02, 0.08, 1 - rv);
      const gx = smoothstep(0.008, 0.025, su) * smoothstep(0.008, 0.025, 1 - su);
      const mask = gx * gy;

      const idx = y * S + x;
      height[idx] = lerp(0.15, 0.72 + grain * 0.14 + fine * 0.08, mask);
      rough[idx] = lerp(0.92, 0.52 + (1 - grain) * 0.18, mask);
      metal[idx] = 0.0;

      const mix = clamp(grain * 0.35 + plankTone * 0.45 + (fine - 0.5) * 0.25);
      const ao = lerp(0.55, 1.05, mask);
      const i4 = idx * 4;
      albedo[i4]     = Math.round(clamp(lerp(c1[0], c2[0], mix) * ao / 255) * 255);
      albedo[i4 + 1] = Math.round(clamp(lerp(c1[1], c2[1], mix) * ao / 255) * 255);
      albedo[i4 + 2] = Math.round(clamp(lerp(c1[2], c2[2], mix) * ao / 255) * 255);
      albedo[i4 + 3] = 255;
    }
  }
  return { albedo, normal: heightToNormal(height, 3.8), rough, metal };
}

function buildPlaster({ base, seed }) {
  const albedo = new Uint8ClampedArray(S * S * 4);
  const height = new Float32Array(S * S);
  const rough = new Float32Array(S * S);
  const metal = new Float32Array(S * S);
  const c = hexRgb(base);
  for (let y = 0; y < S; y++) {
    const v = y / S;
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const broad = fbm(u, v, 6, 4, seed);
      const fine = fbm(u, v, 24, 3, seed + 41);
      const idx = y * S + x;
      height[idx] = broad * 0.65 + fine * 0.35;
      rough[idx] = 0.76 + fine * 0.16;
      metal[idx] = 0.0;
      const shade = 0.90 + broad * 0.16;
      const i4 = idx * 4;
      albedo[i4]     = Math.round(clamp(c[0] * shade / 255) * 255);
      albedo[i4 + 1] = Math.round(clamp(c[1] * shade / 255) * 255);
      albedo[i4 + 2] = Math.round(clamp(c[2] * shade / 255) * 255);
      albedo[i4 + 3] = 255;
    }
  }
  return { albedo, normal: heightToNormal(height, 2.2), rough, metal };
}

function buildAsphalt({ seed }) {
  const albedo = new Uint8ClampedArray(S * S * 4);
  const height = new Float32Array(S * S);
  const rough = new Float32Array(S * S);
  const metal = new Float32Array(S * S);
  for (let y = 0; y < S; y++) {
    const v = y / S;
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const broad = fbm(u, v, 4, 3, seed);
      const grit = fbm(u, v, 48, 2, seed + 77);
      const pebble = periodicNoise(u, v, 96, seed + 123);
      const idx = y * S + x;
      height[idx] = broad * 0.3 + grit * 0.4 + pebble * 0.3;
      rough[idx] = 0.78 + (1 - broad) * 0.16;
      metal[idx] = 0.0;
      const val = 46 + broad * 18 + (pebble - 0.5) * 16;
      const i4 = idx * 4;
      albedo[i4]     = Math.round(val);
      albedo[i4 + 1] = Math.round(val + 3);
      albedo[i4 + 2] = Math.round(val + 8);
      albedo[i4 + 3] = 255;
    }
  }
  return { albedo, normal: heightToNormal(height, 2.6), rough, metal };
}

function buildSidewalk({ seed }) {
  const albedo = new Uint8ClampedArray(S * S * 4);
  const height = new Float32Array(S * S);
  const rough = new Float32Array(S * S);
  const metal = new Float32Array(S * S);
  const cells = 2;
  for (let y = 0; y < S; y++) {
    const v = y / S;
    const ry = (v * cells) % 1;
    const cy = Math.floor(v * cells);
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const rx = (u * cells) % 1;
      const cx = Math.floor(u * cells);
      const n = fbm(u, v, 8, 4, seed);
      const grit = fbm(u, v, 32, 2, seed + 19);
      const gx = smoothstep(0.015, 0.045, rx) * smoothstep(0.015, 0.045, 1 - rx);
      const gy = smoothstep(0.015, 0.045, ry) * smoothstep(0.015, 0.045, 1 - ry);
      const mask = gx * gy;
      const slabVar = (hash2(cx, cy, seed) - 0.5) * 12;
      const idx = y * S + x;
      height[idx] = lerp(0.15, 0.78 + n * 0.12 + grit * 0.08, mask);
      rough[idx] = lerp(0.95, 0.78 + grit * 0.12, mask);
      metal[idx] = 0.0;
      const base = (186 + slabVar + (n - 0.5) * 16) * lerp(0.68, 1.0, mask);
      const i4 = idx * 4;
      albedo[i4]     = Math.round(clamp(base / 255) * 255);
      albedo[i4 + 1] = Math.round(clamp((base - 4) / 255) * 255);
      albedo[i4 + 2] = Math.round(clamp((base - 10) / 255) * 255);
      albedo[i4 + 3] = 255;
    }
  }
  return { albedo, normal: heightToNormal(height, 3.6), rough, metal };
}

function buildCobblestone({ seed }) {
  const albedo = new Uint8ClampedArray(S * S * 4);
  const height = new Float32Array(S * S);
  const rough = new Float32Array(S * S);
  const metal = new Float32Array(S * S);
  const N = 6;
  // Seamless Voronoi cells with jittered centres
  const pts = [];
  for (let cy = 0; cy < N; cy++) {
    for (let cx = 0; cx < N; cx++) {
      pts.push({
        x: (cx + 0.18 + hash2(cx, cy, seed) * 0.64) / N,
        y: (cy + 0.18 + hash2(cx, cy, seed + 5) * 0.64) / N,
        tone: hash2(cx, cy, seed + 17),
      });
    }
  }
  for (let y = 0; y < S; y++) {
    const v = y / S;
    for (let x = 0; x < S; x++) {
      const u = x / S;
      let d1 = 99, d2 = 99, bestTone = 0.5;
      for (const p of pts) {
        let dx = Math.abs(u - p.x); if (dx > 0.5) dx = 1 - dx;
        let dy = Math.abs(v - p.y); if (dy > 0.5) dy = 1 - dy;
        const d = Math.hypot(dx, dy);
        if (d < d1) { d2 = d1; d1 = d; bestTone = p.tone; }
        else if (d < d2) { d2 = d; }
      }
      const edge = d2 - d1;
      const stone = smoothstep(0.008, 0.032, edge);
      const dome = Math.sqrt(clamp(stone));
      const n = fbm(u, v, 16, 3, seed + 33);
      const idx = y * S + x;
      height[idx] = lerp(0.10, 0.55 + dome * 0.35 + n * 0.08, stone);
      rough[idx] = lerp(0.95, 0.48 + (1 - dome) * 0.25, stone);
      metal[idx] = 0.0;
      const baseR = lerp(112, 162, bestTone);
      const baseG = lerp(108, 154, bestTone);
      const baseB = lerp(104, 146, bestTone);
      const ao = lerp(0.55, 1.05, dome);
      const i4 = idx * 4;
      albedo[i4]     = Math.round(clamp(lerp(72, baseR * ao, stone) / 255) * 255);
      albedo[i4 + 1] = Math.round(clamp(lerp(68, baseG * ao, stone) / 255) * 255);
      albedo[i4 + 2] = Math.round(clamp(lerp(65, baseB * ao, stone) / 255) * 255);
      albedo[i4 + 3] = 255;
    }
  }
  return { albedo, normal: heightToNormal(height, 5.2), rough, metal };
}

function buildDinerTile({ seed }) {
  const albedo = new Uint8ClampedArray(S * S * 4);
  const height = new Float32Array(S * S);
  const rough = new Float32Array(S * S);
  const metal = new Float32Array(S * S);
  const cells = 4;
  for (let y = 0; y < S; y++) {
    const v = y / S;
    const cy = Math.floor(v * cells), ry = (v * cells) % 1;
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const cx = Math.floor(u * cells), rx = (u * cells) % 1;
      const gx = smoothstep(0.025, 0.06, rx) * smoothstep(0.025, 0.06, 1 - rx);
      const gy = smoothstep(0.025, 0.06, ry) * smoothstep(0.025, 0.06, 1 - ry);
      const mask = gx * gy;
      const isLight = (cx + cy) % 2 === 0;
      const n = fbm(u, v, 12, 2, seed);
      const idx = y * S + x;
      height[idx] = lerp(0.15, 0.88 + n * 0.04, mask);
      rough[idx] = lerp(0.92, 0.22 + n * 0.08, mask);
      metal[idx] = 0.0;
      const tileCol = isLight ? [242, 238, 228] : [38, 42, 52];
      const i4 = idx * 4;
      albedo[i4]     = Math.round(lerp(150, tileCol[0], mask));
      albedo[i4 + 1] = Math.round(lerp(146, tileCol[1], mask));
      albedo[i4 + 2] = Math.round(lerp(140, tileCol[2], mask));
      albedo[i4 + 3] = 255;
    }
  }
  return { albedo, normal: heightToNormal(height, 3.2), rough, metal };
}

function buildGrass({ seed }) {
  const albedo = new Uint8ClampedArray(S * S * 4);
  const height = new Float32Array(S * S);
  const rough = new Float32Array(S * S);
  const metal = new Float32Array(S * S);
  for (let y = 0; y < S; y++) {
    const v = y / S;
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const patch = fbm(u, v, 4, 3, seed);
      const blades = fbm(u * 2 % 1, (v + patch * 0.15) % 1, 24, 3, seed + 61);
      const idx = y * S + x;
      height[idx] = patch * 0.4 + blades * 0.6;
      rough[idx] = 0.78 + (1 - blades) * 0.15;
      metal[idx] = 0.0;
      const r = lerp(56, 98, blades * 0.7 + patch * 0.3);
      const g = lerp(118, 174, blades * 0.7 + patch * 0.3);
      const b = lerp(46, 74, patch);
      const i4 = idx * 4;
      albedo[i4]     = Math.round(r);
      albedo[i4 + 1] = Math.round(g);
      albedo[i4 + 2] = Math.round(b);
      albedo[i4 + 3] = 255;
    }
  }
  return { albedo, normal: heightToNormal(height, 3.4), rough, metal };
}

function buildMetal({ base, seed }) {
  const albedo = new Uint8ClampedArray(S * S * 4);
  const height = new Float32Array(S * S);
  const rough = new Float32Array(S * S);
  const metal = new Float32Array(S * S);
  const c = hexRgb(base);
  for (let y = 0; y < S; y++) {
    const v = y / S;
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const streak = periodicNoise(u, v, 4, seed) * 0.4 + periodicNoise(u * 0.25 % 1, v, 64, seed + 29) * 0.6;
      const broad = fbm(u, v, 6, 3, seed + 88);
      const idx = y * S + x;
      height[idx] = 0.5 + (streak - 0.5) * 0.25 + (broad - 0.5) * 0.15;
      rough[idx] = 0.26 + streak * 0.16;
      metal[idx] = 0.78;
      const shade = 0.90 + streak * 0.16;
      const i4 = idx * 4;
      albedo[i4]     = Math.round(clamp(c[0] * shade / 255) * 255);
      albedo[i4 + 1] = Math.round(clamp(c[1] * shade / 255) * 255);
      albedo[i4 + 2] = Math.round(clamp(c[2] * shade / 255) * 255);
      albedo[i4 + 3] = 255;
    }
  }
  return { albedo, normal: heightToNormal(height, 1.6), rough, metal };
}

function buildShingles({ base, alt, seed }) {
  const albedo = new Uint8ClampedArray(S * S * 4);
  const height = new Float32Array(S * S);
  const rough = new Float32Array(S * S);
  const metal = new Float32Array(S * S);
  const c1 = hexRgb(base), c2 = hexRgb(alt);
  const rows = 8, cols = 6;
  for (let y = 0; y < S; y++) {
    const v = y / S;
    const row = Math.floor(v * rows), rv = v * rows - row;
    const shift = (row % 2) * 0.5;
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const cu = (u * cols + shift) % cols;
      const col = Math.floor(cu), ru = cu - col;
      const gx = smoothstep(0.03, 0.08, ru) * smoothstep(0.03, 0.08, 1 - ru);
      const slope = clamp(rv); // overlapping shingle step
      const n = fbm(u, v, 12, 3, seed);
      const tileVar = hash2(col, row, seed + 11);
      const idx = y * S + x;
      height[idx] = lerp(0.15, 0.35 + slope * 0.55 + n * 0.08, gx);
      rough[idx] = 0.65 + n * 0.2;
      metal[idx] = 0.0;
      const ao = lerp(0.65, 1.04, smoothstep(0.0, 0.25, rv)) * lerp(0.7, 1.0, gx);
      const i4 = idx * 4;
      albedo[i4]     = Math.round(clamp(lerp(c1[0], c2[0], tileVar) * ao / 255) * 255);
      albedo[i4 + 1] = Math.round(clamp(lerp(c1[1], c2[1], tileVar) * ao / 255) * 255);
      albedo[i4 + 2] = Math.round(clamp(lerp(c1[2], c2[2], tileVar) * ao / 255) * 255);
      albedo[i4 + 3] = 255;
    }
  }
  return { albedo, normal: heightToNormal(height, 4.6), rough, metal };
}

window.generateAll = () => {
  const specs = {
    brick_warm:      () => buildBrick({ base: '#b8533e', alt: '#d47452', mortar: '#cfc5b8', seed: 11 }),
    brick_cream:     () => buildBrick({ base: '#d6be9c', alt: '#e5d3b7', mortar: '#b8ab99', seed: 22 }),
    plaster_painted: () => buildPlaster({ base: '#ede7dc', seed: 33 }),
    wood_planks:     () => buildWood({ base: '#c48f5a', dark: '#946238', seed: 44 }),
    wood_dark:       () => buildWood({ base: '#6e472f', dark: '#472c1c', seed: 55 }),
    asphalt_road:    () => buildAsphalt({ seed: 66 }),
    sidewalk_paver:  () => buildSidewalk({ seed: 77 }),
    cobblestone:     () => buildCobblestone({ seed: 88 }),
    diner_tile:      () => buildDinerTile({ seed: 99 }),
    grass_stylized:  () => buildGrass({ seed: 101 }),
    metal_painted:   () => buildMetal({ base: '#e2e6ec', seed: 112 }),
    roof_shingles:   () => buildShingles({ base: '#4a5568', alt: '#64748b', seed: 123 }),
  };
  const results = {};
  for (const [name, fn] of Object.entries(specs)) {
    const m = fn();
    results[name] = {
      albedo: rgbaToPngBase64(m.albedo),
      normal: rgbaToPngBase64(m.normal),
      roughness: rgbaToPngBase64(grayToRgba(m.rough)),
      metalness: rgbaToPngBase64(grayToRgba(m.metal)),
    };
  }
  return results;
};
</script></body></html>`;

const browser = await puppeteer.launch({
  executablePath: findChromeExecutable(),
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
try {
  const page = await browser.newPage();
  await page.setContent(GENERATOR_HTML);
  const pack = await page.evaluate(() => window.generateAll());
  const names = Object.keys(pack);
  for (const name of names) {
    const dir = path.join(OUT_ROOT, name);
    if (fs.existsSync(path.join(dir, '.custom'))) {
      console.log(`Skipped custom PBR set: assets/materials/${name}/ (.custom present)`);
      continue;
    }
    fs.mkdirSync(dir, { recursive: true });
    for (const [mapType, b64] of Object.entries(pack[name])) {
      fs.writeFileSync(path.join(dir, `${mapType}.png`), Buffer.from(b64, 'base64'));
    }
    console.log(`Generated seamless PBR set: assets/materials/${name}/ (albedo, normal, roughness, metalness)`);
  }
  console.log(`Done! ${names.length} seamless stylized PBR materials ready.`);
} finally {
  await browser.close();
}
