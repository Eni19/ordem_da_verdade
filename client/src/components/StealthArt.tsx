import { useEffect, useRef, useState } from 'react';
import { PARADA_SRC, createStealthScene, type StealthScene } from './stealthScene';

// O rato e a boca no meio da cena de furtividade, vivos em three.js (stealthScene.ts). O rato mostra
// quanto resta do maior esconderijo que a cena já teve. Sem WebGL, a imagem parada.

interface StealthArtProps {
  dados: number;
  falta: boolean;
  visto: boolean;
}

export default function StealthArt({ dados, falta, visto }: StealthArtProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const glRef = useRef<StealthScene | null>(null);
  const [semGl, setSemGl] = useState(false);
  const [pico, setPico] = useState(dados);
  const anterior = useRef(dados);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const gl = createStealthScene(host);
    if (!gl) return setSemGl(true);
    glRef.current = gl;
    return () => {
      gl.destroy();
      glRef.current = null;
    };
  }, []);

  useEffect(() => {
    setPico((p) => Math.max(p, dados));
    if (dados !== anterior.current) glRef.current?.pulso(dados > anterior.current ? 'ganhou' : 'perdeu');
    anterior.current = dados;
  }, [dados]);

  const esconderijo = falta ? 1 : dados / Math.max(pico, dados, 1);
  useEffect(() => glRef.current?.setEstado({ esconderijo, visto }), [esconderijo, visto]);

  return (
    <div ref={hostRef} className="absolute inset-0">
      {semGl && <img src={PARADA_SRC} alt="" className="absolute inset-0 h-full w-full object-contain" />}
    </div>
  );
}
