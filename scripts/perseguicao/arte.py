"""Gera as camadas da arte da perseguição: os brônquios dentro do pulmão.

Lê a imagem de referência do autor em assets/perseguicao/pulmao.jpg e grava em
client/public/perseguicao/ as mesmas três texturas da furtividade (scripts/furtividade/arte.py,
que também empresta as funções daqui):

  cena.webp   o pulmão sem os brônquios, com o fundo escuro transparente
  dados.webp  sem perda: R = brônquios, G = posição neles (0 no alto da traqueia, 1 nas pontas),
              B = silhueta, para o contorno em rabisco
  parada.webp a imagem montada, para quem não tem WebGL

Uso:  pnpm perseguicao:arte
Precisa de Python 3 com Pillow e numpy (pip install pillow numpy).
"""

import os
import sys

import numpy as np
from PIL import Image

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts", "furtividade"))

from arte import borrar, gravar, percorrer  # noqa: E402

ORIGEM = os.path.join(RAIZ, "assets", "perseguicao", "pulmao.jpg")
DESTINO = os.path.join(RAIZ, "client", "public", "perseguicao")

CAIXA = (45, 165, 695, 885)  # px da original: o pulmão sem a sobra de fundo
TRAQUEIA = (372, 186)  # alto da traqueia, onde os brônquios começam


def ligado(mascara: np.ndarray, inicio: tuple[int, int]) -> np.ndarray:
    """A parte da máscara ligada ao ponto de início (tira os respingos do fundo)."""
    h, w = mascara.shape
    visto = np.zeros_like(mascara)
    pilha = [(inicio[1], inicio[0])]
    while pilha:
        y, x = pilha.pop()
        if 0 <= y < h and 0 <= x < w and mascara[y, x] and not visto[y, x]:
            visto[y, x] = True
            pilha += [(y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)]
    return visto


def main() -> None:
    os.makedirs(DESTINO, exist_ok=True)
    cor = np.asarray(Image.open(ORIGEM).convert("RGB").crop(CAIXA)).astype(np.float32)
    inicio = (TRAQUEIA[0] - CAIXA[0], TRAQUEIA[1] - CAIXA[1])
    r, g, b = cor[..., 0], cor[..., 1], cor[..., 2]

    claro = cor.max(-1)
    silhueta = ligado(borrar(claro / 255, 1.5) > 0.2, inicio)
    dentro = borrar(silhueta.astype(np.float32), 2)

    # brônquios: vermelho puro; a borda do pulmão é magenta (tem azul) e fica de fora
    linha = np.clip((r - np.maximum(g, b) - 32) / 38, 0, 1) * np.clip((dentro - 0.6) / 0.3, 0, 1)
    caminho = borrar(linha, 3) > 0.05
    dist = percorrer(caminho, inicio)
    ordem = np.clip(dist / np.percentile(dist[linha > 0.5], 97), 0, 1)

    # tira os brônquios: preenche com o tecido em volta, do mais perto para o mais longe
    tapar = borrar((r - np.maximum(g, b) > 24).astype(np.float32), 1.2) > 0.15
    tapar &= borrar(linha, 4) > 0.02
    vale = (~tapar & (dentro > 0.8)).astype(np.float32)
    limpa, falta = cor.copy(), tapar.copy()
    for raio in (4, 9, 18, 36):
        peso = borrar(vale, raio)
        pronto = falta & (peso > 0.12)
        for c in range(3):
            media = borrar(cor[..., c] / 255 * vale, raio) * 255 / np.maximum(peso, 0.02)
            limpa[..., c] = np.where(pronto, media, limpa[..., c])
        falta &= ~pronto

    alfa = np.clip((limpa.max(-1) - 16) / 55, 0, 1) * np.clip(dentro * 1.6, 0, 1)
    frente = np.clip(limpa / np.maximum(alfa, 0.15)[..., None], 0, 255)
    frente = np.where(alfa[..., None] > 0.98, limpa, frente)

    gravar(np.dstack([frente, alfa * 255]), "cena.webp", DESTINO, quality=90, alpha_quality=90)
    gravar(np.dstack([linha * 255, ordem * 255, dentro * 255]), "dados.webp", DESTINO, lossless=True)
    parada = frente * (1 - linha[..., None]) + cor * linha[..., None]
    gravar(np.dstack([parada, np.maximum(alfa, linha) * 255]), "parada.webp", DESTINO, quality=85)


if __name__ == "__main__":
    main()
