#!/usr/bin/env node
// Deck QA: node scripts/deck-stills.mjs deck.html outdir [--hover]
// Writes one JPEG per slide in its final state; with --hover also one with the first hover animation applied.
import { createRequire as __cr } from 'node:module';
import { execSync as __ex } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
async function loadPlaywright(){ for (const base of [new URL('..', import.meta.url).pathname, process.cwd() + '/']) { try { return __cr(base)('playwright'); } catch {} }
  try { return __cr(__ex('npm root -g').toString().trim() + '/')('playwright'); } catch {}
  console.error('Playwright not found. Run: npm i playwright && npx playwright install chromium'); process.exit(1); }
const { chromium } = await loadPlaywright();
const a = process.argv.slice(2).filter(x => !x.startsWith('--'));
const [html = 'deck.html', dir = 'deck-stills'] = a; const withHover = process.argv.includes('--hover');
fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', e => console.error('page error:', e.message));
page.on('console', m => { if (m.type() === 'warning' || m.type() === 'error') console.error('console:', m.text()); });
await page.goto('file://' + path.resolve(html));
await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
const n = await page.evaluate(() => window.__deck.count);
const overflow = [];
for (let i = 0; i < n; i++) {
  await page.evaluate(i => window.__deck.go(i), i);
  await page.waitForTimeout(2600);
  await page.evaluate(() => window.__deck.finishScenes());
  const of = await page.evaluate(() => { const s = document.querySelector('.slide.on'); const bad = [];
    s.querySelectorAll('.pad *').forEach(e => { if (e.closest('.mini')) return; const r = e.getBoundingClientRect(), p = s.getBoundingClientRect(); if (r.width && (r.right > p.right + 2 || r.bottom > p.bottom + 2 || r.left < p.left - 2)) bad.push(e.className || e.tagName); });
    return [...new Set(bad)].slice(0, 4); });
  if (of.length) overflow.push(`slide ${i + 1}: content outside the frame → ${of.join(', ')}`);
  const f = path.join(dir, `slide_${String(i + 1).padStart(2, '0')}.jpg`);
  await page.screenshot({ path: f, type: 'jpeg', quality: 88 }); console.log(f);
  if (withHover && await page.evaluate(() => window.__deck.hoverables()) > 0) {
    await page.evaluate(() => window.__deck.hover(0)); await page.waitForTimeout(900);
    const g = path.join(dir, `slide_${String(i + 1).padStart(2, '0')}_hover.jpg`);
    await page.screenshot({ path: g, type: 'jpeg', quality: 88 }); console.log(g);
    await page.evaluate(() => window.__deck.clear());
  }
}
overflow.forEach(o => console.log('OVERFLOW ' + o));
await browser.close();
