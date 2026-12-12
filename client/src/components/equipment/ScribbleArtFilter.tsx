// Contorno em rabisco em volta dos recortes equipados: um traço de caneta tremido, desenhado
// de novo algumas vezes por segundo ("fervendo"), como o contorno em rabisco da insanidade.
// É um filtro SVG aplicado ao <img> pela classe .eq-scribble.
//
// Para desligar: SCRIBBLE_EQUIPPED = false (o filtro some e os recortes voltam ao normal).
import { useEffect, useRef } from 'react';

export const SCRIBBLE_EQUIPPED = true;

/** Quantas vezes por segundo o traço é redesenhado. */
const BOIL_FPS = 7;

export default function ScribbleArtFilter() {
  const noiseA = useRef<SVGFETurbulenceElement>(null);
  const noiseB = useRef<SVGFETurbulenceElement>(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    let last = 0;
    let seed = 1;
    // tempo real: troca a semente a cada 1/BOIL_FPS s, qualquer que seja o framerate
    const tick = (now: number) => {
      if (now - last >= 1000 / BOIL_FPS) {
        last = now;
        seed = (seed % 97) + 1;
        noiseA.current?.setAttribute('seed', String(seed));
        noiseB.current?.setAttribute('seed', String(seed + 31));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <svg width="0" height="0" className="pointer-events-none absolute" aria-hidden>
      <defs>
        <filter id="eq-scribble" x="-15%" y="-15%" width="130%" height="130%" colorInterpolationFilters="sRGB">
          {/* anel em volta da silhueta do recorte */}
          <feMorphology in="SourceAlpha" operator="dilate" radius="4" result="outer" />
          <feMorphology in="SourceAlpha" operator="dilate" radius="2.6" result="inner" />
          <feComposite in="outer" in2="inner" operator="out" result="ring" />
          {/* dois traços tremidos, com ruídos diferentes: parece passado à mão duas vezes */}
          <feTurbulence ref={noiseA} type="fractalNoise" baseFrequency="0.11" numOctaves="2" seed="1" result="nA" />
          <feDisplacementMap in="ring" in2="nA" scale="8" xChannelSelector="R" yChannelSelector="G" result="lineA" />
          <feTurbulence ref={noiseB} type="fractalNoise" baseFrequency="0.16" numOctaves="1" seed="32" result="nB" />
          <feDisplacementMap in="ring" in2="nB" scale="7" xChannelSelector="G" yChannelSelector="B" result="lineB" />
          <feMerge result="lines">
            <feMergeNode in="lineA" />
            <feMergeNode in="lineB" />
          </feMerge>
          <feFlood floodColor="#ff1744" result="ink" />
          <feComposite in="ink" in2="lines" operator="in" result="scribble" />
          <feMerge>
            <feMergeNode in="scribble" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
    </svg>
  );
}
