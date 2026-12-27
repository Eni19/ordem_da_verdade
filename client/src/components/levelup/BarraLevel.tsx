// Barra de PV/PD durante o level up: os pontos atuais ficam sólidos e o ganho escorre
// a partir deles como luz, com a ponta acesa e o número acompanhando.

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
  const ganho = Math.max(0, depois - antes);
  // o ganho soma nos pontos atuais: a luz sai de onde eles estão, não do máximo
  const cheio = Math.min(Math.max(0, atual), antes);
  return (
    <div className="lvl-barra" style={{ '--lvl-cor': cor, '--lvl-brilho': brilho } as React.CSSProperties}>
      {/* até onde vai o máximo; o que falta para ele fica no fim, depois do ganho */}
      <div className="lvl-barra-base" style={{ width: largura(depois) }} />
      <div className="lvl-barra-atual" style={{ width: largura(cheio) }} />
      <div className="lvl-ganho" data-vazio={!ganho} style={{ left: largura(cheio), width: largura(ganho) }}>
        {/* a luz passa de novo a cada escolha */}
        <span key={depois} className="lvl-ganho-luz" />
        <span className="lvl-ganho-numero">+{ganho}</span>
      </div>
    </div>
  );
}
