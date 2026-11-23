#!/usr/bin/env python3
"""Prépare le logo transparent et les favicons.

Exemple :
    python scripts/prepare_logo.py --input ../logo-original.png --output-dir public

Le détourage utilise un flood-fill depuis les bords de l'image, afin de ne pas
supprimer les zones claires à l'intérieur du blason. La tolérance est réglable.
"""

from __future__ import annotations

import argparse
from collections import deque
from pathlib import Path

from PIL import Image, ImageFilter


def couleur_proche(c1, c2, tolerance: int) -> bool:
    return all(abs(a - b) <= tolerance for a, b in zip(c1[:3], c2[:3]))


def fond_estime(im: Image.Image) -> tuple[int, int, int]:
    """Estime la couleur de fond depuis les pixels des quatre bords."""
    pixels = []
    w, h = im.size
    for x in range(w):
        pixels.extend([im.getpixel((x, 0)), im.getpixel((x, h - 1))])
    for y in range(h):
        pixels.extend([im.getpixel((0, y)), im.getpixel((w - 1, y))])
    rgb = [p[:3] for p in pixels if len(p) >= 3]
    return tuple(sorted(v[i] for v in rgb)[len(rgb) // 2] for i in range(3))


def retirer_fond(im: Image.Image, tolerance: int) -> Image.Image:
    """Rend transparent le fond blanc/connecté aux bords, sans toucher l'intérieur."""
    if im.mode != "RGBA":
        im = im.convert("RGBA")

    w, h = im.size
    pixels = im.load()
    fond = fond_estime(im)
    visited = bytearray(w * h)
    queue = deque()

    def index(x: int, y: int) -> int:
        return y * w + x

    def seed(x: int, y: int) -> None:
        idx = index(x, y)
        if not visited[idx] and couleur_proche(pixels[x, y], fond, tolerance):
            visited[idx] = 1
            queue.append((x, y))

    for x in range(w):
        seed(x, 0)
        seed(x, h - 1)
    for y in range(h):
        seed(0, y)
        seed(w - 1, y)

    while queue:
        x, y = queue.popleft()
        r, g, b, _ = pixels[x, y]
        pixels[x, y] = (r, g, b, 0)
        for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
            if 0 <= nx < w and 0 <= ny < h:
                idx = index(nx, ny)
                if not visited[idx] and couleur_proche(pixels[nx, ny], fond, tolerance):
                    visited[idx] = 1
                    queue.append((nx, ny))

    # Adoucit légèrement le contour après le flood-fill.
    alpha = im.getchannel("A").filter(ImageFilter.GaussianBlur(radius=0.6))
    im.putalpha(alpha)
    return im


def rogner_vers_contenu(im: Image.Image, marge: int = 8) -> Image.Image:
    alpha = im.getchannel("A").point(lambda a: 255 if a > 10 else 0)
    bbox = alpha.getbbox()
    if not bbox:
        raise ValueError("L'image ne contient aucun pixel visible après détourage.")
    x1, y1, x2, y2 = bbox
    x1, y1 = max(0, x1 - marge), max(0, y1 - marge)
    x2, y2 = min(im.width, x2 + marge), min(im.height, y2 + marge)
    return im.crop((x1, y1, x2, y2))


def logo_carre(im: Image.Image, taille: int = 512) -> Image.Image:
    crop = rogner_vers_contenu(im)
    echelle = min(taille / crop.width, taille / crop.height)
    nouvelle_taille = (max(1, round(crop.width * echelle)), max(1, round(crop.height * echelle)))
    redimensionne = crop.resize(nouvelle_taille, Image.Resampling.LANCZOS)
    canevas = Image.new("RGBA", (taille, taille), (0, 0, 0, 0))
    canevas.paste(redimensionne, ((taille - nouvelle_taille[0]) // 2, (taille - nouvelle_taille[1]) // 2), redimensionne)
    return canevas


def redimensionner_logo(im: Image.Image, taille_max: int) -> Image.Image:
    crop = rogner_vers_contenu(im)
    echelle = min(taille_max / crop.width, taille_max / crop.height)
    nouvelle_taille = (max(1, round(crop.width * echelle)), max(1, round(crop.height * echelle)))
    return crop.resize(nouvelle_taille, Image.Resampling.LANCZOS)


def enregistrer_favicons(logo: Image.Image, dossier: Path, taille_max: int) -> None:
    dossier.mkdir(parents=True, exist_ok=True)
    logo.save(dossier / "logo.png", optimize=True)
    carre = logo_carre(logo, taille_max)
    carre.save(dossier / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48), (64, 64)])
    for taille, nom in ((32, "favicon-32.png"), (192, "favicon-192.png")):
        carre.resize((taille, taille), Image.Resampling.LANCZOS).save(dossier / nom, optimize=True)

    apple = Image.new("RGBA", (180, 180), (251, 246, 234, 255))
    apple.alpha_composite(carre.resize((180, 180), Image.Resampling.LANCZOS))
    apple.convert("RGB").save(dossier / "apple-touch-icon.png", optimize=True)


def enregistrer_favicons_ancien(logo: Image.Image, dossier: Path) -> None:
    """Conservé temporairement pour les anciens appels internes."""
    logo.resize((256, 256), Image.Resampling.LANCZOS).save(
        dossier / "favicon.ico",
        sizes=[(16, 16), (32, 32), (48, 48), (64, 64)],
    )


def main() -> None:
    analyseur = argparse.ArgumentParser(description="Prépare logo.png et les favicons transparents.")
    analyseur.add_argument("--input", required=True, type=Path, help="Image source du logo (PNG/JPG/WebP).")
    analyseur.add_argument("--output-dir", default=Path("public"), type=Path, help="Dossier de sortie.")
    analyseur.add_argument("--tolerance", type=int, default=48, help="Tolérance RGB du fond (0-255).")
    analyseur.add_argument("--max-height", type=int, default=512, help="Hauteur maximale du logo PNG.")
    args = analyseur.parse_args()

    with Image.open(args.input) as source:
        source.load()
        im = source.convert("RGBA")

    # Si l'image possède déjà un canal alpha utile, on conserve les zones transparentes.
    alpha_min, alpha_max = im.getchannel("A").getextrema()
    if alpha_max == 255 and alpha_min == 255:
        im = retirer_fond(im, args.tolerance)

    logo = redimensionner_logo(im, args.max_height)
    enregistrer_favicons(logo, args.output_dir, args.max_height)
    print(f"Logo préparé dans {args.output_dir.resolve()}")


if __name__ == "__main__":
    main()
