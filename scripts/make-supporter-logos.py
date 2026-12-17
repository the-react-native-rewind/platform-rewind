#!/usr/bin/env python3
"""
Turns the sponsors' real logos into small green pixel logos for the Mothership terminal.

Each logo is read as a silhouette (its alpha, or its brightness if it has none), fitted into a
BOX of source pixels, thresholded to a few levels, and saved as a PNG that the page draws with
hard pixel edges at whole-number scale. Run it again after changing a source:

  python3 scripts/make-supporter-logos.py <folder with the source logos>

The sources are the light-on-dark ("-dark") logos from the-react-native-rewind repo
(public/sponsours, public/partners) and the-agentic-rewind repo (public/sponsors).
"""
import sys
from pathlib import Path
from PIL import Image

BOX_W, BOX_H = 96, 22
GREEN = (141, 255, 171)
DIM = (47, 191, 96)

SOURCES = {
    "codemagic": "codemagic-dark.png",
    "revenuecat": "revenuecat-dark.png",
    "bitrise": "bitrise-dark.png",
    "maestro": "maestro-dark.png",
    "amazon-developer": "amazon-developers-dark.png",
    "reactvision": "reactvision-dark.png",
    "ai-coding-summit": "ai-coding-summit-dark.png",
    "agent-conf": "agent-conf.png",
}


def silhouette(im: Image.Image) -> Image.Image:
    im = im.convert("RGBA")
    alpha = im.getchannel("A")
    lo, hi = alpha.getextrema()
    if lo == hi:  # no transparency: use brightness instead
        return im.convert("L")
    return alpha


def main(folder: Path, out: Path):
    out.mkdir(parents=True, exist_ok=True)
    for name, file in SOURCES.items():
        src = silhouette(Image.open(folder / file))
        box = src.getbbox()
        if box:
            src = src.crop(box)
        scale = min(BOX_W / src.width, BOX_H / src.height)
        size = (max(1, round(src.width * scale)), max(1, round(src.height * scale)))
        small = src.resize(size, Image.LANCZOS)
        px = Image.new("RGBA", size, (0, 0, 0, 0))
        for y in range(size[1]):
            for x in range(size[0]):
                v = small.getpixel((x, y))
                if v >= 150:
                    px.putpixel((x, y), (*GREEN, 255))
                elif v >= 70:
                    px.putpixel((x, y), (*DIM, 255))
        px.save(out / f"{name}.png", optimize=True)
        print(name, size)


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(__file__).resolve().parent.parent / "public" / "supporters")
