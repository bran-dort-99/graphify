---
name: pimp-my-deck
description: Pimp My Deck creates launch-style product videos (storyboard → browser slideshow → MP4) and interactive web presentations whose elements animate on hover (deck.json → deck.html → PDF), in one clean launch-reel look, with logo gathering and a mandatory internal-use legend. Use for launch videos, teasers, announcement reels, animated/hover decks, web presentations, or "a deck like the video".
---

# Pimp My Deck — launch videos + interactive hover decks

One engine, two outputs, same look (white, thin draw-on icons, word-by-word blur-rise text, soft tinted cards, one accent):

| mode | you write | build | result |
|---|---|---|---|
| **video** | `storyboard.json` | `build.mjs` → `export.mjs` | `video.html` (timed slideshow) + MP4 |
| **deck** | `deck.json` | `build-deck.mjs` (→ `deck-pdf.mjs`) | `deck.html`: interactive slides, every element animates in and reacts to hover; optional PDF |

**Pick the mode from the request.** "video / reel / teaser / MP4" → video. "presentation / deck / slides / hover / interactive" → deck. "both" → write the deck first, then reuse its `scene` blocks in a storyboard. If the user types `/pimp-my-deck deck …` or `/pimp-my-deck video …`, that decides it.

**Explaining tech to non-specialists?** Use the `tech-outreach` skill (`tech-outreach/` in this repo) to make icon-first diagrams, then embed them here as `scene` slides of type `html`.

## 0. Setup
The engine is `package.json`, `templates/{player,deck}.html`, `scripts/*.mjs` and `references/protected-brands.json`, shipped in **pimp-my-deck-skill.zip**. Call the folder that holds them `$LV`.
- If those files sit beside this SKILL.md, `$LV` is this folder.
- Otherwise find `pimp-my-deck-skill.zip` (or the older `launch-video-skill.zip`) in the conversation uploads or the user's connected folders and unzip it to `~/.pimp-my-deck` (= `$LV`).
- If it is not found, or the unzipped copy has no `scripts/build-deck.mjs`, ask the user to attach the current `pimp-my-deck-skill.zip`. Never re-invent the engine from memory.
```bash
cd $LV && npm i      # Lucide icons (ISC), Inter (OFL), open-source logo packs (CC0 artwork)
# Playwright + Chromium are needed for stills/MP4/PDF; ffmpeg for MP4. Install only if missing:
#   npm i -g playwright && npx playwright install chromium
```

## 1. Logos and the legend (applies to BOTH modes — follow exactly)
1. **Reference logos by name**: write the string `"logo:<name>"` wherever a logo goes (`"logo:slack"`, `"logo:teams"`). Never paste SVG, never draw or approximate a logo yourself, never search the web for logo files.
2. **The build resolves each name** in this order:
   - a file the user supplied at `assets/logos/<name>.svg|png|webp|jpg` next to the JSON (always wins);
   - if the name is **proprietary** (listed in `$LV/references/protected-brands.json`; Microsoft and its products by default) it is **never fetched** and is reported missing;
   - otherwise the open-source packs (Iconify `logos` set, then Simple Icons). The file is copied to `assets/logos/` and recorded in `CREDITS.json`;
   - not found → reported missing.
3. **Missing logos → go back to the user. This is mandatory.** The build prints a `MISSING LOGOS` block and writes `MISSING_LOGOS.md`; a dashed "logo needed" placeholder is shown meanwhile. In your reply, **list every missing logo, the exact filename to save it as, and where to get the official file**, and ask the user to attach them. Deliver the draft with placeholders so they can review, and say plainly that it is not final. When the files arrive, put them in `assets/logos/`, rebuild, and confirm the block is gone. Use `--strict` to make the build fail while logos are missing (for final builds).
4. To treat more brands as proprietary, add an owner to `protected-brands.json`.
5. **Logos are never altered or animated.** They are plain images; only their container (tile/card) lifts or glows on hover. Do not recolour, crop, rotate, or draw them on.
6. **The legend is always on.** Every slide and every video frame carries it; it cannot be switched off.
   - Default text: `Internal · Educational use only`, plus ` · Not affiliated with or endorsed by <Owner>` for every proprietary owner detected and every name in `meta.notAffiliatedWith`.
   - For Microsoft-related work always set `"notAffiliatedWith": ["Microsoft"]`, giving exactly: **Internal · Educational use only · Not affiliated with or endorsed by Microsoft**.
   - `meta.legend` (deck) / `meta.watermark` (video) overrides the wording only.
   - Decks with a proprietary owner automatically get a closing disclaimer slide.
