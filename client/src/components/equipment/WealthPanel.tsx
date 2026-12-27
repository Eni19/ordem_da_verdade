// Riqueza no painel de equipamento: categoria (ajuste manual) e espaços de compra por preço.
// Só um guia: conta os itens que o jogador precificou e avisa quando passam, sem impedir nada.
import { useState } from 'react';
import { CATEGORIAS_RIQUEZA, PRECOS, type Preco } from '@/data/riqueza';
import { distribuirEspacos, getCategoria } from '@/utils/riqueza';

interface Props {
  riqueza: number;
  onChange: (nivel: number) => void;
  items: Array<{ id: string; name: string; preco?: Preco }>;
}

export default function WealthPanel({ riqueza, onChange, items }: Props) {
  const [aberto, setAberto] = useState<Preco | null>(null);
  const categoria = getCategoria(riqueza);
  const { ocupados, semEspaco } = distribuirEspacos(riqueza, items.map((i) => i.preco));
  const faltando = semEspaco.reduce((a, b) => a + b, 0);
  const semPreco = items.filter((i) => i.preco === undefined).length;
  const guia = PRECOS.find((p) => p.valor === aberto);
  const itensDoPreco = items.filter((i) => i.preco === aberto);

  return (
    <section aria-label="Riqueza">
      <div className="mb-3 flex items-end justify-between border-b-2 border-primary pb-2">
        <h3 className="font-display text-lg uppercase text-primary">Riqueza</h3>
        <span className="font-display text-2xl uppercase leading-none text-white">{categoria.nome}</span>
      </div>

      <div className="grid grid-cols-7 border border-primary/40" role="group" aria-label="Categoria de riqueza">
        {CATEGORIAS_RIQUEZA.map((c, i) => (
          <button
            key={c.nivel}
            type="button"
            title={c.nome}
            aria-label={`Categoria ${c.nivel}: ${c.nome}`}
            aria-pressed={c.nivel === categoria.nivel}
            onClick={() => onChange(c.nivel)}
            className={`eq-cmd min-h-0 py-2 ${c.nivel === categoria.nivel ? 'eq-cmd-hot' : ''} ${i ? 'border-l border-primary/30' : ''}`}
          >
            {c.nivel}
          </button>
        ))}
      </div>
      <p className="mt-2 font-mono text-[11px] leading-snug text-white/60">{categoria.descricao}</p>

      <div className="mt-3 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-white/50">Espaços de compra por preço</div>
      <div className="mt-1 grid grid-cols-6 border border-primary/40">
        {PRECOS.slice(1).map((p, i) => {
          const total = categoria.espacos[i];
          const passou = semEspaco[i] > 0;
          return (
            <button
              key={p.valor}
              type="button"
              aria-expanded={aberto === p.valor}
              aria-label={`Preço ${p.rotulo}, ${p.nome}: ${ocupados[i]} de ${total === Infinity ? 'infinitos' : total} espaços usados${passou ? `, ${semEspaco[i]} sem espaço` : ''}`}
              onClick={() => setAberto(aberto === p.valor ? null : p.valor)}
              className={`flex flex-col items-center gap-1 py-2 transition-colors hover:bg-primary/15 ${i ? 'border-l border-primary/30' : ''} ${aberto === p.valor ? 'bg-primary/20' : ''}`}
            >
              <span className={`font-display text-xl leading-none ${total || passou ? 'text-primary' : 'text-primary/35'}`}>{p.rotulo}</span>
              <span className={`font-mono text-xs font-bold ${total ? 'text-white' : 'text-white/30'}`}>
                {total === 0 ? '—' : `${ocupados[i]}/${total === Infinity ? '∞' : total}`}
              </span>
              {passou && <span className="bg-primary px-1 font-mono text-[10px] font-bold text-black">+{semEspaco[i]}</span>}
            </button>
          );
        })}
      </div>

      {guia && (
        <div className="border border-t-0 border-primary/40 p-2 font-mono text-[11px] leading-snug text-white/70">
          <b className="uppercase text-primary">{guia.nome}.</b> {guia.guia}
          {itensDoPreco.length > 0 && <p className="mt-1 text-white">{itensDoPreco.map((i) => i.name).join(', ')}</p>}
        </div>
      )}

      {(faltando > 0 || semPreco > 0) && (
        <p className="mt-2 font-mono text-[11px] text-white/60">
          {faltando > 0 && <span className="font-bold text-primary">{faltando === 1 ? '1 item sem espaço. ' : `${faltando} itens sem espaço. `}</span>}
          {semPreco > 0 && (semPreco === 1 ? '1 item sem preço preenchido.' : `${semPreco} itens sem preço preenchido.`)}
        </p>
      )}
    </section>
  );
}
