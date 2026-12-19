import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(__dirname, '..');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.css': 'text/css',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
};

export function findChromeExecutable() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('No Chrome/Edge executable found. Set CHROME_PATH env var.');
}

export function discoverProjectExtensions(projectDir) {
  const extensions = { places: null, props: null, materials: [] };
  if (!projectDir || !fs.existsSync(projectDir)) return extensions;

  if (fs.existsSync(path.join(projectDir, 'places.js'))) {
    extensions.places = '/project/places.js';
  }
  if (fs.existsSync(path.join(projectDir, 'props.js'))) {
    extensions.props = '/project/props.js';
  }

  const matDir = path.join(projectDir, 'assets', 'materials');
  if (fs.existsSync(matDir) && fs.statSync(matDir).isDirectory()) {
    for (const entry of fs.readdirSync(matDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      if (fs.existsSync(path.join(matDir, entry.name, 'albedo.png'))) {
        extensions.materials.push({
          name: entry.name,
          baseUrl: `/project/assets/materials/${encodeURIComponent(entry.name)}`,
        });
      }
    }
  }
  return extensions;
}

export function startStaticServer(rootDir = ROOT_DIR, projectDir = null) {
  const resolvedRoot = path.resolve(rootDir);
  const resolvedProject = projectDir ? path.resolve(projectDir) : null;

  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);

      let baseDir = resolvedRoot;
      let relPath = urlPath;
      if (resolvedProject && (urlPath === '/project' || urlPath.startsWith('/project/'))) {
        baseDir = resolvedProject;
        relPath = urlPath.slice('/project'.length) || '/';
      }

      const safePath = path.normalize(relPath).replace(/^(\.\.[/\\])+/, '');
      const fullPath = path.resolve(baseDir, safePath === '/' ? 'scene/index.html' : safePath.replace(/^[/\\]+/, ''));
      const inBase = fullPath === baseDir || fullPath.startsWith(baseDir + path.sep);
      if (!inBase || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(fullPath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(fullPath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, port: server.address().port });
    });
  });
}

export async function launchSceneBrowser(plan, opts = {}) {
  const projectDir = opts.projectDir ? path.resolve(opts.projectDir) : null;
  const { server, port } = await startStaticServer(ROOT_DIR, projectDir);
  const extensions = discoverProjectExtensions(projectDir);
  // Auto-hydrate captions.json & words.json from projectDir if omitted from plan
  const hydratedPlan = { ...plan };
  if (projectDir) {
    const capFile = path.join(projectDir, 'captions.json');
    if ((!Array.isArray(hydratedPlan.captions) || hydratedPlan.captions.length === 0) && fs.existsSync(capFile)) {
      hydratedPlan.captions = JSON.parse(fs.readFileSync(capFile, 'utf8'));
    }
    const wordsFile = path.join(projectDir, 'words.json');
    if ((!Array.isArray(hydratedPlan.words) || hydratedPlan.words.length === 0) && fs.existsSync(wordsFile)) {
      hydratedPlan.words = JSON.parse(fs.readFileSync(wordsFile, 'utf8'));
    }
  }
  const executablePath = findChromeExecutable();
  const useSoftware = process.env.SWIFTSHADER === '1';
  const angleBackend = process.env.CHROME_ANGLE_BACKEND || '';
  const args = [
    '--use-gl=angle',
    ...(useSoftware
      ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
      : angleBackend
        ? [`--use-angle=${angleBackend}`]
        : []),
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--no-sandbox',
    '--disable-dev-shm-usage',
  ];
  const browser = await puppeteer.launch({
    executablePath,
    headless: 'new',
    args,
  });
  const page = await browser.newPage();
  page.on('pageerror', (err) => console.error('[Scene Error]', err));
  await page.setViewport({ width: 1080, height: 1920, deviceScaleFactor: 1 });
  await page.goto(`http://127.0.0.1:${port}/scene/index.html`, { waitUntil: 'networkidle0' });
  await page.waitForFunction(() => window.__READY__ === true, { timeout: 60000 });
  await page.evaluate((p, ext) => window.loadPlan(p, ext), hydratedPlan, extensions);

  return {
    browser,
    page,
    async close() {
      await browser.close();
      server.close();
    },
  };
}
