import { useEffect, useRef, useState } from 'react';
import { Minus } from 'lucide-react';
import { ATTRIBUTE_DICE } from '@/utils/dice';
import { dadosPermitidos } from '@/utils/nivel';
import HoloDie from '@/components/HoloDie';
import type { AtributoNoLevel } from '@/components/levelup/useLevelUp';

interface AttributeHexagonProps {
  attribute: string;
  value: number; // faces do dado (4, 6, 8, 10, 12 ou 20)
  onChange: (value: number) => void;
  dadoMax: number; // limite do patamar
  dieColor?: string; // cor do holograma do atributo
  /** Criação e level up: tocar no dado gasta o aumento, em vez de abrir a lista. */
  nivel?: AtributoNoLevel | null;
  onNivel?: (sentido: 1 | -1) => void;
}

const attributeLabels: Record<string, string> = {
  físico: 'Físico',
  mental: 'Mental',
  emoção: 'Emoção',
};

export default function AttributeHexagon({
  attribute,
  value,
  onChange,
  dadoMax,
  dieColor = '#ff1744',
  nivel,
  onNivel,
}: AttributeHexagonProps) {
  const [isEditing, setIsEditing] = useState(false);
  const hexRef = useRef<HTMLDivElement>(null);

  // o dado tomba quando muda de tamanho
  const [tombando, setTombando] = useState(false);
  const anterior = useRef(value);
  useEffect(() => {
    if (anterior.current === value) return;
    anterior.current = value;
    setTombando(true);
    const t = window.setTimeout(() => setTombando(false), 550);
    return () => window.clearTimeout(t);
  }, [value]);

  const podeSubir = !!nivel && nivel.pode;
  const tocavel = !nivel || podeSubir || nivel.escolhido;
  const tocar = () => {
    if (!nivel) setIsEditing(true);
    else if (podeSubir || (nivel.escolhido && !nivel.podeTirar)) onNivel?.(1);
  };

  const handleSelect = (die: number) => {
    onChange(die);
    setIsEditing(false);
  };

  return (
    <div className="flex flex-col items-center gap-2">
      <div
        ref={hexRef}
        data-attribute-square={attribute}
        // sem moldura: só o dado; o brilho ao passar o mouse mostra que é clicável
        className={`attribute-die relative w-full aspect-square max-w-24 md:max-w-28 mx-auto flex items-center justify-center transition-opacity ${tocavel ? 'cursor-pointer' : 'opacity-40'} ${podeSubir && !nivel.escolhido ? 'lvl-dado-pode' : ''}`}
        {...(nivel && {
          role: 'button',
          tabIndex: 0,
          'aria-pressed': nivel.escolhido,
          'aria-disabled': !tocavel,
          'aria-label': `${attributeLabels[attribute]}, d${value}`,
          onKeyDown: (e: React.KeyboardEvent) => {
            if (e.key !== 'Enter' && e.key !== ' ') return;
            e.preventDefault();
            tocar();
          },
        })}
        style={{ '--die-color': dieColor } as React.CSSProperties}
        onClick={tocar}
      >
        <HoloDie
          sides={value}
          color={dieColor}
          rolling={tombando}
          className="absolute inset-0"
        />
        {isEditing && !nivel && (
          <select
            value={value}
            onChange={(e) => handleSelect(Number(e.target.value))}
            onBlur={() => setIsEditing(false)}
            onKeyDown={(e) => e.key === 'Escape' && setIsEditing(false)}
            autoFocus
            style={{ fontWeight: 700, fontFamily: "'Roboto Mono', monospace" }}
            className="absolute bottom-1 w-[85%] bg-black/90 text-center text-base border border-primary outline-none text-primary z-10"
          >
            {dadosPermitidos(ATTRIBUTE_DICE, dadoMax, value).map((die) => (
              <option key={die} value={die} className="bg-black text-primary">
                d{die}
              </option>
            ))}
          </select>
        )}
      </div>
      <span className="text-base md:text-lg leading-none font-display uppercase tracking-wider font-bold text-primary">
        {attributeLabels[attribute]}
      </span>
      {nivel && (
        <span className="flex h-6 items-center gap-2 font-mono text-xs font-bold text-white">
          {nivel.antes !== value ? (
            <>
              <span className="text-white/50">d{nivel.antes}</span> → d{value}
            </>
          ) : nivel.escolhido ? (
            'escolhido'
          ) : (
            <span className="text-white/50">d{value}</span>
          )}
          {nivel.podeTirar && (
            <button
              type="button"
              onClick={() => onNivel?.(-1)}
              aria-label={`Tirar um aumento de ${attributeLabels[attribute]}`}
              className="flex h-6 w-6 items-center justify-center border border-primary text-primary hover:bg-primary hover:text-black transition-colors"
            >
              <Minus size={12} />
            </button>
          )}
        </span>
      )}
    </div>
  );
}
