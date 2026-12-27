// Barra de PV/PD durante o level up: o que já existia fica sólido e cada ponto ganho cai como um bloco.

import { useEffect, useRef, useState } from 'react';

/** Número que conta até o novo valor (tempo real, não quadros). */
export function useContagem(valor: number, ativo: boolean): number {
  const [mostrado, setMostrado] = useState(valor);
  const atual = useRef(valor);
  useEffect(() => {
    const de = atual.current;
    if (!ativo || de === valor || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      atual.current = valor;
      setMostrado(valor);
      return;
    }
    const inicio = performance.now();
    let quadro = requestAnimationFrame(function passo(agora) {
      const t = Math.min(1, (agora - inicio) / 480);
      atual.current = Math.round(de + (valor - de) * (1 - (1 - t) ** 3));
      setMostrado(atual.current);
      if (t < 1) quadro = requestAnimationFrame(passo);
    });
    return () => cancelAnimationFrame(quadro);
  }, [valor, ativo]);
  return ativo ? mostrado : valor;
}

export default function BarraLevel({
  atual,
  antes,
  depois,
  escala,
  cor,
  brilho,
}: {
  /** Pontos atuais antes do ganho (a ficha pode estar ferida). */
  atual: number;
  antes: number;
  depois: number;
  escala: number;
  cor: string;
  brilho: string;
}) {
  const largura = (pontos: number) => `${(Math.max(0, pontos) / Math.max(1, escala)) * 100}%`;
  const vagas = Math.max(0, escala - antes);
  const ganho = depois - antes;
  return (
    <div className="lvl-barra" style={{ '--lvl-cor': cor, '--lvl-brilho': brilho } as React.CSSProperties}>
      <div className="lvl-barra-base" style={{ width: largura(antes) }}>
        <div
          className="h-full"
          style={{
            width: `${antes > 0 ? Math.min(100, (atual / antes) * 100) : 0}%`,
            background: cor,
          }}
        />
      </div>
      {Array.from({ length: vagas }, (_, i) => (
        <span
          key={i}
          className="lvl-ponto"
          data-cheio={i < ganho}
          style={{
            width: largura(1),
            transitionDelay: `${i < ganho ? i * 70 : 0}ms`,
          }}
        />
      ))}
    </div>
  );
}
