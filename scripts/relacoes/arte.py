"""Gera as camadas da arte das relações (as duas mãos com o fio vermelho).

Lê a imagem de referência do autor em assets/relacoes/maos-fio.jpg (mãos em pontilhado preto e um
fio vermelho sobre fundo branco) e grava em client/public/relacoes/ duas máscaras, em duas posições:

  maos-<pos>.webp   as mãos (o pontilhado), branco com transparência
  fio-<pos>.webp    o fio, branco com transparência (a ficha pinta com a cor do tema, via mask-image)

<pos> = diagonal (a imagem como é: mãos do canto de baixo à esquerda ao de cima à direita) e
horizontal (girada para as mãos se encontrarem na horizontal e recortada numa faixa em volta do
eixo; usada no quadro largo e no botão de entrada). O ângulo do eixo é calculado pelo próprio
desenho, então o resultado é sempre o mesmo para a mesma imagem.

Uso:  pnpm relacoes:arte
Precisa de Python 3 com Pillow e numpy (pip install pillow numpy).
"""

import math
import os

import numpy as np
from PIL import Image

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ORIGEM = os.path.join(RAIZ, "assets", "relacoes", "maos-fio.jpg")
DESTINO = os.path.join(RAIZ, "client", "public", "relacoes")

FAIXA = 0.30  # altura da faixa horizontal, em fração do comprimento do eixo
ESFUMADO = 90  # px: os braços cortados pela borda da imagem somem aos poucos
BORDA = 4  # px: a imagem original tem um traço escuro na borda
QUALIDADE = 82


def camadas(rgb: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Separa o pontilhado (escuro) e o fio (vermelho) em duas máscaras de 0 a 1."""
    r, g, b = (rgb[..., i].astype(np.float32) for i in range(3))
    vermelho = np.clip((r - np.maximum(g, b) - 40) / 90, 0, 1)
    luz = 0.299 * r + 0.587 * g + 0.114 * b
    escuro = np.clip((235 - luz) / 200, 0, 1) * (1 - np.clip(vermelho * 1.5, 0, 1))
    return escuro, vermelho


def esfumar_bordas(mascara: np.ndarray) -> np.ndarray:
    """Apaga o traço da borda e faz os braços sumirem aos poucos onde a imagem os corta."""
    alt, larg = mascara.shape
    ys, xs = np.mgrid[0:alt, 0:larg]
    distancia = np.minimum(np.minimum(xs, larg - 1 - xs), np.minimum(ys, alt - 1 - ys)).astype(np.float32)
    t = np.clip((distancia - BORDA) / ESFUMADO, 0, 1)
    return mascara * (t * t * (3 - 2 * t))


def angulo_do_eixo(mascara: np.ndarray) -> float:
    """Ângulo (graus, anti-horário) do eixo principal do desenho, pela covariância dos pixels."""
    ys, xs = np.nonzero(mascara > 0.35)
    xs = xs - xs.mean()
    ys = -(ys - ys.mean())  # y para cima
    cov = np.cov(np.vstack([xs, ys]))
    valores, vetores = np.linalg.eigh(cov)
    vx, vy = vetores[:, np.argmax(valores)]
    angulo = math.degrees(math.atan2(vy, vx))
    return angulo if angulo > 0 else angulo + 180


def gravar(mascara: np.ndarray, nome: str) -> None:
    alfa = (np.clip(mascara, 0, 1) * 255).astype(np.uint8)
    im = Image.new("RGBA", (alfa.shape[1], alfa.shape[0]), (255, 255, 255, 0))
    im.putalpha(Image.fromarray(alfa, "L"))
    caminho = os.path.join(DESTINO, nome)
    im.save(caminho, "WEBP", quality=QUALIDADE, alpha_quality=QUALIDADE, method=6)
    print(f"{nome}: {im.size[0]}x{im.size[1]}, {os.path.getsize(caminho) // 1024} KB")


def girar(mascara: np.ndarray, graus: float) -> np.ndarray:
    im = Image.fromarray((mascara * 255).astype(np.uint8), "L")
    return np.asarray(im.rotate(graus, resample=Image.BICUBIC, expand=True)).astype(np.float32) / 255


def main() -> None:
    os.makedirs(DESTINO, exist_ok=True)
    rgb = np.asarray(Image.open(ORIGEM).convert("RGB"))
    escuro, vermelho = (esfumar_bordas(m) for m in camadas(rgb))

    gravar(escuro, "maos-diagonal.webp")
    gravar(vermelho, "fio-diagonal.webp")

    # horizontal: gira o eixo para 0° e recorta uma faixa centrada nele (as pontas dos dedos no meio)
    angulo = angulo_do_eixo(np.maximum(escuro, vermelho))
    print(f"eixo do desenho: {angulo:.1f}°")
    escuro_h, vermelho_h = girar(escuro, -angulo), girar(vermelho, -angulo)
    tudo = np.maximum(escuro_h, vermelho_h)
    colunas = np.nonzero(tudo.max(axis=0) > 0.35)[0]
    x0, x1 = colunas.min(), colunas.max() + 1
    meio = tudo.shape[0] // 2
    metade = int((x1 - x0) * FAIXA / 2)
    corte = (slice(meio - metade, meio + metade), slice(x0, x1))
    gravar(escuro_h[corte], "maos-horizontal.webp")
    gravar(vermelho_h[corte], "fio-horizontal.webp")


if __name__ == "__main__":
    main()
