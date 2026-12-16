#!/usr/bin/env node
// iconflow.mjs — icon-first explainer diagrams for general audiences (tech-outreach skill).
// Big colour icons with a short label underneath, optional containers, orthogonal arrows,
// numbered badges, a step-by-step reveal. One JSON spec in, three outputs:
//   node iconflow.mjs spec.json --html out.html        standalone page (offline, replay + step keys)
//   node iconflow.mjs spec.json --grapho out.json      {html, uses} for a grapho `scene` of type "html"
//   node iconflow.mjs spec.json --check                validate only (overlaps, text size, refs, bounds)
// Icons: "fc:<name>" Fluent Color (MIT), "fe:<name>" Fluent Emoji Flat (MIT),
//        "logo:<name>" a brand logo (grapho resolves it; --html looks in --logos <dir>),
//        "file:<path>" any local SVG/PNG/JPG.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const SKILL = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const require = createRequire(path.join(SKILL, "package.json"));
const args = process.argv.slice(2);
const VALUED = new Set(["--html", "--grapho", "--logos"]);
const specPath = args.find((a, i) => !a.startsWith("--") && !VALUED.has(args[i - 1]));
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
if (!specPath) { console.error("usage: iconflow.mjs spec.json [--html out.html] [--grapho out.json] [--logos dir] [--check]"); process.exit(2); }
const spec = JSON.parse(fs.readFileSync(specPath, "utf8"));
const specDir = path.dirname(path.resolve(specPath));

