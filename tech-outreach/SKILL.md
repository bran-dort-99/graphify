---
name: tech-outreach
description: Make technology understandable for general audiences and tech advocates with icon-first diagrams (big colour icons, short labels, numbered badges, step-by-step reveal), plain-language explainers and embeds for pimp-my-deck decks and videos. Use for talks, meetups, workshops, posts or one-pagers that explain AI, security or software to non-specialists, or when the user says tech-outreach or /tech-outreach.
---

# tech-outreach: technology people can follow

The goal is a picture that a non-specialist understands in about 10 seconds, and that an advocate can present without apologising for the jargon. The default output is an **icon-first diagram**: large colour icons with a short label underneath (the style of a cloud architecture slide, minus the boxes), arrows that say what moves, and numbered badges for the ideas you want remembered.

Use something else when:
- the audience is engineers who need every component: use a full architecture diagram tool (Archify, or diagram-design rules by hand);
- the deliverable is a produced video with titles and music: use pimp-my-deck video mode (or HyperFrames) and embed these diagrams as scenes.

## 1. Audience first: plain-language rules
Read `references/plain-language.md` before writing labels. In short:
- **One idea per visual.** If the title needs "and", split it.
- **≤ 9 items** a reader must hold (a group of icons counts as one item).
- **Labels ≤ 4 words**, everyday nouns ("Tu trabajo", not "Downstream consumers"). The sub-line (≤ 5 words) says what it means for the person.
- **Put a human in the picture** ("Tú", a team, a family). People follow a story, not a topology.
- **Edges say what moves or what goes wrong** ("LO QUE PEGAS", "FUGA DE DATOS"), in caps, ≤ 3 words.
- **Numbers carry context** (who measured, when, compared to what). Projections are labelled as projections.
- **Real cases with a lesson**, never fear without an action. Close with what to do.
- **Write in the audience's language.** Keep product names as they are.

## 2. Visual vocabulary
| Element | Use for | Spec |
|---|---|---|
| Colour icon | things and actions | `"icon": "fc:<name>"` (Fluent Color, the cloud-diagram look) or `"fe:<name>"` (Fluent Emoji Flat: people, objects) |
| Person emoji | the human in the story | `fe:office-worker`, `fe:busts-in-silhouette`, `fe:ninja` (attacker), `fe:police-officer` |
| Brand logo | a named product or company | `"logo:<name>"`, never recoloured, cropped or animated (only its container moves) |
| Logo row | "examples of this" under a node | `"row": ["logo:openai","logo:claude"]` |
| Halo / ring | the focal node (max 2 per diagram) | `"halo": "#e23d4f"` / `"ring": "#f28c28"` |
| Badge | numbered idea the audience should remember | `"badge": {"n": 1, "color": "#e23d4f"}` on a node or edge |
| Group | a zone or permission level | `groups[]` with a tag label (CAPS) |
| Dashed red edge | attack or untrusted input | `"dashed": true, "color": "#e23d4f"` |
| Green / orange / red | safe / needs approval / irreversible | never the only signal: always pair the colour with a word |

Find icon names with: `node -e "console.log(Object.keys(require('@iconify-json/fluent-color/icons.json').icons).filter(n=>n.includes('shield')))"` (run inside the skill folder; swap `fluent-emoji-flat` for emoji). Useful picks: `fc:bot-sparkle-24` (AI assistant or agent), `fc:puzzle-piece-48` (skills), `logo:modelcontextprotocol` (MCP), `fe:electric-plug` (plugins), `fc:mail-48`, `fc:document-text-48`, `fc:shield-checkmark-48`, `fc:lock-closed-48`, `fe:raised-hand` (human approval), `fe:wastebasket`, `fe:money-with-wings`, `fc:send-48`, `fe:key`, `fe:stop-sign`, `fe:telephone-receiver`, `fe:eyes`.

## 3. Pick a pattern
| The message is… | Pattern | How |
|---|---|---|
| how something flows, and where it breaks | **flow map with badges** | iconflow: main row of 3–4 nodes at y≈540, satellites above (y≈150) and below (y≈930), badges on the edges |
| who may do what | **zones** | iconflow groups: "solo lectura" (green), "irreversible" (red), an approval node (orange ring) at the border |
| what to do when… | **decision path** | iconflow: steps left→right at y≈330, key/question node with a ring, SÍ continues right, NO drops down |
| the top cases / the landscape | **hub** | pimp-my-deck html scene (centre node + 4–6 cards with logos) |
| it happened before | **timeline** | pimp-my-deck or hand SVG; logos inside each card |
| which tool for which data | **matrix** | pimp-my-deck html scene table: rows = tool types with logos, columns = sensitivity levels |
| controls that build on each other | **layers** | stacked bands, base at the bottom, one case per layer |

