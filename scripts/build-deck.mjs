#!/usr/bin/env node
// DECK build: deck.json -> self-contained interactive deck.html (hover animations, same look as the video)
// usage: node scripts/build-deck.mjs deck.json [out.html] [--strict]
import fs from 'node:fs';
import path from 'node:path';
import { SKILL, allStrings, collectIcons, collectAssets, fontCss, safe } from './lib-build.mjs';
import { resolveLogos, legendFor, reportMissing } from './lib-logos.mjs';
const args = process.argv.slice(2).filter(a => !a.startsWith('--'));
const [inPath = 'deck.json', outPath = 'deck.html'] = args;
const dir = path.dirname(path.resolve(inPath));
const deck = JSON.parse(fs.readFileSync(inPath, 'utf8'));
deck.meta = deck.meta || {}; deck.brand = deck.brand || {};
const LAYOUTS = ['title', 'statement', 'cards', 'split', 'scene', 'chart', 'stats', 'timeline', 'logos', 'end', 'disclaimer'];
const SCENES = ['title', 'lines', 'ui', 'chat', 'thread', 'toast', 'wheel', 'carousel', 'logo', 'stat', 'html'];
const errs = [], warns = [];
if (!Array.isArray(deck.slides) || !deck.slides.length) errs.push('slides[] missing');
(deck.slides || []).forEach((s, i) => {
  const at = `slide ${i + 1}${s.id ? ` (${s.id})` : ''}`;
  if (!LAYOUTS.includes(s.layout)) return errs.push(`${at}: unknown layout "${s.layout}" (use ${LAYOUTS.join(', ')})`);
  const need = { cards: 'cards', chart: 'bars', stats: 'stats', timeline: 'steps', logos: 'logos', statement: 'lines', scene: 'scene' }[s.layout];
  if (need && !s[need]) errs.push(`${at}: layout "${s.layout}" needs "${need}"`);
  for (const sc of [s.scene, s.visual?.scene].filter(Boolean)) if (!SCENES.includes(sc.type)) errs.push(`${at}: unknown scene type "${sc.type}"`);
  if (s.layout === 'cards' && s.cards?.length > 8) warns.push(`${at}: ${s.cards.length} cards — more than 8 will be cramped`);
  if (s.layout === 'cards') s.cards.forEach(c => { if ((c.text || '').length > 130) warns.push(`${at}: card "${c.title}" text is long (${c.text.length} chars) — may overflow`); });
  if ((s.title || '').length > 70) warns.push(`${at}: title is long (${s.title.length} chars) — may wrap to 3 lines`);
  if (s.layout === 'split' && (s.bullets || []).length > 4) warns.push(`${at}: more than 4 bullets will overflow`);
});
if (errs.length) { console.error('Deck errors:\n - ' + errs.join('\n - ')); process.exit(1); }
const logos = resolveLogos(deck, dir);
deck.meta.legend = legendFor(deck.meta, logos.owners);          // the legend is always present, on every slide
// auto disclaimer slide when third-party owners are involved
const owners = [...new Set([...(deck.meta.notAffiliatedWith || []), ...logos.owners])];
if (owners.length && deck.meta.disclaimerSlide !== false && !deck.slides.some(s => s.layout === 'disclaimer')) {
  const list = owners.join(', ').replace(/, ([^,]*)$/, ' and $1');
  deck.slides.push({ id: 'disclaimer', layout: 'disclaimer', title: 'Internal · Educational use only',
    text: `This presentation is an independent internal educational resource. It is not affiliated with, authorized, sponsored, or endorsed by ${list}. Product names, logos and icons of ${list} are trademarks of their respective owners and are shown unmodified, for identification only. All other trademarks are the property of their respective owners. Do not distribute outside the organization. Logo sources are recorded in CREDITS.json.` });
}
const strings = allStrings(deck);
const icons = collectIcons(strings);
const assets = { ...collectAssets(strings, dir), ...logos.assets };
// reuse the video engine (math, icons, words, camera, cursor, scene library + its CSS) from player.html
const player = fs.readFileSync(path.join(SKILL, 'templates', 'player.html'), 'utf8');
const between = (a, b) => { const i = player.indexOf(a), j = player.indexOf(b, i); if (i < 0 || j < 0) throw new Error('engine marker not found: ' + a); return player.slice(i, j); };
const HR = '// ======================================================= ';
const coreA = between(HR + 'math (all pure)', HR + 'storyboard & stage');
const coreB = between(HR + 'camera', HR + 'timeline + transitions');
const sceneCss = between('.bgl{', '/* player ui */');
const tpl = fs.readFileSync(path.join(SKILL, 'templates', 'deck.html'), 'utf8');
const out = tpl
  .replace('/*__FONTS__*/', () => fontCss(deck.brand, dir))
  .replace('/*__SCENE_CSS__*/', () => sceneCss)
  .replace('/*__DECK__*/', () => safe(JSON.stringify(deck)))
  .replace('/*__ICONS__*/{}', () => safe(JSON.stringify(icons)))
  .replace('/*__ASSETS__*/{}', () => safe(JSON.stringify(assets)))
  .replace('/*__CORE_A__*/', () => coreA)
  .replace('/*__CORE_B__*/', () => coreB)
  .replace('<title>Deck</title>', () => `<title>${(deck.meta.title || 'Deck').replace(/</g, '&lt;')}</title>`);
fs.writeFileSync(outPath, out);
console.log(`wrote ${outPath} · ${deck.slides.length} slides · ${Object.keys(icons).length} icons · ${logos.names.length} logos (${logos.names.length - logos.missing.length} resolved) · ${(out.length / 1024).toFixed(0)} KB`);
console.log(`legend: "${deck.meta.legend}"`);
warns.forEach(w => console.log('warn: ' + w));
reportMissing(logos.missing);
if (logos.missing.length && process.argv.includes('--strict')) process.exit(2);
