// Headless-Chrome screenshot harness (uses the locally installed Google Chrome).
// Usage: node tools/shot.mjs [outDir] [width] [height] [mode]
//   mode: "sequence" (default) captures calm / flash / after; "mobile" captures a phone viewport.
import puppeteer from 'puppeteer-core';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.resolve(process.argv[2] || path.join(root, 'shots'));
const width = Number(process.argv[3] || 1440);
const height = Number(process.argv[4] || 900);
const mode = process.argv[5] || 'sequence';
const url = pathToFileURL(path.join(root, 'index.html')).href;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

await mkdir(outDir, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: [
    '--no-sandbox',
    '--ignore-gpu-blocklist',
    '--enable-webgl',
    '--enable-unsafe-swiftshader',
    '--use-angle=metal',
    '--hide-scrollbars',
    '--force-color-profile=srgb',
    `--window-size=${width},${height}`,
  ],
});

const page = await browser.newPage();
await page.setViewport({ width, height, deviceScaleFactor: 1, isMobile: mode === 'mobile', hasTouch: mode === 'mobile' });
const logs = [];
page.on('console', (m) => logs.push(`[console.${m.type()}] ${m.text()}`));
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
page.on('requestfailed', (r) => logs.push(`[requestfailed] ${r.url()} ${r.failure()?.errorText}`));

await page.goto(url, { waitUntil: 'load', timeout: 60000 });
const info = await page.evaluate(() => {
  const c = document.createElement('canvas');
  const gl = c.getContext('webgl2');
  const dbg = gl && gl.getExtension('WEBGL_debug_renderer_info');
  return {
    webgl2: !!gl,
    renderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'n/a',
    dpr: window.devicePixelRatio,
  };
});
console.log('env', JSON.stringify(info));

async function shot(name) {
  const file = path.join(outDir, name);
  await page.screenshot({ path: file });
  console.log('shot', file);
}

if (mode === 'mobile') {
  await sleep(1300);
  await shot('mobile-calm.png');
  await sleep(760); // ~2.1s: first flash
  await shot('mobile-flash.png');
  await sleep(1400);
  await shot('mobile-wings.png');
  await sleep(3200);
  await shot('mobile-late.png');
} else if (mode === 'orbit') {
  await sleep(1400);
  await shot('calm.png');
  // trigger via button and sample the timeline
  await page.click('#flashBtn');
  await sleep(70);
  await shot('flash-peak.png');
  await sleep(380);
  await shot('flash-2.png');
  await sleep(420);
  await shot('flash-wings.png');
  await sleep(1100);
  await shot('flash-after.png');
  await sleep(3500);
  await shot('settled.png');
} else {
  await sleep(1200);
  await shot(`${mode}-01-calm.png`);
  await sleep(770); // first auto flash at 1.9s
  await shot(`${mode}-02-flash.png`);
  await sleep(120);
  await shot(`${mode}-03-flash-tail.png`);
  await sleep(450);
  await shot(`${mode}-04-pop.png`);
  await sleep(750);
  await shot(`${mode}-05-wings.png`);
  await sleep(2600);
  await shot(`${mode}-06-after.png`);
}

console.log(logs.length ? logs.join('\n') : 'no console errors');
await browser.close();
