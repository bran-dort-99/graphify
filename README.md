# pimp-my-deck

Agent skills that turn an idea into **diagrams, interactive presentations and short videos**. You describe it, the agent writes a small JSON spec, and a script renders it.

![One idea becomes diagrams, hover decks and launch videos](docs/hero.gif)

| Skill | You get | Folder |
|---|---|---|
| **tech-outreach** | Icon-first diagrams with step-by-step reveal, for non-specialist audiences | [`tech-outreach/`](tech-outreach/) |
| **pimp-my-deck** (deck) | A self-contained HTML presentation that reacts to hover, with optional PDF | [`pimp-my-deck/`](pimp-my-deck/) |
| **pimp-my-deck** (video) | A storyboard rendered to a browser slideshow and MP4 | [`pimp-my-deck/`](pimp-my-deck/) |
| **svgizer** | Raster logos turned into trimmed SVGs with no background | [`svgizer/`](svgizer/) |

## Diagrams anyone can follow

Big colour icons, short labels, and arrows that say what happens. Example: what to do when someone urgently asks for money or data (in Spanish).

![Decision path: pause, call back, check the code word, then approve or report](docs/diagram-decision.png)

Output: a standalone offline HTML page with replay and step controls, or a scene inside a pimp-my-deck deck or video.

## Interactive decks

Title, cards, chat mockups, timelines, charts and stats. Elements animate in and replay on hover.

![Four slides: feature cards, a chat demo, a bar chart and key stats](docs/deck.jpg)

## Launch videos

Camera moves, UI mockups, chat and team threads, exported to MP4.

![Excerpt from the demo video](docs/video.gif)

## Logo cleanup

![A logo before and after svgizer](docs/svgizer.png)

*Relay is a fictional product. Figures shown in the demos are illustrative.*

## Quick start

Needs Node 18+. Screenshots, PDF and MP4 also need Playwright, and MP4 needs ffmpeg.

```bash
git clone https://github.com/bran-dort-99/pimp-my-deck && cd pimp-my-deck
npm i -g playwright && npx playwright install chromium

# Diagram
(cd tech-outreach && npm i)
node tech-outreach/scripts/iconflow.mjs tech-outreach/examples/protocolo.json --html out/diagram.html

# Deck and video
(cd pimp-my-deck && npm i)
node pimp-my-deck/scripts/build-deck.mjs pimp-my-deck/examples/deck/deck.json out/deck.html
node pimp-my-deck/scripts/build.mjs pimp-my-deck/examples/demo/storyboard.json out/video.html
node pimp-my-deck/scripts/export.mjs out/video.html out/video.mp4
```

The deck example includes Microsoft product names on purpose: their logos are never fetched, so it shows "logo needed" placeholders until you supply the files.

**Use as agent skills:** copy `tech-outreach/`, `pimp-my-deck/` or `svgizer/` into your agent's skills folder (for Claude Code, `~/.claude/skills/`).

## Logos and licences

- Code: [MIT](LICENSE).
- Icons: Lucide (ISC), Fluent Color and Fluent Emoji (MIT).
- Brand logos belong to their owners. Show them unaltered; a licence on the artwork does not grant trademark rights.
- pimp-my-deck stamps every slide and frame with an "Internal · Educational use only" legend by default. Change the wording with `meta.legend` (deck) or `meta.watermark` (video).
