#!/usr/bin/env node
// Static PDF of the deck (one page per slide, final states, legend on every page): node scripts/deck-pdf.mjs deck.html out.pdf
import { createRequire as __cr } from 'node:module';
import { execSync as __ex } from 'node:child_process';
import path from 'node:path';
async function loadPlaywright(){ for (const base of [new URL('..', import.meta.url).pathname, process.cwd() + '/']) { try { return __cr(base)('playwright'); } catch {} }
  try { return __cr(__ex('npm root -g').toString().trim() + '/')('playwright'); } catch {}
  console.error('Playwright not found. Run: npm i playwright && npx playwright install chromium'); process.exit(1); }
const { chromium } = await loadPlaywright();
const [, , html = 'deck.html', out = 'deck.pdf'] = process.argv;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.goto('file://' + path.resolve(html) + '?print=1');
await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
await page.emulateMedia({ media: 'print' });
await page.pdf({ path: out, width: '1920px', height: '1080px', printBackground: true });
await browser.close();
console.log('wrote', out);
