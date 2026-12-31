import type { BlocoTexto, PoderParanormal } from '@/data/elementos';

function Bloco({ bloco }: { bloco: BlocoTexto }) {
  if (typeof bloco === 'string') return <p>{bloco}</p>;
  if ('itens' in bloco)
    return (
      <ul className="space-y-1.5">
        {bloco.itens.map(({ nome, texto }) => (
          <li key={nome}>
            <strong className="text-white">{nome}:</strong> {texto}
          </li>
        ))}
      </ul>
    );
  const { colunas, linhas } = bloco.tabela;
  const celula = 'py-[3px] pr-2.5 border-b border-white/15';
  return (
    <table className="w-full border-collapse">
      <thead>
        <tr>
          {colunas.map((c) => (
            <th key={c} className={`${celula} text-left`}>
              {c}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {linhas.map((linha) => (
          <tr key={linha[0]}>
            {linha.map((texto, i) => (
              <td key={i} className={celula}>
                {texto}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Regra de um poder paranormal, na escolha do NEX e no verso da carta da ficha. */
export default function TextoPoder({ poder, cor }: { poder: PoderParanormal; cor: string }) {
  return (
    <>
      {poder.texto.map((bloco, i) => (
        <Bloco key={i} bloco={bloco} />
      ))}
      {poder.afinidade && (
        <p className="text-white/65">
          <strong style={{ color: cor }}>Afinidade:</strong> {poder.afinidade}
        </p>
      )}
    </>
  );
}