// ---------------------------------------------------------------- theme
const T = Object.assign({
  ink: "#1d1d24", muted: "#6b6f7b", soft: "#a2a6b0", rule: "#e6e1dc", paper: "#ffffff",
  accent: "#e23d4f", arrow: "#6b6f7b", font: "inherit",
  mono: "ui-monospace,SFMono-Regular,Menlo,monospace",
  label: 28, sub: 21, edgeLabel: 21, note: 23, minText: 20,
}, spec.theme || {});
const W = spec.width || 1920, H = spec.height || 1080;
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// ---------------------------------------------------------------- icons
const SETS = { fc: "@iconify-json/fluent-color", fe: "@iconify-json/fluent-emoji-flat" };
const setCache = {};
let uid = 0;
function iconSvg(ref, x, y, size) {
  const [pfx, ...rest] = ref.split(":"); const name = rest.join(":");
  if (!SETS[pfx]) return null;
  const set = setCache[pfx] ||= require(`${SETS[pfx]}/icons.json`);
  let ic = set.icons[name];
  if (!ic && set.aliases?.[name]) ic = set.icons[set.aliases[name].parent];
  if (!ic) throw new Error(`icon not found: ${ref}`);
  const w = ic.width || set.width || 16, h = ic.height || set.height || 16;
  const n = ++uid; // make gradient/clip ids unique per instance
  const body = ic.body.replace(/id="([^"]+)"/g, `id="$1_${n}"`).replace(/url\(#([^)]+)\)/g, `url(#$1_${n})`).replace(/href="#([^"]+)"/g, `href="#$1_${n}"`);
  return `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
}
function fileDataUri(p) {
  const abs = path.resolve(specDir, p); const ext = path.extname(abs).slice(1).toLowerCase();
  const mime = { svg: "image/svg+xml", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp" }[ext];
  return `data:${mime};base64,${fs.readFileSync(abs).toString("base64")}`;
}
function logoFile(name) {
  const dirs = [opt("--logos"), path.join(specDir, "assets/logos")].filter(Boolean);
  for (const d of dirs) for (const e of ["svg", "png", "webp", "jpg"]) { const f = path.join(d, `${name}.${e}`); if (fs.existsSync(f)) return f; }
  return null;
}

// ---------------------------------------------------------------- geometry
const nodes = new Map((spec.nodes || []).map((n) => [n.id, { size: 120, ...n }]));
const problems = [];
function labelLines(n) { return [n.label, n.sub].filter(Boolean).length; }
function box(n) { // icon square + label block below it
  const s = n.size, lh = (n.label ? T.label * 1.25 : 0) + (n.sub ? T.sub * 1.3 : 0) + (n.row?.length ? 14 + (n.rowSize || 52) : 0);
  const rowW = n.row?.length ? n.row.length * (n.rowSize || 52) + (n.row.length - 1) * 16 : 0;
  const tw = Math.max(s, rowW, ...[[n.label, T.label * 0.56], [n.sub, T.sub * 0.52]].filter(([t]) => t).map(([t, k]) => String(t).length * k));
  return { x0: n.x - Math.max(s, tw) / 2, x1: n.x + Math.max(s, tw) / 2, y0: n.y - s / 2, y1: n.y + s / 2 + 12 + lh, iconBottom: n.y + s / 2 };
}
function port(n, side) {
  const b = box(n), g = 14;
  return { right: [n.x + n.size / 2 + g, n.y], left: [n.x - n.size / 2 - g, n.y], top: [n.x, n.y - n.size / 2 - g], bottom: [n.x, b.y1 + g] }[side];
}
function autoSides(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  return Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? ["right", "left"] : ["left", "right"]) : (dy > 0 ? ["bottom", "top"] : ["top", "bottom"]);
}
function route(e) {
  const a = nodes.get(e.from), b = nodes.get(e.to);
  if (!a || !b) { problems.push(`edge ${e.from}→${e.to}: unknown node`); return null; }
  const [sa, sb] = e.sides || autoSides(a, b);
  const p0 = e.fromPoint || port(a, sa), p1 = e.toPoint || port(b, sb);
  if (e.via) return [p0, ...e.via, p1];
  const horizA = sa === "left" || sa === "right", horizB = sb === "left" || sb === "right";
  if (p0[0] === p1[0] || p0[1] === p1[1]) return [p0, p1];
  if (horizA && horizB) { const mx = Math.round((p0[0] + p1[0]) / 2); return [p0, [mx, p0[1]], [mx, p1[1]], p1]; }
  if (!horizA && !horizB) { const my = Math.round((p0[1] + p1[1]) / 2); return [p0, [p0[0], my], [p1[0], my], p1]; }
  return horizA ? [p0, [p1[0], p0[1]], p1] : [p0, [p0[0], p1[1]], p1];
}
function pathD(pts, r = 14) {
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
    const s = (v) => Math.sign(v);
    const rr = Math.min(r, Math.abs(x1 - x0 || y1 - y0) / 2, Math.abs(x2 - x1 || y2 - y1) / 2);
    d += ` L${x1 - s(x1 - x0) * rr},${y1 - s(y1 - y0) * rr} Q${x1},${y1} ${x1 + s(x2 - x1) * rr},${y1 + s(y2 - y1) * rr}`;
  }
  return d + ` L${pts.at(-1)[0]},${pts.at(-1)[1]}`;
}
function longestMid(pts) {
  let best = 0, m = pts[0];
  for (let i = 1; i < pts.length; i++) { const L = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (L > best) { best = L; m = [(pts[i][0] + pts[i - 1][0]) / 2, (pts[i][1] + pts[i - 1][1]) / 2, pts[i][1] === pts[i - 1][1]]; } }
  return m;
}

// ---------------------------------------------------------------- checks
for (const [id, n] of nodes) {
  const b = box(n);
  if (b.x0 < 0 || b.x1 > W || b.y0 < 0 || b.y1 > H) problems.push(`node ${id}: outside the ${W}×${H} canvas`);
  if (n.label && n.label.split(/\s+/).length > 4) problems.push(`node ${id}: label "${n.label}" is longer than 4 words — shorten it`);
  for (const [id2, m] of nodes) if (id < id2) { const c = box(m); if (b.x0 < c.x1 && c.x0 < b.x1 && b.y0 < c.y1 && c.y0 < b.y1) problems.push(`nodes ${id} and ${id2} overlap`); }
}
{ // a group counts as one item for the reader
  const inGroup = (n) => (spec.groups || []).find((g) => n.x > g.x && n.x < g.x + g.w && n.y > g.y && n.y < g.y + g.h);
  const units = new Set([...nodes.values()].map((n) => inGroup(n)?.id ?? `n:${n.id}`));
  if (units.size > 9) problems.push(`${units.size} items (groups count as one): general audiences follow ≤ 9; split the diagram`);
}
for (const k of ["label", "sub", "edgeLabel", "note"]) if (T[k] < T.minText) problems.push(`theme.${k} ${T[k]}px is below ${T.minText}px`);

// ---------------------------------------------------------------- render
// --grapho and --html need different logo handling: when both are asked for, render --html in a second pass
if (opt("--grapho") && opt("--html")) {
  const { execFileSync } = await import("node:child_process");
  const rest = args.filter((a, i) => a !== "--grapho" && args[i - 1] !== "--grapho");
  execFileSync(process.execPath, [new URL(import.meta.url).pathname, ...rest], { stdio: "inherit" });
  args.splice(args.indexOf("--html"), 2);
}
const MODE = opt("--grapho") ? "grapho" : "html";
const uses = new Set(); const overlay = [];
const parts = [];
let autoAt = 0; const nextAt = (v, step = 0.18) => (v ?? (autoAt += step));
const g = (at, body, anim = "fade") => parts.push(`<g data-at="${(+at).toFixed(2)}" data-anim="${anim}">${body}</g>`);
const markers = new Set();
function marker(color) {
  const id = `${String(spec.id || "d").replace(/[^a-z0-9]/gi, "")}-ar${color.replace(/[^a-z0-9]/gi, "")}`; // unique per diagram: hidden slides must not own the marker
  if (!markers.has(id)) markers.add(id);
  return { id, def: `<marker id="${id}" viewBox="0 0 12 12" refX="10" refY="6" markerWidth="11" markerHeight="11" orient="auto-start-reverse"><path d="M1,1 L10,6 L1,11" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></marker>` };
}
const markerDefs = {};

for (const grp of spec.groups || []) {
  const c = grp.color || T.accent, at = nextAt(grp.at, 0.1);
  const tagW = grp.label.length * 15 + 34;
  g(at, `<rect x="${grp.x}" y="${grp.y}" width="${grp.w}" height="${grp.h}" rx="22" fill="${c}" fill-opacity="${grp.fill ?? 0.06}" stroke="${c}" stroke-width="3" ${grp.dashed ? 'stroke-dasharray="10 8"' : ""}/>`
    + `<rect x="${grp.x + 24}" y="${grp.y + 22}" width="${tagW}" height="38" rx="6" fill="${T.paper}" stroke="${c}" stroke-width="2"/>`
    + `<text x="${grp.x + 24 + tagW / 2}" y="${grp.y + 48}" text-anchor="middle" font-family="${T.mono}" font-size="21" font-weight="700" letter-spacing="1" fill="${c}">${esc(grp.label.toUpperCase())}</text>`);
}

const nodeAt = {};
for (const [id, n] of nodes) {
  const at = nodeAt[id] = nextAt(n.at);
  const s = n.size, x = n.x - s / 2, y = n.y - s / 2;
  let body = "";
  if (n.halo) body += `<circle cx="${n.x}" cy="${n.y}" r="${s * 0.68}" fill="${n.halo === true ? T.accent : n.halo}" fill-opacity="0.12"/>`;
  if (n.ring) body += `<circle cx="${n.x}" cy="${n.y}" r="${s * 0.68}" fill="none" stroke="${n.ring}" stroke-width="4"/>`;
  body += placeRef(n.icon || "", x, y, s, at, n.label);
  const ly = n.y + s / 2 + 12 + T.label;
  if (n.label) body += `<text x="${n.x}" y="${ly}" text-anchor="middle" font-size="${T.label}" font-weight="650" fill="${n.labelColor || T.ink}">${esc(n.label)}</text>`;
  if (n.sub) body += `<text x="${n.x}" y="${ly + T.sub * 1.35}" text-anchor="middle" font-size="${T.sub}" fill="${T.muted}">${esc(n.sub)}</text>`;
  if (n.row?.length) {
    const rs = n.rowSize || 52, rw = n.row.length * rs + (n.row.length - 1) * 16;
    const ry = ly + (n.sub ? T.sub * 1.35 : 0) + 18;
    n.row.forEach((r, i) => { body += placeRef(r, n.x - rw / 2 + i * (rs + 16), ry, rs, at + 0.1 + i * 0.08, r.split(":").pop()); });
  }
  if (n.badge) body += badge(n.x + s * 0.42, n.y - s * 0.42, n.badge.n ?? n.badge, n.badge.color || T.accent);
  g(at, body, "pop");
}

function placeRef(ref, x, y, s, at, alt) {
  if (ref.startsWith("logo:")) {
    const name = ref.slice(5); uses.add(ref);
    if (MODE === "grapho") { overlay.push(`<img data-at="${(+at).toFixed(2)}" data-anim="pop" data-src="${esc(ref)}" alt="${esc(alt || name)}" style="position:absolute;left:${x}px;top:${y}px;width:${s}px;height:${s}px;object-fit:contain">`); return ""; }
    const f = logoFile(name);
    if (f) return `<image href="${fileDataUri(f)}" x="${x}" y="${y}" width="${s}" height="${s}" preserveAspectRatio="xMidYMid meet"/>`;
    problems.push(`logo ${name}: no file in --logos or assets/logos`);
    return `<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="12" fill="none" stroke="${T.soft}" stroke-dasharray="6 6"/>`;
  }
  if (ref.startsWith("file:")) return `<image href="${fileDataUri(ref.slice(5))}" x="${x}" y="${y}" width="${s}" height="${s}" preserveAspectRatio="xMidYMid meet"/>`;
  return ref ? iconSvg(ref, x, y, s) : "";
}
function badge(x, y, n, color) {
  return `<circle cx="${x}" cy="${y}" r="27" fill="${T.paper}"/><circle cx="${x}" cy="${y}" r="23" fill="${color}"/>`
    + `<text x="${x}" y="${y + 9}" text-anchor="middle" font-size="25" font-weight="750" fill="#fff">${esc(n)}</text>`;
}

for (const e of spec.edges || []) {
  const pts = route(e); if (!pts) continue;
  const c = e.color || T.arrow, m = marker(c); markerDefs[m.id] = m.def;
  const at = e.at ?? Math.max(nodeAt[e.from] ?? 0, nodeAt[e.to] ?? 0) + 0.15;
  let body = `<path d="${pathD(pts)}" fill="none" stroke="${c}" stroke-width="${e.width || 3.5}" stroke-linecap="round" ${e.dashed ? 'stroke-dasharray="12 10"' : ""} marker-end="url(#${m.id})" ${e.both ? `marker-start="url(#${m.id})"` : ""}/>`;
  const [mx, my, horiz] = longestMid(pts);
  if (e.label) {
    const tw = e.label.length * T.edgeLabel * 0.64 + 22;
    const lx = mx + (e.labelDx || 0), ly = my + (e.labelDy ?? (horiz ? (e.badge ? -44 : -24) : 0));
    const anchorLeft = !horiz && e.labelDy === undefined; // vertical segment: label to the right
    const rx = anchorLeft ? mx + (e.badge ? 40 : 18) : lx - tw / 2;
    body += `<rect x="${rx}" y="${(anchorLeft ? my : ly) - T.edgeLabel - 2}" width="${tw}" height="${T.edgeLabel + 14}" rx="4" fill="${T.paper}"/>`
      + `<text x="${rx + tw / 2}" y="${anchorLeft ? my + 3 : ly + 3}" text-anchor="middle" font-family="${T.mono}" font-size="${T.edgeLabel}" font-weight="650" letter-spacing="1" fill="${e.labelColor || c}">${esc(e.label)}</text>`;
  }
  g(at, body);
  if (e.badge) g((e.badge.at ?? at + 0.4), badge(mx, my + (horiz ? 0 : 0), e.badge.n ?? e.badge, e.badge.color || T.accent), "pop");
}

for (const nt of spec.notes || []) {
  const lines = [].concat(nt.text);
  g(nextAt(nt.at), lines.map((t, i) => `<text x="${nt.x}" y="${nt.y + i * T.note * 1.3}" text-anchor="${nt.anchor || "start"}" font-size="${T.note}" font-style="${nt.italic === false ? "normal" : "italic"}" fill="${nt.color || T.muted}">${esc(t)}</text>`).join(""));
}

if (spec.legend?.length) {
  const y = spec.legendY || H - 60; let x = spec.legendX || 80; let body = `<line x1="60" y1="${y - 44}" x2="${W - 60}" y2="${y - 44}" stroke="${T.rule}" stroke-width="2"/>`;
  for (const it of spec.legend) { body += badge(x + 22, y - 8, it.n, it.color || T.accent) + `<text x="${x + 58}" y="${y + 1}" font-size="${T.sub + 2}" font-weight="600" fill="${T.ink}">${esc(it.text)}</text>`; x += 58 + it.text.length * (T.sub + 2) * 0.56 + 48; }
  if (x > W - 40) problems.push("legend is wider than the canvas — shorten items");
  g(spec.legendAt ?? autoAt + 0.3, body);
}

const title = esc(spec.title || spec.id || "diagram"), desc = esc(spec.desc || "");
const svg = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-labelledby="${spec.id}-t ${spec.id}-d" style="position:absolute;inset:0;font-family:${T.font}">`
  + `<title id="${spec.id}-t">${title}</title><desc id="${spec.id}-d">${desc}</desc><defs>${Object.values(markerDefs).join("")}</defs>${parts.join("")}</svg>`;

