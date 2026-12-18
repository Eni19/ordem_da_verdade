"""Gera as camadas da arte da furtividade: o rato em volta da figura, dentro da boca.

Lê a imagem de referência do autor em assets/furtividade/rato.jpg e grava em
client/public/furtividade/ duas texturas do mesmo tamanho, para o shader da cena
(client/src/components/sceneArtGl.ts):

  cena.webp   a boca e a figura, sem o rato e com o azul do fundo transparente
  dados.webp  sem perda: R = linha do rato, G = posição na linha (0 no focinho, 1 na ponta do
              rabo), B = forma clara (dentes e figura), para o contorno em rabisco

e parada.webp, a imagem montada, para quem não tem WebGL.

Uso:  pnpm furtividade:arte
Precisa de Python 3 com Pillow e numpy (pip install pillow numpy).
"""

import heapq
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ORIGEM = os.path.join(RAIZ, "assets", "furtividade", "rato.jpg")
DESTINO = os.path.join(RAIZ, "client", "public", "furtividade")

CAIXA = (95, 0, 650, 820)  # px da original: o desenho sem a sobra de azul
FUNDO = np.array([1.0, 1.0, 37.0])
FOCINHO = (262, 285)
# a pele avermelhada da figura tem a cor da linha do rato: estas áreas ficam fora da máscara
FIGURA = [
    [(323, 290), (345, 255), (440, 285), (492, 330), (492, 400), (475, 490), (425, 498),
     (405, 545), (340, 545), (325, 480), (330, 445), (305, 420), (315, 385), (327, 360)],
    [(350, 540), (372, 545), (370, 625), (352, 625)],
    [(392, 545), (412, 545), (418, 575), (410, 625), (394, 625)],
]


def borrar(a: np.ndarray, raio: float) -> np.ndarray:
    im = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8), "L")
    return np.asarray(im.filter(ImageFilter.GaussianBlur(raio))).astype(np.float32) / 255


def percorrer(linha: np.ndarray, inicio: tuple[int, int]) -> np.ndarray:
    """Distância do focinho andando de preferência por cima da linha (Dijkstra)."""
    h, w = linha.shape
    custo = np.where(linha, 1.0, 12.0)
    dist = np.full((h, w), np.inf)
    dist[inicio[1], inicio[0]] = 0
    fila = [(0.0, inicio[1], inicio[0])]
    passos = [(-1, 0, 1), (1, 0, 1), (0, -1, 1), (0, 1, 1), (-1, -1, 1.414), (-1, 1, 1.414), (1, -1, 1.414), (1, 1, 1.414)]
    while fila:
        d, y, x = heapq.heappop(fila)
        if d > dist[y, x]:
            continue
        for dy, dx, p in passos:
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w:
                nd = d + p * custo[ny, nx]
                if nd < dist[ny, nx]:
                    dist[ny, nx] = nd
                    heapq.heappush(fila, (nd, ny, nx))
    return dist


def gravar(a: np.ndarray, nome: str, destino: str = DESTINO, **opcoes) -> None:
    caminho = os.path.join(destino, nome)
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    im.save(caminho, "WEBP", method=6, **opcoes)
    print(f"{nome}: {im.size[0]}x{im.size[1]}, {os.path.getsize(caminho) // 1024} KB")


def main() -> None:
    os.makedirs(DESTINO, exist_ok=True)
    original = Image.open(ORIGEM).convert("RGB")
    fora = Image.new("L", original.size, 255)
    for poligono in FIGURA:
        ImageDraw.Draw(fora).polygon(poligono, fill=0)
    cor = np.asarray(original.crop(CAIXA)).astype(np.float32)
    livre = np.asarray(fora.crop(CAIXA)) > 0

    # rato: vermelho bem mais forte que o verde e o azul
    r, g, b = cor[..., 0], cor[..., 1], cor[..., 2]
    rato = np.clip((r - np.maximum(g, b * 0.85) - 45) / 70, 0, 1) * livre
    linha = np.clip(borrar(rato, 0.9) * 2.2, 0, 1)  # junta os pontinhos do tracejado
    caminho = borrar(rato, 3) > 0.04
    dist = percorrer(caminho, (FOCINHO[0] - CAIXA[0], FOCINHO[1] - CAIXA[1]))
    ordem = np.clip(dist / np.percentile(dist[rato > 0.5], 99.8), 0, 1)

    # tira o rato da imagem: preenche com a média do que está em volta
    resto = (r - np.maximum(g, b * 0.6) > 10) & (borrar(rato, 4) > 0.015) & livre
    tapar = np.asarray(Image.fromarray((((rato > 0.05) | resto) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5))) > 0
    peso = borrar((~tapar).astype(np.float32), 5)
    limpa = cor.copy()
    for c in range(3):
        media = borrar(np.where(tapar, 0, cor[..., c]) / 255, 5) * 255 / np.maximum(peso, 0.02)
        limpa[..., c] = np.where(tapar, media, cor[..., c])

    # o azul do fundo vira transparência; a cor é recomposta para não deixar halo azul
    dif = np.abs(limpa - FUNDO).max(-1)
    alfa = np.clip((dif - 6) / 60, 0, 1)
    frente = np.clip(FUNDO + (limpa - FUNDO) / np.maximum(alfa, 0.08)[..., None], 0, 255)
    # o recorte não pode aparecer: some nas bordas
    h, w = alfa.shape
    x, y = np.arange(w)[None, :], np.arange(h)[:, None]
    alfa = alfa * np.clip(np.minimum(x, w - 1 - x) / 24, 0, 1) * np.clip(np.minimum(y, h - 1 - y) / 24, 0, 1)
    forma = np.clip((borrar(limpa.mean(-1) / 255, 2.5) - 0.36) / 0.1, 0, 1)
    # a língua é arroxeada e fica sem contorno; dentes e pele puxam para o amarelo
    forma = forma * np.clip((borrar(limpa[..., 1] / 255, 2.5) - borrar(limpa[..., 2] / 255, 2.5)) / 0.03 + 1, 0, 1)

    gravar(np.dstack([frente, alfa * 255]), "cena.webp", quality=90, alpha_quality=90)
    gravar(np.dstack([linha * 255, ordem * 255, forma * 255]), "dados.webp", lossless=True)
    vermelho = np.array([255.0, 23.0, 68.0])
    parada = frente * (1 - linha[..., None]) + vermelho * linha[..., None]
    gravar(np.dstack([parada, np.maximum(alfa, linha) * 255]), "parada.webp", quality=85)


if __name__ == "__main__":
    main()
