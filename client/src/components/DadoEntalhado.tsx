// Dado desenhado a tinta, com as cores das ilustrações de Copas. Fora de uso por enquanto: a ficha
// usa o dado 3D em tudo (ver ESTILO em DadoCarta.tsx).

interface Solido {
  frente: string;
  /** Faces de lado (meia-luz) e de baixo (sombra). */
  lado: string[];
  sombra: string[];
  /** Centro do número. */
  numero: [number, number];
}

const SOLIDOS: Record<number, Solido> = {
  4: { frente: '46,6 74,92 4,76', lado: ['46,6 97,68 74,92'], sombra: [], numero: [41, 63] },
  6: { frente: '8,30 62,38 62,95 8,84', lado: ['8,30 40,10 92,17 62,38'], sombra: ['62,38 92,17 92,72 62,95'], numero: [35, 62] },
  8: { frente: '50,4 88,68 12,68', lado: ['50,4 12,68 9,32', '50,4 91,32 88,68'], sombra: ['12,68 88,68 50,97'], numero: [50, 48] },
  10: { frente: '50,3 77,56 50,72 23,56', lado: ['50,3 23,56 5,54 5,44', '50,3 95,44 95,54 77,56'], sombra: ['5,54 23,56 50,72 50,97', '95,54 77,56 50,72 50,97'], numero: [50, 45] },
  12: {
    frente: '50,22 77,42 67,74 33,74 23,42',
    lado: ['50,22 50,4 23,12 6,36 23,42', '50,22 50,4 77,12 94,36 77,42'],
    sombra: ['23,42 6,36 6,64 23,88 33,74', '77,42 94,36 94,64 77,88 67,74', '33,74 23,88 50,96 77,88 67,74'],
    numero: [50, 53],
  },
};

export default function DadoEntalhado({ faces, valor, rolando = false }: { faces: number; valor: number | string; rolando?: boolean }) {
  const { frente, lado, sombra, numero } = SOLIDOS[faces] ?? SOLIDOS[6];
  return (
    <svg viewBox="0 0 100 100" className="dado-entalhado" data-rolando={rolando || undefined} aria-hidden>
      <g strokeLinejoin="round" stroke="#1a0206" strokeWidth={4}>
        {sombra.map((p) => <polygon key={p} points={p} fill="#7c1a14" />)}
        {lado.map((p) => <polygon key={p} points={p} fill="#c04a28" />)}
        <polygon points={frente} fill="#f0b283" />
      </g>
      <text x={numero[0]} y={numero[1]} textAnchor="middle" dominantBaseline="central" className="dado-entalhado-numero" fontSize={String(valor).length > 1 ? 33 : 40}>
        {valor}
      </text>
    </svg>
  );
}