## 4. Workflow
1. **Brief** in one sentence per visual: audience, the one idea, the action you want.
2. **Write the spec** (`examples/*.json` are complete references). The canvas is 1920×1080; place nodes on a 40 px grid. Leave ≥ 160 px between node centres in a row and keep notes in the bottom band (y ≥ 940).
3. **Check:** `node scripts/iconflow.mjs spec.json --check`. It reports overlaps, items outside the canvas, labels over 4 words, more than 9 items and text under 20 px. Fix every line.
4. **Render:**
   - pimp-my-deck deck or video: `node scripts/iconflow.mjs spec.json --deck out.json`, then put the file's `html` and `uses` into a slide: `{"layout":"scene","bare":true,"title":"…","scene":{"type":"html","duration":3.4,"data":{"html":…,"uses":[…]}}}`. pimp-my-deck resolves the `logo:` names (asks the user for missing ones) and replays the reveal on hover.
   - standalone page: `node scripts/iconflow.mjs spec.json --html out.html --logos path/to/logos`. It works offline, with ◀ ▶ step keys, replay and reduced motion.
5. **Look at it.** Screenshot the result (pimp-my-deck: `deck-stills.mjs`; standalone: open the page). Check that arrows have heads, labels don't touch lines, and logos appear.
6. **Speaker notes:** the case, the number with its source, the lesson, in that order.

## 5. Spec reference
```jsonc
{ "id": "riesgos", "lang": "es", "title": "…", "desc": "one-sentence alt text",
  "theme": { "accent": "#e23d4f", "label": 28, "sub": 21 },           // optional
  "groups": [ { "id": "ro", "label": "Solo lectura", "x": 1060, "y": 60, "w": 780, "h": 330, "color": "#2e9e4f", "dashed": false } ],
  "nodes":  [ { "id": "ai", "icon": "fc:bot-sparkle-24", "label": "Asistente de IA", "sub": "chat o agente",
                "x": 960, "y": 540, "size": 170, "halo": "#e23d4f", "row": ["logo:openai"], "rowSize": 50, "badge": 1, "at": 0.2 } ],
  "edges":  [ { "from": "you", "to": "ai", "label": "FUGA DE DATOS", "badge": {"n":1,"color":"#e23d4f"},
                "sides": ["right","left"], "via": [[x,y]], "fromPoint": [x,y], "toPoint": [x,y], "dashed": false, "color": "#6b6f7b", "at": 0.9 } ],
  "notes":  [ { "x": 120, "y": 980, "text": ["line 1", "line 2"], "at": 2 } ],
  "legend": [ { "n": 1, "text": "Fuga de datos", "color": "#e23d4f" } ] }
```
- `at` is the reveal time in seconds. Omit it and items appear in order; edges wait for both ends.
- Edges are orthogonal with rounded corners. `sides` picks the ports, `via` adds bends, `fromPoint`/`toPoint` land on a group border.
- Icons are inlined from the MIT Iconify packs, with unique ids per instance. Arrow markers are namespaced by `id`, so several diagrams can share one HTML document (pimp-my-deck decks hide inactive slides, and shared marker ids lose their heads).

## 6. Setup
```bash
cd <this skill folder> && npm i      # @iconify-json/fluent-color + fluent-emoji-flat (MIT), offline afterwards
```
Needs Node 18+. Screenshots need Playwright (`npm i -g playwright && npx playwright install chromium`).

## 7. Before installing someone else's skill
Run this check and tell the user what you found before they approve anything:
- **License** (MIT, Apache-2.0 or other; custom licenses can require payment above a team size).
- **Scripts:** grep for network calls (`fetch(`, `curl`, `wget`, `api.github`), process spawning and auto-reporting or telemetry. Never run a reporting script without asking.
- **Runtime downloads:** CDN scripts or fonts, or "pull the latest skills" steps. Bundle libraries locally instead.
- **Size and scope:** a 200 MB repo for one diagram is a cost, not a feature.
- **Watermarks** or branding the skill adds to outputs.

## 8. Credits
Design rules draw on *diagram-design* (Cathryn Lavery: orthogonal connectors, labels on masks, few accents). The checked JSON spec idea comes from *Archify*, the step-through from *SeeCode*, and logo handling and the legend from *pimp-my-deck*. Icons: Microsoft Fluent UI System Icons (Color) and Fluent Emoji, MIT, via Iconify. Logos belong to their owners: show them unaltered, with a "fines educativos / not affiliated" legend.