7. Remind the user once per project: the legend lowers the risk of implied endorsement but does not grant trademark rights; the file must stay internal.

## 2. Deck mode (interactive hover presentation)
### Workflow
1. **Brief**: audience, slide count (default 8–12), how it is presented (self-serve with a mouse / live with a clicker). One question at most.
2. **Write `deck.json`** (schema below; example in `$LV/examples/deck/deck.json`). One idea per slide; titles ≤ 60 characters; ≤ 4 cards per row, ≤ 4 bullets, ≤ 6 bars.
3. **Build**: `node $LV/scripts/build-deck.mjs deck.json deck.html`. Fix errors and read the warnings.
4. **Handle missing logos** as in §1.3.
5. **QA**: `node $LV/scripts/deck-stills.mjs deck.html stills --hover` writes each slide's final state plus its first hover state, and prints `OVERFLOW` lines for content outside the frame. Look at the JPEGs; fix and rebuild.
6. **Deliver** `deck.html` (single self-contained file; opens in any browser, works offline). Optional static PDF: `node $LV/scripts/deck-pdf.mjs deck.html deck.pdf`. Tell the user the keys.

### How hover works (tell the user)
- Every element animates in when its slide opens, and **replays or reacts when hovered**. Keyboard focus (Tab) and tapping on touch screens trigger the same animation, so nothing depends on a mouse.
- Keys: `←/→` slides · **`H`** play the next element's hover animation (for clickers) · **`A`** auto-demo all hovers on each slide · `R` replay slide · `O` index · `N` notes · `B` static (no motion) · `F` fullscreen · `?` help. URL: `#/5` opens slide 5, `?autodemo`, `?static`.
- Hover adds delight; it never hides information. Card `detail` text is also shown in static mode and in the PDF.
- `prefers-reduced-motion` is respected.

### deck.json
```jsonc
{ "meta":  { "title": "…", "notAffiliatedWith": ["Microsoft"], "autoDemo": false, "legend": "optional override" },
  "brand": { "productName": "X", "accent": "#5b5fe8", "accent2": "#e0559b", "tint": "#d8dbf1", "font": "Inter Variable", "fontFiles": [], "cornerLogo": "logo:name" },
  "slides": [ { "id": "unique", "layout": "<layout>", "kicker": "small accent label", "title": "…", "sub": "…",
               "notes": "speaker notes", "footnote": "small centred note", "bg": "white|soft|tint|aura|#hex", …layout fields } ] }
```
`brand.cornerLogo` (deck only) puts one logo, unaltered, in the top-right corner of every slide; use it for the presenter's own organisation.

| layout | fields | enter → hover |
|---|---|---|
| `title` | `title, sub, kicker, icon` or `logo`, `size` | words blur-rise, icon draws → words replay, icon redraws |
| `statement` | `lines[]` (last line is emphasised) | words → hovered line lights up, others dim |
| `cards` | `cards:[{icon or logo, title, text, detail, stat:{value,prefix,suffix,decimals}}]`, `columns` | staggered rise → lift, 3D tilt, pointer spotlight, icon redraw, `detail` reveal, stat recount |
| `split` | `bullets:[{icon,title,text}]`, `visual:{scene \| image \| stat, width}`, `flip` | bullets rise, visual pops → bullet nudge + icon redraw; scene replays |
| `scene` | `scene:{type,duration,bg,camera,data}` — any **video scene** (§4) | plays on enter → **replays on hover** |
| `chart` | `bars:[{label,value}]`, `unit`, `prefix`, `highlight` (index) | bars grow → chart regrows; hovered bar pulses and its value pops |
| `stats` | `stats:[{value,prefix,suffix,decimals,label,icon}]` (2–4) | count-up → recount + lift |
| `timeline` | `steps:[{icon,title,text}]` (3–5) | staggered → progress line fills to the hovered step |
| `logos` | `logos:[{logo:"logo:name", label}]`, `columns` | staggered → tile lifts (logo itself untouched) |
| `end` | `title, sub, cta, icon` or `logo` | words, CTA → CTA lifts |
| `disclaimer` | `title, text` (auto-added for proprietary owners) | fade |

