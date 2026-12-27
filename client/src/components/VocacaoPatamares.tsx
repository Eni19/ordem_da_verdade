import { PATAMARES, type Patamar } from '@/data/patamares';
import type { VocacaoDefinition } from '@/data/vocacoes';

/** Valor da vocação nos quatro patamares, com o atual aceso (diálogo de escolha e verso da carta). */
export default function VocacaoPatamares({
  vocacao,
  patamar,
  cor = 'var(--primary)',
}: {
  vocacao: VocacaoDefinition;
  patamar: Patamar;
  cor?: string;
}) {
  return (
    <dl className="font-mono text-[11px] leading-tight">
      {PATAMARES.map((p) => {
        const atual = p.id === patamar;
        const custo = vocacao.custos?.[p.id];
        return (
          <div
            key={p.id}
            className="flex justify-between gap-2 px-1.5 py-1"
            style={atual ? { backgroundColor: cor, color: '#000', fontWeight: 700 } : { opacity: 0.6 }}
            aria-current={atual || undefined}
          >
            <dt>{p.nome}</dt>
            <dd className="text-right">
              {custo ? `${custo}: ` : ''}
              {vocacao.patamares[p.id]}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
