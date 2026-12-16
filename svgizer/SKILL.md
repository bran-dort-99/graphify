---
name: svgizer
description: Convert raster logos or icons (PNG, JPG, WebP) into clean, tightly cropped SVG files with the background removed. Use when the user says svgizer or /svgizer, asks to turn an image or logo into an SVG, or supplies raster logos for a pimp-my-deck deck or video (which reads assets/logos/<name>.svg).
---

# svgizer — raster logo → SVG

Turns a logo the user supplied into an SVG that drops straight into a deck, video or web page: background removed, trimmed to the artwork, small transparent margin.

## Rules
- Only convert files the user supplied. Never download a logo, and never redraw or recolour one.
- Default to **embed** mode: the artwork stays pixel-exact inside an SVG wrapper. Use it for gradient or 3D logos and for any brand logo, because a brand logo must not change.
- Use **trace** mode (real vector paths) only for flat-colour artwork, and only when the user wants editable paths. Tracing a gradient logo turns it into colour bands, so compare the result with the original before delivering.
- Look at every input image before converting, and at the result afterwards on a white and a dark background.

## Setup
The converter is the script at the end of this file. Save it once per session, then install what it needs:
```bash
mkdir -p ~/.svgizer   # then write the script below to ~/.svgizer/svgize.py
pip install pillow numpy opencv-python-headless vtracer   # vtracer is only needed for --mode trace
```

## Use
```bash
python3 ~/.svgizer/svgize.py <input> <output.svg> [options]
```
| option | what it does |
|---|---|
| `--crop x,y,w,h` | Pick one logo out of a sheet with several. Pixels, or fractions from 0 to 1. |
| `--holes` | Also clear enclosed background-coloured areas (a see-through gap inside the logo). Leave it off when the logo has its own white parts, such as a white letter. |
| `--tol N` | Background colour tolerance, default 18. Raise to about 24 for JPEGs with a grey fringe; lower it if pale parts of the logo disappear. |
| `--bg auto\|none\|#rrggbb` | Background colour. `auto` reads it from the image border; `none` keeps the image as is. |
| `--pad F` | Transparent margin as a fraction of the longest side, default 0.04. |
| `--max N` | Longest side in pixels for embed mode, default 1024. |
| `--mode embed\|trace` | See Rules. |
| `--title TEXT` | Accessible title stored in the SVG. |

Images that already have transparency keep it; only trimming and padding are applied.

## Workflow
1. Look at each input. Note the background colour, whether one file holds several logos, and whether the logo has white parts of its own.
2. Name outputs in short lowercase (`teams.svg`, `copilot.svg`). For pimp-my-deck, write them to `assets/logos/` beside `deck.json` or `storyboard.json`, so `"logo:teams"` resolves to `assets/logos/teams.svg`.
3. Convert, then check each result on white and on dark. A pale halo means raise `--tol`; missing pale artwork means lower it.
4. Tell the user which files were made and which options each one needed, so the conversion can be repeated.

## Examples
```bash
python3 ~/.svgizer/svgize.py teams.webp assets/logos/teams.svg
python3 ~/.svgizer/svgize.py outlook.jpeg assets/logos/outlook.svg --tol 24
# sheet with three logos: keep the right-hand one, and clear the gap inside it
python3 ~/.svgizer/svgize.py copilot-sheet.webp assets/logos/copilot.svg --crop 915,0,1003,986 --holes
python3 ~/.svgizer/svgize.py flat-icon.png icon.svg --mode trace
```