**Embedding video scenes** (`scene` layout, or `split.visual.scene`): the scene world is always 1920×1080 and is scaled into its box, so use `camera` zoom 1.4–2 to keep text readable (`{"t":0,"zoom":1.8,"y":400}`). All video scene types work: `ui` (window, camera, cursor clicks), `chat`, `thread`, `toast`, `wheel`, `carousel`, `stat`, `lines`, `title`.

## 3. Video mode
### Workflow
1. **Brief**: product, one-line promise, 3–5 capability beats, proof point, CTA, length (default 45–75 s), aspect ratio. If given a reference video, extract ~1 frame/s (`ffmpeg -i ref.mp4 -vf fps=1,scale=480:-1,tile=4x4 sheet_%d.jpg`) and study the sheets.
2. **Write `storyboard.json`** (example: `$LV/examples/demo/storyboard.json`). Arc: hook → reveal → 3–6 product vignettes → pillars → proof → CTA → logo. One idea per scene, ≤ 9 words per line, scenes 2.5–7 s. Alternate quiet type scenes with dense UI scenes. Every UI scene needs camera motion.
3. **Build**: `node $LV/scripts/build.mjs storyboard.json video.html`. Handle missing logos as in §1.3.
4. **Stills before any full render**: `node $LV/scripts/stills.mjs video.html stills [t1 t2 …]` (default: 70 % of each scene). Check framing, clipping, text size; also check transitions at scene start + 0.3 s.
5. **Preview** `video.html`: Space, ←/→, `,` `.` frame-step, R, F; `?t=12.5`, `?scene=4`, `?autoplay=1`.
6. **Export**: `node $LV/scripts/export.mjs video.html out.mp4 [--workers 4] [--audio bed.mp3] [--scale 2] [--only 7]`. One H.264 file per scene, joined with `-c copy`; `--only` re-renders single scenes.
7. Deliver the MP4 and `video.html`.

### storyboard.json
```jsonc
{ "meta":  { "title": "…", "width": 1920, "height": 1080, "fps": 30, "notAffiliatedWith": ["Microsoft"], "music": "assets/bed.mp3", "motionBlur": false },
  "brand": { …same as deck… },
  "scenes": [ { "id": "name", "type": "title|lines|ui|chat|thread|toast|wheel|carousel|stat|logo|html", "duration": 3.5,
      "transition": "cut|fade|blur|push-up|push-left|zoom-through|zoom-out|wipe|iris",   // or {"type":"blur","dur":0.5}
      "bg": "white|tint|soft|dark|aura|#hex", "footnote": "…",
      "camera": [ {"t":0,"focus":"elementId","zoom":2.2,"ox":0,"oy":0,"rx":0,"ry":-6,"ease":"inOutQuint"} ],
      "data": { } } ] }
```
**Determinism:** scenes animate only through the engine's time functions; never use CSS animations, timers or unseeded randomness in `html` scenes.

