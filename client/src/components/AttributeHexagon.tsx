import { useState, useRef } from 'react';
import { ATTRIBUTE_DICE } from '@/utils/dice';
import { dadosPermitidos } from '@/utils/nivel';
import HoloDie from '@/components/HoloDie';

interface AttributeHexagonProps {
  attribute: string;
  value: number; // faces do dado (4, 6, 8, 10, 12 ou 20)
  onChange: (value: number) => void;
  dadoMax: number; // limite do patamar
  dieColor?: string; // cor do holograma do atributo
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
}: AttributeHexagonProps) {
  const [isEditing, setIsEditing] = useState(false);
  const hexRef = useRef<HTMLDivElement>(null);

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
        className="attribute-die relative w-full aspect-square max-w-24 md:max-w-28 mx-auto cursor-pointer flex items-center justify-center"
        style={{ '--die-color': dieColor } as React.CSSProperties}
        onClick={() => setIsEditing(true)}
      >
        <HoloDie
          sides={value}
          color={dieColor}
          className="absolute inset-0"
        />
        {isEditing && (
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
    </div>
  );
}
