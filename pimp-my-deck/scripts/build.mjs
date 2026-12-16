#!/usr/bin/env node
// VIDEO build: storyboard.json -> self-contained video.html
// usage: node scripts/build.mjs storyboard.json [out.html]
import fs from 'node:fs';
import path from 'node:path';
import { SKILL, allStrings, collectIcons, collectAssets, fontCss, safe } from './lib-build.mjs';
import { resolveLogos, legendFor, reportMissing } from './lib-logos.mjs';
const [, , sbPath = 'storyboard.json', outPath = 'video.html'] = process.argv;
const sbDir = path.dirname(path.resolve(sbPath));
const sb = JSON.parse(fs.readFileSync(sbPath, 'utf8'));
const TYPES = ['title', 'lines', 'ui', 'chat', 'thread', 'toast', 'wheel', 'carousel', 'logo', 'stat', 'html'];
const errs = [];
if (!Array.isArray(sb.scenes) || !sb.scenes.length) errs.push('scenes[] missing');
(sb.scenes || []).forEach((s, i) => {
  if (!TYPES.includes(s.type)) errs.push(`scene ${i + 1}: unknown type "${s.type}" (use ${TYPES.join(', ')})`);
  if (!(s.duration > 0)) errs.push(`scene ${i + 1}: duration must be > 0`);
});
if (errs.length) { console.error('Storyboard errors:\n - ' + errs.join('\n - ')); process.exit(1); }
sb.meta = sb.meta || {}; sb.brand = sb.brand || {};
const strings = allStrings(sb);
const logos = resolveLogos(sb, sbDir);
sb.meta.watermark = legendFor(sb.meta, logos.owners);          // the legend is always present
const icons = collectIcons(strings);
const assets = { ...collectAssets(strings, sbDir), ...logos.assets };
const tpl = fs.readFileSync(path.join(SKILL, 'templates', 'player.html'), 'utf8');
const out = tpl
  .replace('/*__FONTS__*/', () => fontCss(sb.brand, sbDir))
  .replace('/*__STORYBOARD__*/', () => safe(JSON.stringify(sb)))
  .replace('/*__ICONS__*/{}', () => safe(JSON.stringify(icons)))
  .replace('/*__ASSETS__*/{}', () => safe(JSON.stringify(assets)))
  .replace('<title>Launch Video</title>', () => `<title>${(sb.meta.title || 'Launch Video').replace(/</g, '&lt;')}</title>`);
fs.writeFileSync(outPath, out);
const dur = sb.scenes.reduce((a, s) => a + s.duration, 0);
console.log(`wrote ${outPath} · ${sb.scenes.length} scenes · ${dur.toFixed(1)}s · ${Object.keys(icons).length} icons · ${logos.names.length} logos · ${(out.length / 1024).toFixed(0)} KB`);
console.log(`legend: "${sb.meta.watermark}"`);
reportMissing(logos.missing);
if (logos.missing.length && process.argv.includes('--strict')) process.exit(2);
