import fs from 'node:fs';
import path from 'node:path';

const planPath = process.argv[2];
const wordsPath = process.argv[3];
if (!planPath) {
  console.error('Usage: node tools/resolve-plan.mjs <plan.json> [words.json]');
  process.exit(1);
}

const planDir = path.dirname(path.resolve(planPath));
const defaultWordsPath = path.join(planDir, 'words.json');
const resolvedWordsPath = wordsPath || (fs.existsSync(defaultWordsPath) ? defaultWordsPath : null);
const plan = JSON.parse(fs.readFileSync(planPath, 'utf8'));
const words = resolvedWordsPath && fs.existsSync(resolvedWordsPath) ? JSON.parse(fs.readFileSync(resolvedWordsPath, 'utf8')) : [];

// Build word -> occurrences map
const byWord = new Map();
for (const w of words) {
  const key = w.w.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!byWord.has(key)) byWord.set(key, []);
  byWord.get(key).push(w);
}

function resolveTime(val) {
  if (typeof val === 'number') return val;
  if (typeof val !== 'string') return val;
  const m = val.match(/^([a-zA-Z0-9]+)(?:#(\d+))?([+-]\d+(?:\.\d+)?)?$/);
  if (!m) return val;
  const key = m[1].toLowerCase();
  const occ = Number(m[2] || 1) - 1;
  const offset = Number(m[3] || 0);
  const list = byWord.get(key) || [];
  if (!list[occ]) throw new Error(`Word anchor "${val}" not found in words.json`);
  const sec = Number((list[occ].s + offset).toFixed(3));
  console.log(`  anchor ${val} -> ${sec}s`);
  return sec;
}

function walkResolve(obj) {
  if (Array.isArray(obj)) return obj.map(walkResolve);
  if (obj && typeof obj === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(obj)) {
      if (['from', 'to', 'at'].includes(k)) out[k] = resolveTime(v);
      else out[k] = walkResolve(v);
    }
    return out;
  }
  return obj;
}

const resolved = words.length > 0 ? walkResolve(plan) : { ...plan };

// Auto-embed sibling words.json and captions.json when not already in plan
if ((!Array.isArray(resolved.words) || resolved.words.length === 0) && words.length > 0) {
  resolved.words = words;
}
const defaultCaptionsPath = path.join(planDir, 'captions.json');
if ((!Array.isArray(resolved.captions) || resolved.captions.length === 0) && fs.existsSync(defaultCaptionsPath)) {
  resolved.captions = JSON.parse(fs.readFileSync(defaultCaptionsPath, 'utf8'));
}

// Rule checks
const warnings = [];
if (words.length > 0) {
  const lastWordEnd = words[words.length - 1].e || 0;
  const planDur = resolved.duration || Math.max(...(resolved.shots || []).map((s) => s.to || 0), 0);
  if (planDur > 0 && planDur < lastWordEnd + 0.3) {
    warnings.push(`plan.duration (${planDur}s) is shorter than last spoken word + tail (${(lastWordEnd + 0.3).toFixed(2)}s).`);
  }
}
const castIds = new Set((resolved.cast || []).map((c) => c.id));
let prevClose = false;
for (let i = 0; i < (resolved.shots || []).length; i++) {
  const s = resolved.shots[i];
  if (!s.why) warnings.push(`Shot #${i + 1} (${s.from}-${s.to}s) is missing a "why" reason.`);
  const dur = (s.to ?? 0) - (s.from ?? 0);
  if ((s.stations?.length || 1) === 1 && dur > 3.0) {
    warnings.push(`Shot #${i + 1} is static for ${dur.toFixed(2)}s (> 3.0s).`);
  }
  const size = s.stations?.[0]?.size || s.size || 'player';
  const isClose = size === 'cu' || size === 'ecu';
  if (isClose && prevClose) warnings.push(`Shot #${i + 1}: two close-ups in a row.`);
  prevClose = isClose;
}
for (const id of Object.keys(resolved.beats || {})) {
  if (!castIds.has(id)) warnings.push(`Beat references unknown cast id "${id}".`);
}

const outPath = path.join(path.dirname(planPath), path.basename(planPath, '.json') + '.resolved.json');
fs.writeFileSync(outPath, JSON.stringify(resolved, null, 2));
console.log(`Wrote ${outPath}`);
if (warnings.length) {
  console.log('Plan warnings:');
  for (const w of warnings) console.log('  -', w);
} else {
  console.log('Plan checks passed with 0 warnings.');
}
