import { useEffect, useState } from 'react';
import { Minus, Plus, Trash2 } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { INSANITY_DIE_FONT } from '@/utils/dice';
import { RELACAO_GRAU_MAX, RELACAO_GRAU_MIN, type RelacaoEfeito } from '@/data/relacoes';
import {
  RELACAO_NOME_MAX,
  criarRelacao,
  efeitosDoGrau,
  grauInfo,
  invocarRelacao,
  liberarRelacao,
  mudarGrau,
  novaMissao,
  removerRelacao,
  renomearRelacao,
  rolarMotivar,
  type Relacao,
} from '@/utils/relacoes';

// Relações no painel de insanidade (no lugar de Fobias e Manias, por enquanto).
// A regra fica em utils/relacoes; aqui só a lista, o grau e a escolha do benefício.
// Só "meu teste" é automático (o dado entra no próximo teste); o resto mostra o efeito
// numa animação curta para o jogador anunciar na mesa.

interface RelationsSectionProps {
  relacoes: Relacao[];
  onChange: (update: (relacoes: Relacao[]) => Relacao[]) => void;
}

/** Quanto tempo o carimbo do efeito fica sobre o cartão (tempo real). */
const EFEITO_MS = 2600;

interface EfeitoMostrado {
  key: number;
  relacaoId: string;
  titulo: string;
  sub: string;
}

const descreverEfeito = (efeito: RelacaoEfeito, r: Relacao): { titulo: string; detalhe: string } => {
  const info = grauInfo(r.grau);
  switch (efeito) {
    case 'teste':
      return { titulo: `+d${info.dado} no meu teste`, detalhe: `teste ligado a ${r.nome || 'esta pessoa'} · entra no próximo teste` };
    case 'ajudar':
      return { titulo: `Ajudar: +d${info.dado}`, detalhe: `no teste de ${r.nome || 'a pessoa'}, além do aumento de passo` };
    case 'motivar':
      return {
        titulo: `Motivar: ${(info.motivar ?? []).map((d) => `d${d}`).join(' + ')} PD`,
        detalhe: `gasta uma ação · ${r.nome || 'a pessoa'} recupera PD`,
      };
    case 'acao-extra':
      return { titulo: 'Ação extra', detalhe: `com ${r.nome || 'a pessoa'} em perigo · só para ajudar` };
  }
};