// ---------------------------------------------------------------- output
if (problems.length) { console.error("CHECK:\n  • " + problems.join("\n  • ")); }
if (args.includes("--check")) process.exit(problems.length ? 1 : 0);

if (opt("--grapho")) {
  const html = `<div style="position:absolute;inset:0">${svg}${overlay.join("")}</div>`;
  fs.writeFileSync(opt("--grapho"), JSON.stringify({ html, uses: [...uses] }));
  console.log(`wrote ${opt("--grapho")} · ${nodes.size} nodes · ${(spec.edges || []).length} edges · ${uses.size} logos`);
}
if (opt("--html")) {
  const page = `<!DOCTYPE html><html lang="${spec.lang || "es"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
<style>html,body{margin:0;height:100%;background:#fff;font-family:Inter,"Segoe UI",system-ui,sans-serif}
#stage{position:absolute;left:50%;top:50%;width:${W}px;height:${H}px;transform-origin:0 0}
[data-at]{opacity:0;transition:opacity .5s ease,transform .5s cubic-bezier(.2,.8,.2,1)}
[data-at].on{opacity:1;transform:none}[data-anim=pop]:not(.on){transform:scale(.92)}
#bar{position:fixed;right:16px;bottom:14px;display:flex;gap:8px;font:600 13px system-ui}#bar button{border:1px solid #ddd;background:#fff;border-radius:8px;padding:6px 10px;cursor:pointer}
@media (prefers-reduced-motion:reduce){[data-at]{transition:none}}</style></head><body>
<div id="stage">${svg}</div><div id="bar"><button id="prev" aria-label="Paso anterior">◀</button><button id="replay">↻ Repetir</button><button id="next" aria-label="Paso siguiente">▶</button></div>
<script>
const st=document.getElementById('stage');function fit(){const s=Math.min(innerWidth/${W},innerHeight/${H});st.style.transformOrigin='50% 50%';st.style.transform='translate(-50%,-50%) scale('+s+')';}
addEventListener('resize',fit);fit();
const els=[...st.querySelectorAll('[data-at]')].sort((a,b)=>a.dataset.at-b.dataset.at);let step=els.length,timers=[];
const show=n=>{step=n;els.forEach((e,i)=>e.classList.toggle('on',i<n));};
function play(){timers.forEach(clearTimeout);show(0);if(matchMedia('(prefers-reduced-motion: reduce)').matches)return show(els.length);els.forEach((e,i)=>timers.push(setTimeout(()=>show(i+1),e.dataset.at*1000)));}
replay.onclick=play;next.onclick=()=>{timers.forEach(clearTimeout);show(Math.min(els.length,step+1));};prev.onclick=()=>{timers.forEach(clearTimeout);show(Math.max(0,step-1));};
addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key===' ')next.onclick();if(e.key==='ArrowLeft')prev.onclick();if(e.key==='r')play();});play();
</script></body></html>`;
  fs.writeFileSync(opt("--html"), page);
  console.log(`wrote ${opt("--html")}`);
}
