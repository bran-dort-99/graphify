#!/usr/bin/env node
// QA stills: node scripts/stills.mjs video.html outdir [t1 t2 ...]
// With no times: one still at 70% of each scene (when most is on screen).
import { createRequire as __cr } from 'node:module';
import { execSync as __ex } from 'node:child_process';
// resolve Playwright from the skill folder, the cwd, or the global npm root
async function loadPlaywright(){ for (const base of [new URL('..', import.meta.url).pathname, process.cwd() + '/']) { try { return __cr(base)('playwright'); } catch {} }
  try { return __cr(__ex('npm root -g').toString().trim() + '/')('playwright'); } catch {}
  console.error('Playwright not found. Run: npm i playwright && npx playwright install chromium'); process.exit(1); }
const { chromium } = await loadPlaywright();
import fs from 'node:fs';
import path from 'node:path';
const [, , html = 'video.html', dir = 'stills', ...times] = process.argv;
fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', e => console.error('page error:', e.message));
await page.goto('file://' + path.resolve(html) + '?render=1');
await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
const { width, height } = await page.evaluate(() => window.__size);
await page.setViewportSize({ width, height });
const scenes = await page.evaluate(() => window.__scenes);
const ts = times.length ? times.map(Number) : scenes.map(s => s.start + (s.end - s.start) * 0.7);
for (const t of ts) {
  await page.evaluate(t => window.__seek(t), t);
  const f = path.join(dir, `still_${t.toFixed(2).padStart(6, '0')}.jpg`);
  await page.screenshot({ path: f, type: 'jpeg', quality: 90 });
  console.log(f);
}
await browser.close();
