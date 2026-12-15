#!/usr/bin/env node
// Deterministic MP4 export: seek every frame → JPEG(q92) → ffmpeg, one file per scene, joined with -c copy.
// usage: node scripts/export.mjs video.html out.mp4 [--fps 30] [--workers 4] [--scale 1] [--audio bed.mp3] [--only 3,5] [--crf 18]
//  --only re-renders just those scene files (1-based) and re-joins; other scene files are reused.
import { createRequire as __cr } from 'node:module';
import { execSync as __ex } from 'node:child_process';
// resolve Playwright from the skill folder, the cwd, or the global npm root
async function loadPlaywright(){ for (const base of [new URL('..', import.meta.url).pathname, process.cwd() + '/']) { try { return __cr(base)('playwright'); } catch {} }
  try { return __cr(__ex('npm root -g').toString().trim() + '/')('playwright'); } catch {}
  console.error('Playwright not found. Run: npm i playwright && npx playwright install chromium'); process.exit(1); }
const { chromium } = await loadPlaywright();
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const html = args[0] || 'video.html', out = args[1] || 'out.mp4';
const opt = (k, d) => { const i = args.indexOf('--' + k); return i > -1 ? args[i + 1] : d; };
const scale = +opt('scale', 1), workers = +opt('workers', 4), crf = opt('crf', '18'), audio = opt('audio');
const only = opt('only') ? opt('only').split(',').map(Number) : null;
const work = path.join(path.dirname(path.resolve(out)), '.' + path.basename(out, '.mp4') + '.parts');
fs.mkdirSync(work, { recursive: true });
const url = 'file://' + path.resolve(html) + '?render=1';

const browser = await chromium.launch();
async function openPage() {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: scale });
  page.on('pageerror', e => console.error('page error:', e.message));
  await page.goto(url);
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
  const size = await page.evaluate(() => window.__size);
  await page.setViewportSize(size);
  return page;
}
const probe = await openPage();
const meta = await probe.evaluate(() => ({ dur: window.__duration, fps: window.__fps, scenes: window.__scenes, size: window.__size }));
const fps = +opt('fps', meta.fps);
// frame ranges per scene, so concatenation is frame-exact
const chunks = meta.scenes.map((s, i) => ({ i: i + 1, id: s.id, f0: Math.round(s.start * fps), f1: Math.round(s.end * fps) }))
  .filter(c => c.f1 > c.f0);
const todo = chunks.filter(c => !only || only.includes(c.i) || !fs.existsSync(path.join(work, `scene_${String(c.i).padStart(3, '0')}.mp4`)));
console.log(`${meta.size.width}x${meta.size.height}@${fps} · ${meta.dur.toFixed(2)}s · ${chunks.length} scenes · rendering ${todo.length}`);

async function renderChunk(page, c) {
  const final = path.join(work, `scene_${String(c.i).padStart(3, '0')}.mp4`), tmp = final.replace(/\.mp4$/, '.tmp.mp4');
  const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(fps), '-i', '-',
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', crf, '-pix_fmt', 'yuv420p', '-r', String(fps), tmp], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let f = c.f0; f < c.f1; f++) {
    await page.evaluate(t => window.__seek(t), f / fps);
    const buf = await page.screenshot({ type: 'jpeg', quality: 92 });
    if (!ff.stdin.write(buf)) await once(ff.stdin, 'drain');
  }
  ff.stdin.end();
  const [code] = await once(ff, 'close');
  if (code !== 0) throw new Error(`ffmpeg failed on scene ${c.i}`);
  fs.renameSync(tmp, final);
  console.log(`  ✓ scene ${c.i} (${c.id}) ${c.f1 - c.f0} frames`);
}
const t0 = Date.now();
const queue = [...todo];
const pages = [probe, ...(await Promise.all(Array.from({ length: Math.max(0, Math.min(workers, todo.length) - 1) }, openPage)))];
await Promise.all(pages.map(async p => { while (queue.length) await renderChunk(p, queue.shift()); }));
await browser.close();

const list = path.join(work, 'list.txt');
fs.writeFileSync(list, chunks.map(c => `file 'scene_${String(c.i).padStart(3, '0')}.mp4'`).join('\n'));
const run = a => new Promise((res, rej) => spawn('ffmpeg', a, { stdio: 'inherit' }).on('close', c => c === 0 ? res() : rej(new Error('ffmpeg ' + c))));
const joined = audio ? path.join(work, 'joined.mp4') : out;
await run(['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', '-movflags', '+faststart', joined]);
if (audio) {
  const dur = meta.dur;
  await run(['-y', '-v', 'error', '-i', joined, '-i', audio, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k',
    '-af', `afade=t=out:st=${Math.max(0, dur - 2)}:d=2`, '-t', String(dur), '-movflags', '+faststart', out]);
}
console.log(`wrote ${out} in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