export default function RelationsSection({ relacoes, onChange }: RelationsSectionProps) {
  const [showForm, setShowForm] = useState(false);
  const [novoNome, setNovoNome] = useState('');
  const [escolhendo, setEscolhendo] = useState<string | null>(null); // relação com os benefícios abertos
  const [apagando, setApagando] = useState<string | null>(null);
  const [efeito, setEfeito] = useState<EfeitoMostrado | null>(null);

  useEffect(() => {
    if (!efeito) return;
    const timer = window.setTimeout(() => setEfeito(null), EFEITO_MS);
    return () => window.clearTimeout(timer);
  }, [efeito]);

  const adicionar = () => {
    const nova = criarRelacao(novoNome, Date.now().toString());
    if (!nova) return;
    onChange((lista) => [...lista, nova]);
    setNovoNome('');
    setShowForm(false);
  };

  const usar = (r: Relacao, tipo: RelacaoEfeito) => {
    if (!invocarRelacao(relacoes, r.id, tipo)) return;
    onChange((lista) => invocarRelacao(lista, r.id, tipo) ?? lista);
    setEscolhendo(null);
    const info = grauInfo(r.grau);
    const nome = r.nome || 'a pessoa';
    let titulo = '';
    let sub = '';
    if (tipo === 'teste') {
      titulo = `+d${info.dado}`;
      sub = `no seu próximo teste · ${nome}`;
    } else if (tipo === 'ajudar') {
      titulo = `+d${info.dado} → ${nome}`;
      sub = 'além do aumento de passo · anuncie na mesa';
    } else if (tipo === 'motivar') {
      const rolagem = rolarMotivar(r.grau);
      titulo = `${nome} +${rolagem?.total ?? 0} PD`;
      sub = rolagem ? rolagem.dados.map((d) => `d${d.sides}: ${d.value}`).join(' · ') : '';
    } else {
      titulo = 'Ação extra';
      sub = `para ajudar ${nome}`;
    }
    setEfeito({ key: Date.now(), relacaoId: r.id, titulo, sub });
  };

  const algumaUsada = relacoes.some((r) => r.usada);

  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-3 border-b-2 border-(--insanity) pb-2">
        <h3 className="font-display text-lg text-(--insanity) uppercase">Relações</h3>
        <div className="flex gap-1">
          {algumaUsada && (
            <button
              onClick={() => onChange(novaMissao)}
              className="border border-(--insanity) text-(--insanity) px-2 py-1 text-xs uppercase font-bold hover:bg-(--insanity) hover:text-black transition-colors"
              title="Nova missão: todas as relações podem ser invocadas de novo"
            >
              Nova missão
            </button>
          )}
          <button
            onClick={() => setShowForm((prev) => !prev)}
            className="bg-(--insanity) text-black font-bold px-2 py-1 flex items-center gap-1 text-xs uppercase"
          >
            <Plus size={14} />
            Adicionar
          </button>
        </div>
      </div>

      {showForm && (
        <form
          className="flex gap-2 mb-3"
          onSubmit={(e) => {
            e.preventDefault();
            adicionar();
          }}
        >
          <input
            autoFocus
            type="text"
            value={novoNome}
            maxLength={RELACAO_NOME_MAX}
            onChange={(e) => setNovoNome(e.target.value)}
            className="flex-1 min-w-0 bg-black text-white text-sm border border-(--insanity) p-2 outline-none"
            placeholder="Nome da pessoa"
          />
          <button type="submit" disabled={!novoNome.trim()} className="bg-(--insanity) text-black font-bold px-3 text-xs uppercase disabled:opacity-40">
            Salvar
          </button>
        </form>
      )}

      {relacoes.length === 0 && !showForm && (
        <p className="text-[11px] font-mono text-white/45 leading-snug">
          Nenhuma relação ainda. Cada relação pode ser invocada uma vez por missão.
        </p>
      )}

      <div className="space-y-3">
        {relacoes.map((r) => {
          const info = grauInfo(r.grau);
          return (
            <div key={r.id} className={`relative bg-black border-2 p-2 space-y-2 ${r.usada ? 'border-(--insanity)/40' : 'border-(--insanity)'}`}>
              {/* Nome e apagar */}
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={r.nome}
                  maxLength={RELACAO_NOME_MAX}
                  onChange={(e) => onChange((lista) => renomearRelacao(lista, r.id, e.target.value))}
                  className="flex-1 min-w-0 bg-black text-white text-sm font-bold border-b border-(--insanity)/60 outline-none"
                  placeholder="Nome da pessoa"
                  aria-label="Nome da pessoa"
                />
                {apagando === r.id ? (
                  <div className="flex gap-1 shrink-0">
                    <button
                      onClick={() => {
                        onChange((lista) => removerRelacao(lista, r.id));
                        setApagando(null);
                      }}
                      className="bg-(--insanity) text-black text-[10px] font-bold uppercase px-2 py-0.5"
                    >
                      Apagar
                    </button>
                    <button onClick={() => setApagando(null)} className="border border-(--insanity) text-(--insanity) text-[10px] font-bold uppercase px-2 py-0.5">
                      Não
                    </button>
                  </div>
                ) : (
                  <button onClick={() => setApagando(r.id)} className="text-(--insanity) shrink-0" title="Apagar relação" aria-label="Apagar relação">
                    <Trash2 size={16} />
                  </button>
                )}
              </div>

              {/* Grau: − nome dado + */}
              <div className="flex items-center gap-2">
                <button
                  onClick={() => onChange((lista) => mudarGrau(lista, r.id, -1))}
                  disabled={r.grau <= RELACAO_GRAU_MIN}
                  className="w-7 h-7 shrink-0 border border-(--insanity) text-(--insanity) flex items-center justify-center disabled:opacity-30"
                  title="Diminuir o grau"
                  aria-label="Diminuir o grau"
                >
                  <Minus size={14} />
                </button>
                <div className="flex-1 min-w-0 text-center" title={info.descricao}>
                  <div className="flex items-baseline justify-center gap-1.5">
                    <span className="font-display text-xl uppercase leading-none text-white">{info.nome}</span>
                    <span className="text-lg leading-none text-(--insanity)" style={{ fontFamily: INSANITY_DIE_FONT }}>
                      d{info.dado}
                    </span>
                  </div>
                  <div className="flex justify-center gap-1 mt-1" aria-label={`Grau ${r.grau} de ${RELACAO_GRAU_MAX}`}>
                    {Array.from({ length: RELACAO_GRAU_MAX }, (_, i) => (
                      <span key={i} className={`w-1.5 h-1.5 rotate-45 border border-(--insanity) ${i < r.grau ? 'bg-(--insanity)' : ''}`} />
                    ))}
                  </div>
                </div>
                <button
                  onClick={() => onChange((lista) => mudarGrau(lista, r.id, 1))}
                  disabled={r.grau >= RELACAO_GRAU_MAX}
                  className="w-7 h-7 shrink-0 border border-(--insanity) text-(--insanity) flex items-center justify-center disabled:opacity-30"
                  title="Aumentar o grau"
                  aria-label="Aumentar o grau"
                >
                  <Plus size={14} />
                </button>
              </div>

              {/* Usar / estado do uso na missão */}
              {r.usada ? (
                <div className="flex items-center justify-between gap-2 border border-(--insanity)/30 px-2 py-1">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-white/60">
                    {r.dadoPendente ? `+d${r.dadoPendente} no próximo teste` : 'Usada nesta missão'}
                  </span>
                  <button
                    onClick={() => onChange((lista) => liberarRelacao(lista, r.id))}
                    className="text-[10px] font-bold uppercase text-(--insanity) underline-offset-2 hover:underline"
                    title={r.dadoPendente ? 'Desiste do dado e devolve o uso' : 'Devolve o uso (decisão do mestre ou engano)'}
                  >
                    {r.dadoPendente ? 'desistir' : 'liberar'}
                  </button>
                </div>
              ) : escolhendo === r.id ? (
                <div className="space-y-1">
                  {efeitosDoGrau(r.grau).map((tipo) => {
                    const { titulo, detalhe } = descreverEfeito(tipo, r);
                    return (
                      <button
                        key={tipo}
                        onClick={() => usar(r, tipo)}
                        className="w-full text-left border border-(--insanity) px-2 py-1.5 hover:bg-(--insanity)/15 transition-colors"
                      >
                        <div className="text-xs font-bold uppercase text-white">{titulo}</div>
                        <div className="text-[10px] font-mono text-white/55 leading-snug">{detalhe}</div>
                      </button>
                    );
                  })}
                  <button onClick={() => setEscolhendo(null)} className="w-full text-[10px] font-bold uppercase text-white/50 py-1">
                    Cancelar
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setEscolhendo(r.id)}
                  className="w-full bg-(--insanity) text-black font-bold py-1 uppercase text-xs"
                  title="Descreva o que sente pela pessoa e escolha um benefício do grau (uma vez por missão)"
                >
                  Usar relação
                </button>
              )}

              {/* Carimbo do efeito escolhido */}
              <AnimatePresence>
                {efeito?.relacaoId === r.id && (
                  <motion.button
                    type="button"
                    key={efeito.key}
                    onClick={() => setEfeito(null)}
                    className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-black/90 text-center"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0, transition: { duration: 0.3 } }}
                  >
                    <motion.div
                      className="heart-glitch font-display text-3xl uppercase leading-none text-white px-2"
                      data-text={efeito.titulo}
                      initial={{ scale: 1.35, filter: 'blur(8px)' }}
                      animate={{ scale: 1, filter: 'blur(0px)' }}
                      transition={{ duration: 0.45, ease: [0.2, 0.8, 0.2, 1] }}
                    >
                      {efeito.titulo}
                    </motion.div>
                    {efeito.sub && (
                      <motion.div
                        className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-white bg-black border-l-2 border-(--insanity) px-2 py-0.5 mt-2"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.2 }}
                      >
                        {efeito.sub}
                      </motion.div>
                    )}
                  </motion.button>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </div>
  );
}
