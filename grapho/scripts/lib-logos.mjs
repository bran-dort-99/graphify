// Shared logo resolver for video + deck builds.
// A logo is referenced anywhere in the JSON as the string "logo:<name>" (e.g. "logo:slack", "logo:teams").
// Resolution order:
//   1. assets/logos/<name>.(svg|png|webp|jpg) next to the JSON  → user-supplied, always wins
//   2. name is on the protected list (proprietary / owner forbids redraws) → NEVER fetched; reported as missing
//   3. open-source packs installed from npm: Iconify "logos" (gilbarbara/logos, CC0, colour) then Simple Icons (CC0, mono)
//   4. not found → reported as missing
// Missing logos get a neutral dashed placeholder so the build still works, and are listed in MISSING_LOGOS.md
// so the agent can go back to the user and ask for the files.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const SKILL = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const MIME = { '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' };

export function loadProtected() {
  const f = path.join(SKILL, 'references', 'protected-brands.json');
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : { owners: {} };
}
// returns {owner, hint} when the logo name belongs to a protected owner
export function protectedOwner(name, prot = loadProtected()) {
  const n = name.toLowerCase();
  for (const [owner, o] of Object.entries(prot.owners || {})) {
    for (const p of o.names || []) if (n === p || n.startsWith(p + '-')) return { owner, hint: o.hint || '' };
    for (const p of o.prefixes || []) if (n.startsWith(p)) return { owner, hint: o.hint || '' };
  }
  return null;
}
export function collectLogoRefs(json) {
  const set = new Set();
  (function walk(v) { if (typeof v === 'string') { if (/^logo:[a-z0-9][a-z0-9._-]*$/i.test(v)) set.add(v.slice(5).toLowerCase()); } else if (v && typeof v === 'object') Object.values(v).forEach(walk); })(json);
  return [...set].sort();
}
function tryRequire(id) { for (const base of [SKILL + '/', process.cwd() + '/']) { try { return createRequire(base)(id); } catch { } } return null; }
function fromOpenPacks(name) {
  const logos = tryRequire('@iconify-json/logos/icons.json');
  if (logos) for (const k of [name + '-icon', name]) {
    const ic = logos.icons[k]; if (ic) {
      const w = ic.width || logos.width || 256, h = ic.height || logos.height || 256;
      return { svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${ic.body}</svg>`, source: `Iconify logos set (gilbarbara/logos) · ${k}`, sourceUrl: 'https://github.com/gilbarbara/logos', licence: 'CC0-1.0 (artwork); trademark belongs to its owner' };
    }
  }
  try {
    const dir = path.join(path.dirname(require.resolve('simple-icons/package.json', { paths: [SKILL, process.cwd()] })), 'icons');
    const f = path.join(dir, name.replace(/[^a-z0-9]/g, '') + '.svg');
    if (fs.existsSync(f)) return { svg: fs.readFileSync(f, 'utf8'), source: 'Simple Icons', sourceUrl: 'https://simpleicons.org', licence: 'CC0-1.0 (artwork); trademark belongs to its owner' };
  } catch { }
  return null;
}
const placeholder = name => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240"><rect x="6" y="6" width="228" height="228" rx="36" fill="#f4f5f8" stroke="#b9bdc9" stroke-width="4" stroke-dasharray="14 10"/><text x="120" y="112" text-anchor="middle" font-family="system-ui,sans-serif" font-size="30" font-weight="600" fill="#5c6070">${name.replace(/[<&>]/g, '').slice(0, 14)}</text><text x="120" y="152" text-anchor="middle" font-family="system-ui,sans-serif" font-size="20" fill="#9a9eac">logo needed</text></svg>`;
const dataUri = (buf, mime) => `data:${mime};base64,${Buffer.from(buf).toString('base64')}`;

// Resolve every logo reference. Writes fetched open-source logos to assets/logos/, CREDITS.json and MISSING_LOGOS.md.
export function resolveLogos(json, baseDir, { write = true } = {}) {
  const names = collectLogoRefs(json), prot = loadProtected();
  const dir = path.join(baseDir, 'assets', 'logos');
  const assets = {}, credits = [], missing = [], owners = new Set();
  for (const name of names) {
    const po = protectedOwner(name, prot); if (po) owners.add(po.owner);
    let file = ['.svg', '.png', '.webp', '.jpg', '.jpeg'].map(e => path.join(dir, name + e)).find(f => fs.existsSync(f));
    let credit = null;
    const prev = (() => { try { return JSON.parse(fs.readFileSync(path.join(baseDir, 'CREDITS.json'), 'utf8')).logos.find(c => c.id === name); } catch { return null; } })();
    if (file) credit = prev && prev.file === path.relative(baseDir, file) ? prev : { source: 'Supplied by the user', sourceUrl: '', licence: 'User-supplied; user confirmed the right to use it for this internal piece' };
    else if (!po) {
      const hit = fromOpenPacks(name);
      if (hit) { file = path.join(dir, name + '.svg'); if (write) { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(file, hit.svg); } credit = hit; assets['logo:' + name] = dataUri(hit.svg, MIME['.svg']); }
    }
    if (file && !assets['logo:' + name]) assets['logo:' + name] = dataUri(fs.readFileSync(file), MIME[path.extname(file).toLowerCase()]);
    if (file) {
      const buf = fs.existsSync(file) ? fs.readFileSync(file) : Buffer.from('');
      credits.push({ id: name, owner: po?.owner || null, protected: !!po, file: path.relative(baseDir, file), sha256: crypto.createHash('sha256').update(buf).digest('hex').slice(0, 16), source: credit.source, sourceUrl: credit.sourceUrl || '', licence: credit.licence, modifications: 'none', retrievedAt: prev?.retrievedAt || new Date().toISOString().slice(0, 10), allowedEffects: ['container-lift', 'container-glow', 'fade'] });
    } else {
      assets['logo:' + name] = dataUri(placeholder(name), MIME['.svg']);
      missing.push({ name, owner: po?.owner || null, reason: po ? `proprietary (${po.owner}) — never fetched or redrawn automatically` : 'not found in the open-source packs', saveAs: `assets/logos/${name}.svg (or .png)`, hint: po?.hint || 'Use the official brand/press kit of the owner.' });
    }
  }
  if (write && names.length) {
    fs.writeFileSync(path.join(baseDir, 'CREDITS.json'), JSON.stringify({ note: 'Logos are trademarks of their owners. Used unmodified, for internal educational purposes only.', logos: credits }, null, 2));
    const mf = path.join(baseDir, 'MISSING_LOGOS.md');
    if (missing.length) fs.writeFileSync(mf, `# Logos needed from the user\n\nPlaceholders are shown until these files exist. Save each file, then rebuild.\n\n| logo | why it is missing | save as | where to get it |\n|---|---|---|---|\n${missing.map(m => `| ${m.name} | ${m.reason} | \`${m.saveAs}\` | ${m.hint} |`).join('\n')}\n`);
    else if (fs.existsSync(mf)) fs.rmSync(mf);
  }
  return { names, assets, credits, missing, owners: [...owners] };
}
// The legend is mandatory. Owners named in meta.notAffiliatedWith or detected from protected logos are listed.
export function legendFor(meta = {}, owners = []) {
  if (typeof meta.legend === 'string' && meta.legend.trim()) return meta.legend.trim();
  if (typeof meta.watermark === 'string' && meta.watermark.trim()) return meta.watermark.trim();
  const all = [...new Set([...(meta.notAffiliatedWith || []), ...owners])];
  return 'Internal · Educational use only' + (all.length ? ` · Not affiliated with or endorsed by ${all.join(', ').replace(/, ([^,]*)$/, ' or $1')}` : '');
}
export function reportMissing(missing) {
  if (!missing.length) return;
  console.log(`\n⚠ MISSING LOGOS (${missing.length}) — placeholders used. ASK THE USER for these files, then rebuild:`);
  for (const m of missing) console.log(`  • ${m.name} — ${m.reason}\n      save as: ${m.saveAs}\n      source:  ${m.hint}`);
  console.log('  (also written to MISSING_LOGOS.md)\n');
}