## The script (`svgize.py`)
```python
#!/usr/bin/env python3
"""svgize.py - turn a raster logo (png/jpg/webp) into a clean, tightly cropped SVG.

  embed (default)  background removed, artwork kept pixel-exact inside an SVG wrapper.
                   Use for gradient or 3D logos, and whenever the logo must not change.
  trace            real vector paths (vtracer). Use only for flat-colour artwork.

Examples
  svgize.py teams.webp teams.svg
  svgize.py sheet.webp copilot.svg --crop 0.48,0,0.52,1 --holes
  svgize.py icon.png icon.svg --mode trace
"""
import argparse, base64, io, sys
import numpy as np
from PIL import Image, ImageFilter


def parse_crop(spec, w, h):
    v = [float(x) for x in spec.split(",")]
    if len(v) != 4:
        sys.exit("--crop needs x,y,w,h")
    if all(x <= 1 for x in v):  # fractions of the image
        v = [v[0] * w, v[1] * h, v[2] * w, v[3] * h]
    x, y, cw, ch = [int(round(n)) for n in v]
    return (x, y, min(w, x + cw), min(h, y + ch))


def remove_background(im, bg, tol, holes):
    """Return an RGBA image with the flat background made transparent."""
    import cv2
    rgba = np.array(im.convert("RGBA"))
    rgb = rgba[..., :3].astype(np.int16)
    if rgba[..., 3].min() < 250:      # already has real transparency: keep it
        return Image.fromarray(rgba)
    if bg == "auto":                  # background = median colour of the border
        edge = np.concatenate([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]])
        bgc = np.median(edge, axis=0)
    else:
        bgc = np.array([int(bg.lstrip("#")[i:i + 2], 16) for i in (0, 2, 4)])
    near = (np.abs(rgb - bgc).max(axis=2) <= tol).astype(np.uint8)
    if holes:                         # every background-coloured area goes
        mask = near
    else:                             # only areas connected to the border go
        n, labels = cv2.connectedComponents(near, connectivity=4)
        border = np.unique(np.concatenate(
            [labels[0], labels[-1], labels[:, 0], labels[:, -1]]))
        mask = (np.isin(labels, border[border != 0]) & (near == 1)).astype(np.uint8)
    alpha = Image.fromarray(((1 - mask) * 255).astype(np.uint8))
    # shave the 1px fringe of background colour, then soften the edge
    alpha = alpha.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.7))
    rgba[..., 3] = np.array(alpha)
    return Image.fromarray(rgba)


def trim(im, pad):
    box = im.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox()
    if not box:
        sys.exit("nothing left after background removal - lower --tol")
    im = im.crop(box)
    p = int(round(max(im.size) * pad))
    out = Image.new("RGBA", (im.width + 2 * p, im.height + 2 * p), (0, 0, 0, 0))
    out.paste(im, (p, p))
    return out


def to_embed_svg(im, title):
    buf = io.BytesIO()
    im.save(buf, "PNG", optimize=True)
    b64 = base64.b64encode(buf.getvalue()).decode()
    w, h = im.size
    return (f'<svg xmlns="http://www.w3.org/2000/svg" '
            f'viewBox="0 0 {w} {h}" width="{w}" height="{h}" role="img">'
            f'<title>{title}</title>'
            f'<image width="{w}" height="{h}" href="data:image/png;base64,{b64}"/></svg>\n')


def to_trace_svg(im, title):
    import vtracer, tempfile, os, re
    with tempfile.TemporaryDirectory() as d:
        src, dst = os.path.join(d, "in.png"), os.path.join(d, "out.svg")
        im.save(src)
        vtracer.convert_image_to_svg_py(src, dst, colormode="color", hierarchical="stacked",
                                        mode="spline", filter_speckle=4, color_precision=7,
                                        layer_difference=12, corner_threshold=60,
                                        length_threshold=4.0, splice_threshold=45,
                                        path_precision=2)
        svg = open(dst).read()
    w, h = im.size
    svg = re.sub(r"<svg[^>]*>", f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" '
                 f'width="{w}" height="{h}" role="img"><title>{title}</title>', svg, count=1)
    return svg


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("src"); ap.add_argument("dst")
    ap.add_argument("--mode", choices=["embed", "trace"], default="embed")
    ap.add_argument("--crop", help="x,y,w,h in pixels, or fractions 0-1, to pick one logo from a sheet")
    ap.add_argument("--bg", default="auto", help="auto | none | #rrggbb")
    ap.add_argument("--tol", type=int, default=18, help="background colour tolerance (0-255)")
    ap.add_argument("--holes", action="store_true", help="also clear enclosed background-coloured areas")
    ap.add_argument("--pad", type=float, default=0.04, help="transparent margin, fraction of the longest side")
    ap.add_argument("--max", type=int, default=1024, help="longest side in pixels (embed mode)")
    ap.add_argument("--title", default=None)
    a = ap.parse_args()

    im = Image.open(a.src).convert("RGBA")
    if a.crop:
        im = im.crop(parse_crop(a.crop, *im.size))
    if a.bg != "none":
        im = remove_background(im, a.bg, a.tol, a.holes)
    im = trim(im, a.pad)
    if a.mode == "embed" and max(im.size) > a.max:
        s = a.max / max(im.size)
        im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    title = a.title or a.dst.rsplit("/", 1)[-1].rsplit(".", 1)[0]
    svg = to_embed_svg(im, title) if a.mode == "embed" else to_trace_svg(im, title)
    open(a.dst, "w").write(svg)
    print(f"{a.dst}  {im.width}x{im.height}  {a.mode}  {len(svg) // 1024} KB")


if __name__ == "__main__":
    main()
```
