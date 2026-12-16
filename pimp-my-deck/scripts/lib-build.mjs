// Shared build helpers: icons, local assets, fonts.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
export const SKILL = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const MIME = { '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.m4a': 'audio/mp4' };
export function allStrings(json) { const set = new Set(); (function walk(v) { if (typeof v === 'string') set.add(v); else if (v && typeof v === 'object') Object.values(v).forEach(walk); })(json); return set; }
const BASE_ICONS = ['bell', 'grid-3x3', 'panel-left', 'chevron-down', 'x', 'plus', 'arrow-left', 'rotate-cw', 'lock', 'circle', 'circle-plus', 'sparkles', 'ellipsis', 'send-horizontal', 'users', 'presentation', 'check'];
export function collectIcons(strings) {
  let iconDir;
  try { iconDir = path.join(path.dirname(require.resolve('lucide-static/package.json', { paths: [SKILL, process.cwd()] })), 'icons'); }
  catch { console.error('lucide-static not found. Run: npm i --prefix "' + SKILL + '"'); process.exit(1); }
  const icons = {};
  for (const s of new Set([...strings, ...BASE_ICONS])) {
    if (!/^[a-z0-9-]+$/.test(s)) continue;
    const f = path.join(iconDir, s + '.svg');
    if (fs.existsSync(f)) icons[s] = fs.readFileSync(f, 'utf8').replace(/<!--.*?-->/gs, '').replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/\s+/g, ' ').trim();
  }
  return icons;
}
export function collectAssets(strings, baseDir) {
  const assets = {};
  for (const s of strings) {
    const ext = path.extname(s).toLowerCase();
    if (!MIME[ext] || /^(data:|https?:|logo:)/.test(s)) continue;
    const f = path.resolve(baseDir, s);
    if (fs.existsSync(f)) assets[s] = 'data:' + MIME[ext] + ';base64,' + fs.readFileSync(f).toString('base64');
    else console.warn('warn: asset not found:', s);
  }
  return assets;
}
export function fontCss(brand = {}, baseDir = '.') {
  let css = '';
  try {
    const dir = path.join(path.dirname(require.resolve('@fontsource-variable/inter/package.json', { paths: [SKILL, process.cwd()] })), 'files');
    css += `@font-face{font-family:"Inter Variable";font-style:normal;font-display:block;font-weight:100 900;src:url(data:font/woff2;base64,${fs.readFileSync(path.join(dir, 'inter-latin-wght-normal.woff2')).toString('base64')}) format("woff2")}\n`;
  } catch { console.warn('warn: @fontsource-variable/inter not installed; falling back to system fonts'); }
  for (const ff of brand.fontFiles || []) {
    const f = path.resolve(baseDir, ff.path); const ext = path.extname(f).slice(1);
    css += `@font-face{font-family:"${ff.family}";font-weight:${ff.weight || '100 900'};font-style:${ff.style || 'normal'};font-display:block;src:url(data:font/${ext};base64,${fs.readFileSync(f).toString('base64')}) format("${ext === 'ttf' ? 'truetype' : ext}")}\n`;
  }
  return css;
}
export const safe = s => s.replace(/<\/(script)/gi, '<\\/$1');