## 4. Scene catalog (video scenes; also usable inside decks)
| type | what it does | key `data` fields |
|---|---|---|
| `title` | centred text, word reveal, draw-on icon, sub line | `text` (use ` \| ` for a pause), `size(56), icon, iconAt, sub, drift` |
| `lines` | stacked lines; older lines dim, block re-centres | `lines[], size(40), align, left, every(1.4)` |
| `ui` | window mockup; camera focuses ids; cursor clicks | `window:{chrome:browser/card/none,url,tab,width,height,sidebar,padding,gap}, children[], cursor[]` |
| `chat` | user bubble, "Working on it" loader, streamed reply | `messages:[{from:user/agent,text,at,think,stream}], width(~1000), top` |
| `thread` | team-chat channel with authors, attachments, mentions | `title, tabs[], messages:[{author,time,avatar,text,attachment,mine,system,at}], width` |
| `toast` | notification springs in, optional click | `app,title,body,reply,color,at,cursor` |
| `wheel` | 3D picker drum stepping through items | `items:[{icon,label}], size, x, every` |
| `carousel` | persona/feature cards drift past | `cards:[{name,role,color}], cardW, cardH, speed` |
| `stat` | number count-up + label | `value, decimals, prefix, suffix, label` |
| `logo` | end card: `src:"logo:name"` or file, wordmark `text`, draw-on `icon`, `sub` | `src,height,text,size,icon,sub` |
| `html` | escape hatch: raw HTML with `data-at`, `data-anim=rise/fade/pop/wipe/draw`, `data-id` | `html,cursor` |
| `html` motion | inside an `html` scene: `data-at="0" data-anim="keys" data-keys="[[t,x,y,scale,opacity],…]"` moves an element between keyframes (pixels from its own position; `data-ease` optional). `<img data-src="logo:name">` shows a logo; list each one in `data.uses` (`["logo:name"]`) so the build embeds it. Move, resize or fade logos only; never rotate, recolour or stretch them. | `html, uses` |

**ui components** (each takes `id` and `at`): `header{title,icons[]}` · `tabs{items:[{icon,label}],active,steps:[{at,index}]}` · `action{icon,label}` · `profile{title,avatar:{colors[a,b]},button:{label,enableAt}}` · `row{icon,label,value,valueIcons[]}` · `section{title}` · `item{icon,label}` · `button{label,size:xl/md}` · `input{placeholder,text,typeAt}` · `chips{items[]}` · `text{text,size,muted}` · `divider` · `spacer{h}` · `stack{dir,gap,children}`.
**Camera:** missing fields inherit from the previous keyframe; `focus` centres an element id (`window`, `title`, `toast`, any component `id`, `<tabsId>.<index>`); `x/y` are world coordinates (1920×1080); zoom interpolates geometrically.
**Cursor:** `[{t, x,y | to:id, ox, oy, move, click:true, size, fadeIn}]`.
**Text markup:** `**bold**`, `@Name` mention colour. **Icons:** any Lucide name (lucide.dev/icons). **Easings:** `linear outQuad outCubic outQuart outExpo inCubic inExpo inOutCubic inOutQuint inOutExpo spring softSpring backOut`.

## 5. Style recipe
- Light background; `tint` only behind floating UI. Near-black ink, grey secondary text, one accent plus a two-colour gradient.
- Motion: words rise 14 px with blur at ~50–80 ms stagger; hover feedback 150–200 ms; replays 400–900 ms, once per hover.
- Video transitions 0.4–0.7 s: `blur` default, `zoom-through`, `push-up`, `iris`/`zoom-out`, `cut` on beats.
- Camera: tight (zoom 2–2.6), hold 1 s, pull out (`inOutQuint`), push into the next element; ±5° `ry` tilt on hero UI.
- Deck rhythm: title → statement → cards → split+scene → scene → timeline → chart/stats → logos → end.

## 6. Troubleshooting
- **Element off-centre when focused:** focus a smaller component or add `ox`.
- **Text too small in an embedded scene:** raise the scene camera `zoom`.
- **OVERFLOW in deck QA:** shorten text, reduce cards per row, or split the slide.
- **Logo shows "logo needed":** see `MISSING_LOGOS.md`; ask the user for the file.
- **"Executable doesn't exist" from Playwright:** a second Playwright version is installed; remove the local one or run `npx playwright install chromium`.
- **Fonts differ between preview and export:** add `brand.fontFiles`.
