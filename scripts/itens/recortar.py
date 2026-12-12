"""Gera os recortes de papel dos itens.

Lê as artes originais em assets/itens/<categoria>/<id>.(png|webp|jpg) e grava em
client/public/itens/<categoria>/<id>.webp a arte já recortada: o item sobre um pedaço de
papel rasgado que segue o contorno dele, com textura, borda de fibra mais clara e sombra.
O resultado é sempre o mesmo para o mesmo arquivo (o rasgo usa o nome como semente).

Uso:  pnpm itens:arte            (todas as artes)
      pnpm itens:arte armas/sabre (só as que contêm esse trecho no caminho)
Precisa de Python 3 com Pillow e numpy (pip install pillow numpy).
"""

import os
import sys
import zlib

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ORIGEM = os.path.join(RAIZ, "assets", "itens")
DESTINO = os.path.join(RAIZ, "client", "public", "itens")
EXTENSOES = (".png", ".webp", ".jpg", ".jpeg")

LADO = 320  # maior lado da arte do item, em px
PAPEL = np.array([226, 220, 216], dtype=np.float32)
FIBRA = np.array([249, 247, 244], dtype=np.float32)


def sem_fundo(im: Image.Image) -> Image.Image:
    """Artes sem transparência: apaga o fundo liso a partir dos cantos."""
    alpha = np.asarray(im.getchannel("A"))
    if (alpha < 250).mean() > 0.02:
        return im
    rgb = im.convert("RGB")
    marca = (255, 0, 255)
    w, h = rgb.size
    for canto in ((0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)):
        if rgb.getpixel(canto) != marca:
            ImageDraw.floodfill(rgb, canto, marca, thresh=40)
    fundo = np.all(np.asarray(rgb) == marca, axis=-1)
    out = np.asarray(im).copy()
    out[..., 3] = np.where(fundo, 0, 255)
    return Image.fromarray(out, "RGBA")


def ruido(rng: np.random.Generator, w: int, h: int, passo: float) -> np.ndarray:
    """Ruído suave 0..1 do tamanho w×h, com detalhes a cada `passo` px."""
    gw, gh = max(2, int(w / passo) + 2), max(2, int(h / passo) + 2)
    base = Image.fromarray((rng.random((gh, gw)) * 255).astype(np.uint8), "L")
    return np.asarray(base.resize((w, h), Image.BICUBIC), dtype=np.float32) / 255.0


def borrar(a: np.ndarray, raio: float) -> np.ndarray:
    img = Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8), "L")
    return np.asarray(img.filter(ImageFilter.GaussianBlur(raio)), dtype=np.float32) / 255.0


def casco(pontos: np.ndarray) -> np.ndarray:
    """Casco convexo (cadeia monótona); pontos (n, 2) em x, y."""
    pts = sorted(set(map(tuple, pontos.tolist())))
    if len(pts) < 3:
        return np.array(pts, dtype=np.float32)

    def giro(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])

    baixo, cima = [], []
    for p in pts:
        while len(baixo) >= 2 and giro(baixo[-2], baixo[-1], p) <= 0:
            baixo.pop()
        baixo.append(p)
    for p in reversed(pts):
        while len(cima) >= 2 and giro(cima[-2], cima[-1], p) <= 0:
            cima.pop()
        cima.append(p)
    return np.array(baixo[:-1] + cima[:-1], dtype=np.float32)


