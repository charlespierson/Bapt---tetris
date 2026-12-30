#!/usr/bin/env python3
"""Génère les icônes du lanceur Android à partir de resources/icon.png.

À lancer depuis la racine du dépôt :  python3 -I scripts/generate-android-icons.py
(nécessite Pillow). À relancer chaque fois que resources/icon.png change.

Pour l'icône de Tissou (image déjà centrée, donc sans décalage) :
  python3 -I scripts/generate-android-icons.py --source resources/tissou-icon.png \
      --res android/app/src/tissou/res --shift-down 0

Icône adaptative (Android 8+) : le lanceur n'affiche que les 72 dp centraux d'un
calque de 108 dp, découpés par un masque (rond, « squircle »…). L'image d'origine
est cadrée serré : posée telle quelle, le buggy serait rogné. On la réduit donc
pour qu'il tienne en entier dans le cercle visible, et on remplit le reste du
calque avec un prolongement flou de l'image elle-même (ses bords étirés puis
floutés), ce qui évite à la fois le rognage et un cadre uni autour de l'image.
"""
import argparse
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "resources" / "icon.png"
RES = ROOT / "android" / "app" / "src" / "main" / "res"

# Densités Android : dossier -> facteur d'échelle (px par dp).
DENSITIES = {"mdpi": 1.0, "hdpi": 1.5, "xhdpi": 2.0, "xxhdpi": 3.0, "xxxhdpi": 4.0}

LAYER_DP = 108      # taille d'un calque d'icône adaptative
VISIBLE_DP = 72     # partie réellement visible (avant masque)
LEGACY_DP = 48      # taille des icônes classiques
PICTURE_DP = 64     # taille de l'image nette dans le calque : le buggy tient dans le cercle de 72 dp
SHIFT_DOWN_DP = 4   # le buggy est un peu au-dessus du centre de l'image : on la descend pour le recentrer
BLUR_DP = 3.0       # flou du prolongement autour de l'image
RAMP_DP = 2.0       # distance au bord de l'image à laquelle le flou devient complet
EDGE_SOFTEN_DP = 0.5  # léger adoucissement des bords avant de les étirer


def build_adaptive_layer(picture: Image.Image) -> Image.Image:
    """Calque de 108 dp (opaque) : image nette au centre, prolongement flou autour."""
    side = picture.width
    px = side / PICTURE_DP                      # pixels par dp à l'échelle de travail
    layer = round(LAYER_DP * px)
    left = (layer - side) // 2
    top = (layer - side) // 2 + round(SHIFT_DOWN_DP * px)
    right, bottom = left + side, top + side

    # Prolongement : on étire vers l'extérieur les pixels du bord de l'image
    # (légèrement adoucie, pour ne pas créer de stries trop marquées).
    soft = picture.filter(ImageFilter.GaussianBlur(EDGE_SOFTEN_DP * px))
    canvas = Image.new("RGB", (layer, layer))
    last = side - 1
    for box, target in [
        ((0, 0, 1, side), (0, top, left, bottom)),                  # bande gauche
        ((last, 0, side, side), (right, top, layer, bottom)),       # bande droite
        ((0, 0, side, 1), (left, 0, right, top)),                   # bande haute
        ((0, last, side, side), (left, bottom, right, layer)),      # bande basse
        ((0, 0, 1, 1), (0, 0, left, top)),                          # coins
        ((last, 0, side, 1), (right, 0, layer, top)),
        ((0, last, 1, side), (0, bottom, left, layer)),
        ((last, last, side, side), (right, bottom, layer, layer)),
    ]:
        size = (target[2] - target[0], target[3] - target[1])
        canvas.paste(soft.crop(box).resize(size, Image.NEAREST), target[:2])
    canvas.paste(picture, (left, top))
    blurred = canvas.filter(ImageFilter.GaussianBlur(BLUR_DP * px))

    # Flou progressif : nul dans l'image (qui reste nette jusqu'au bord), puis
    # croissant, complet à RAMP_DP du bord. Aucune jonction visible.
    ramp = Image.new("L", (layer, layer), 255)
    ImageDraw.Draw(ramp).rectangle((left, top, right - 1, bottom - 1), fill=0)
    ramp = ramp.filter(ImageFilter.GaussianBlur(RAMP_DP * px / 2))
    ramp = ramp.point(lambda v: max(0, min(255, (v - 128) * 2)))
    return Image.composite(blurred, canvas, ramp)


def shape_mask(size: int, radius_ratio: float) -> Image.Image:
    """Masque lissé : carré aux coins arrondis (radius_ratio = 0.5 donne un disque)."""
    scale = 4
    big = Image.new("L", (size * scale, size * scale), 0)
    ImageDraw.Draw(big).rounded_rectangle(
        (0, 0, size * scale - 1, size * scale - 1), radius=round(size * scale * radius_ratio), fill=255)
    return big.resize((size, size), Image.LANCZOS)


def save_masked(image: Image.Image, size: int, radius_ratio: float, path: Path) -> None:
    icon = image.resize((size, size), Image.LANCZOS).convert("RGBA")
    icon.putalpha(shape_mask(size, radius_ratio))
    icon.save(path, optimize=True)


def main() -> None:
    global SOURCE, RES, SHIFT_DOWN_DP
    parser = argparse.ArgumentParser(description="Icônes du lanceur Android à partir d'une image carrée.")
    parser.add_argument("--source", type=Path, default=SOURCE, help="image carrée d'origine")
    parser.add_argument("--res", type=Path, default=RES, help="dossier res/ où écrire les mipmap-*")
    parser.add_argument("--shift-down", type=float, default=SHIFT_DOWN_DP, help="décalage vers le bas, en dp")
    args = parser.parse_args()
    SOURCE, RES, SHIFT_DOWN_DP = args.source.resolve(), args.res.resolve(), args.shift_down

    picture = Image.open(SOURCE).convert("RGB")
    if picture.width != picture.height:
        raise SystemExit(f"{SOURCE} doit être carrée")

    layer = build_adaptive_layer(picture)
    # Ce qu'un lanceur montre réellement : les 72 dp centraux du calque.
    margin = round(layer.width * (LAYER_DP - VISIBLE_DP) / 2 / LAYER_DP)
    visible = layer.crop((margin, margin, layer.width - margin, layer.width - margin))

    for name, factor in DENSITIES.items():
        folder = RES / f"mipmap-{name}"
        folder.mkdir(parents=True, exist_ok=True)
        # Calque de premier plan de l'icône adaptative (opaque).
        fg = round(LAYER_DP * factor)
        layer.resize((fg, fg), Image.LANCZOS).save(folder / "ic_launcher_foreground.png", optimize=True)
        # Icônes classiques (utilisées seulement avant Android 8) : carré arrondi et disque.
        legacy = round(LEGACY_DP * factor)
        save_masked(picture, legacy, 0.18, folder / "ic_launcher.png")
        save_masked(visible, legacy, 0.5, folder / "ic_launcher_round.png")

    print(f"Icônes écrites dans {RES.relative_to(ROOT)}/mipmap-*/")


if __name__ == "__main__":
    main()
