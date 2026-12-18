import { useEffect, useRef, useState } from 'react';
import { createSceneArt, imagemParada, type ArteId, type SceneArtGl } from './sceneArtGl';

// A imagem no meio do painel de uma cena, viva em three.js (sceneArtGl.ts). A linha vermelha dela
// mostra quanto resta da maior reserva de dados que a cena já teve. Sem WebGL, a imagem parada.

interface SceneArtProps {
  arte: ArteId;
  dados: number;
  /** Reserva cheia, se ela tiver limite fixo; sem isto, vale a maior que a cena já teve. */
  cheio?: number;
  /** Ainda sem o teste inicial: mostra tudo. */
  falta?: boolean;
  /** Descoberto ou sem fôlego. */
  limite: boolean;
}

export default function SceneArt({ arte, dados, cheio = 0, falta = false, limite }: SceneArtProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const glRef = useRef<SceneArtGl | null>(null);
  const [semGl, setSemGl] = useState(false);
  const [pico, setPico] = useState(Math.max(dados, cheio));
  const anterior = useRef(dados);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const gl = createSceneArt(host, arte);
    if (!gl) return setSemGl(true);
    glRef.current = gl;
    return () => {
      gl.destroy();
      glRef.current = null;
    };
  }, [arte]);

  useEffect(() => {
    setPico((p) => Math.max(p, dados));
    if (dados !== anterior.current) glRef.current?.pulso(dados > anterior.current ? 'ganhou' : 'perdeu');
    anterior.current = dados;
  }, [dados]);

  const reserva = falta ? 1 : dados / Math.max(pico, dados, 1);
  useEffect(() => glRef.current?.setEstado({ reserva, limite }), [reserva, limite]);

  return (
    <div ref={hostRef} className="absolute inset-0">
      {semGl && <img src={imagemParada(arte)} alt="" className="absolute inset-0 h-full w-full object-contain" />}
    </div>
  );
}