def poligono_rasgado(rng: np.random.Generator, mascara: np.ndarray, margem: int) -> np.ndarray:
    """Polígono de 7–11 lados em volta da máscara, com cantos tremidos para fora."""
    ys, xs = np.nonzero(mascara)
    passo = max(1, len(xs) // 4000)
    hull = casco(np.stack([xs[::passo], ys[::passo]], axis=1))
    centro = hull.mean(axis=0)
    seg = np.linalg.norm(np.roll(hull, -1, axis=0) - hull, axis=1)
    acum = np.concatenate([[0], np.cumsum(seg)])
    total = acum[-1]
    lados = int(rng.integers(7, 12))
    inicio = rng.random() * total
    vertices = []
    for i in range(lados):
        d = (inicio + total * (i + rng.uniform(-0.25, 0.25)) / lados) % total
        k = int(np.searchsorted(acum, d, side="right") - 1)
        t = (d - acum[k]) / max(seg[k], 1e-6)
        p = hull[k] + (hull[(k + 1) % len(hull)] - hull[k]) * t
        fora = p - centro
        fora /= max(np.linalg.norm(fora), 1e-6)
        vertices.append(tuple(p + fora * margem * rng.uniform(0.15, 0.7)))
    h, w = mascara.shape
    img = Image.new("L", (w, h), 0)
    ImageDraw.Draw(img).polygon(vertices, fill=255)
    return (np.asarray(img) > 0) | mascara


def recortar(caminho: str, semente: int) -> Image.Image:
    rng = np.random.default_rng(semente)
    im = sem_fundo(Image.open(caminho).convert("RGBA"))
    caixa = im.getchannel("A").point(lambda v: 255 if v > 12 else 0).getbbox()
    if caixa:
        im = im.crop(caixa)
    escala = LADO / max(im.size)
    im = im.resize((max(1, round(im.width * escala)), max(1, round(im.height * escala))), Image.LANCZOS)

    margem = round(LADO * 0.075)
    borda = margem * 2 + 12
    w, h = im.width + borda * 2, im.height + borda * 2
    tela = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    tela.paste(im, (borda, borda))
    alpha = np.asarray(tela.getchannel("A"), dtype=np.float32) / 255.0

    # papel: um pedaço rasgado em poucos lados retos em volta do item (casco convexo do
    # contorno engordado, simplificado e tremido), com o rasgo fino por ruído
    gordo = borrar(alpha, margem * 0.9) > 0.05
    papel_poly = poligono_rasgado(rng, gordo, margem)
    campo = borrar(papel_poly.astype(np.float32), 1.6)
    campo += (ruido(rng, w, h, 7) - 0.5) * 0.35
    campo += (ruido(rng, w, h, 2.2) - 0.5) * 0.25
    papel = (campo > 0.5) | (borrar(alpha, 2) > 0.2)
    papel_a = borrar(papel.astype(np.float32), 0.6)

    # textura: grão, manchas e borda de fibra
    cor = np.broadcast_to(PAPEL, (h, w, 3)).copy()
    cor *= (1 - (ruido(rng, w, h, LADO / 3) * 0.10))[..., None]
    cor *= (1 - np.clip(ruido(rng, w, h, LADO / 8) - 0.62, 0, 1) * 0.35)[..., None]
    cor += ((rng.random((h, w)) - 0.5) * 14)[..., None]
    miolo = np.asarray(
        Image.fromarray((papel * 255).astype(np.uint8), "L").filter(ImageFilter.MinFilter(7)), dtype=np.float32
    ) / 255.0
    fibra = (np.clip(papel_a - miolo, 0, 1) * (0.55 + 0.45 * ruido(rng, w, h, 3)))[..., None]
    cor = cor * (1 - fibra) + FIBRA * fibra

    # sombra do papel
    sombra_a = borrar(papel_a, 5) * 0.55
    sombra_a = np.roll(np.roll(sombra_a, 6, axis=0), 3, axis=1)

    item = np.asarray(tela, dtype=np.float32) / 255.0
    ia = item[..., 3:4]
    rgb = cor / 255.0 * (1 - ia) + item[..., :3] * ia
    a_papel = np.maximum(papel_a, item[..., 3])[..., None]
    a_final = a_papel + sombra_a[..., None] * (1 - a_papel)
    # sombra preta por baixo do papel
    rgb_final = np.where(a_final > 0, rgb * a_papel / np.maximum(a_final, 1e-6), 0)
    out = np.concatenate([rgb_final, a_final], axis=-1)
    out = Image.fromarray(np.clip(out * 255, 0, 255).astype(np.uint8), "RGBA")
    caixa = out.getchannel("A").point(lambda v: 255 if v > 4 else 0).getbbox()
    return out.crop(caixa) if caixa else out


def main() -> None:
    filtro = sys.argv[1] if len(sys.argv) > 1 else ""
    feitos = 0
    for categoria in sorted(os.listdir(ORIGEM)):
        pasta = os.path.join(ORIGEM, categoria)
        if not os.path.isdir(pasta):
            continue
        for nome in sorted(os.listdir(pasta)):
            base, ext = os.path.splitext(nome)
            if ext.lower() not in EXTENSOES:
                continue
            rel = f"{categoria}/{base}"
            if filtro and filtro not in rel:
                continue
            os.makedirs(os.path.join(DESTINO, categoria), exist_ok=True)
            saida = os.path.join(DESTINO, categoria, base + ".webp")
            recortar(os.path.join(pasta, nome), zlib.crc32(rel.encode())).save(saida, "WEBP", quality=84, method=6)
            feitos += 1
            print(f"  {rel}.webp")
    print(f"{feitos} recorte(s) em client/public/itens/")


if __name__ == "__main__":
    main()
