import { useEffect, useState } from 'react';
import { ArrowLeft, Plus, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { INSANITY_DIE_FONT } from '@/utils/dice';
import { RELACAO_GRAU_MAX, RELACAO_GRAUS, type RelacaoEfeito } from '@/data/relacoes';
import RelationsMenu, { type CarimboRelacao } from './RelationsMenu';
import {
  RELACAO_LIMITE,
  RELACAO_NOME_MAX,
  adicionarRelacao,
  definirGrau,
  desistirDoDado,
  grauInfo,
  invocarRelacao,
  removerRelacao,
  renomearRelacao,
  resumoDoGrau,
  rolarMotivar,
  type Relacao,
} from '@/utils/relacoes';

// Relações: a "aba" que abre no espaço vazio das perícias (Pericias.tsx), nas cores da ficha
// (.rel-scope). É um quadro de 12 vagas numeradas que ocupa a altura inteira das perícias: duas
// colunas de 6 a partir de lg (uma coluna de 12 no celular), uma vaga por laço: nome (e o que o
// grau dá) · tipo do laço com os slots do grau · usar. As vagas são fixas, então nada empurra nada:
// o novo laço se escreve na primeira vaga livre e "usar" abre o menu do laço (RelationsMenu, no
// molde do menu do coração) no mesmo espaço, para a aba nunca rolar nem mudar de tamanho. A regra fica em utils/relacoes: só "meu
// teste" é automático (o dado entra no próximo teste); o resto vira um carimbo para anunciar na mesa.

interface RelationsSectionProps {
  relacoes: Relacao[];
  onChange: (update: (relacoes: Relacao[]) => Relacao[]) => void;
  /** Volta para as perícias. */
  onVoltar: () => void;
}

/** Quanto tempo o carimbo do efeito fica antes de os efeitos fecharem (tempo real). */
const CARIMBO_MS = 2600;
const POR_COLUNA = RELACAO_LIMITE / 2;
const dieFont = { fontFamily: INSANITY_DIE_FONT };

const numeroDaVaga = (indice: number) => String(indice + 1).padStart(2, '0');

function LinhaRelacao({
  r,
  indice,
  onChange,
  onUsar,
}: {
  r: Relacao;
  indice: number;
  onChange: RelationsSectionProps['onChange'];
  onUsar: () => void;
}) {
  const info = grauInfo(r.grau);
  return (
    <div className="rel-vaga">
      <span className="rel-indice">{numeroDaVaga(indice)}</span>
      <div className="flex-1 min-w-0">
        <input
          type="text"
          value={r.nome}
          maxLength={RELACAO_NOME_MAX}
          onChange={(e) => onChange((lista) => renomearRelacao(lista, r.id, e.target.value))}
          className="rel-name w-full"
          placeholder="nome"
          aria-label="Nome da pessoa"
        />
        {/* nas colunas estreitas (lg) o resumo some: só o nome cabe */}
        <div className="font-mono text-[9px] uppercase tracking-[0.12em] text-(--rel-accent)/60 truncate mt-1 lg:hidden xl:block">
          {resumoDoGrau(r.grau)}
        </div>
      </div>

      {/* Tipo do laço em destaque e, embaixo, os slots do grau (tocar preenche até ali) e o dado pequeno */}
      <div className="w-[5.4rem] shrink-0" title={`${info.nome}: ${info.descricao}`}>
        <motion.div
          key={r.grau}
          className={`rel-tipo ${r.grau >= RELACAO_GRAU_MAX ? 'heart-glitch' : ''}`}
          data-text={info.nome}
          style={{ textShadow: `0 0 ${r.grau * 4}px color-mix(in srgb, var(--rel-accent) ${r.grau * 16}%, transparent)` }}
          initial={{ opacity: 0, y: 4, filter: 'blur(4px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          transition={{ duration: 0.3, ease: [0.2, 0.8, 0.2, 1] }}
        >
          {info.nome}
        </motion.div>
        <div className="flex items-center -ml-0.5" role="group" aria-label="Grau do laço">
          {RELACAO_GRAUS.map((g) => (
            <button
              key={g.grau}
              type="button"
              onClick={() => onChange((lista) => definirGrau(lista, r.id, g.grau))}
              className="rel-slot"
              data-filled={g.grau <= r.grau}
              aria-pressed={g.grau === r.grau}
              aria-label={`Grau ${g.grau}: ${g.nome}`}
              title={`${g.nome} · d${g.dado}`}
            >
              <span />
            </button>
          ))}
          <span className="ml-1 font-mono text-[9px] font-bold text-white/45">d{info.dado}</span>
        </div>
      </div>

      {/* Usar: abre os efeitos; com um dado guardado, mostra o dado pulsando */}
      <button
        type="button"
        onClick={onUsar}
        className={`rel-use ${r.dadoPendente ? 'rel-use-pending' : ''}`}
        title={r.dadoPendente ? `+d${r.dadoPendente} guardado para o próximo teste` : 'Invocar: diga o que sente e escolha um efeito'}
      >
        {r.dadoPendente ? <span style={dieFont}>+d{r.dadoPendente}</span> : 'usar'}
      </button>
    </div>
  );
}

/** Primeira vaga livre: "+ novo laço", ou o campo do nome enquanto o laço é criado. */
function VagaNova({
  indice,
  adicionando,
  nome,
  onComecar,
  onNome,
  onCriar,
  onCancelar,
}: {
  indice: number;
  adicionando: boolean;
  nome: string;
  onComecar: () => void;
  onNome: (nome: string) => void;
  onCriar: () => void;
  onCancelar: () => void;
}) {
  if (!adicionando) {
    return (
      <button type="button" onClick={onComecar} className="rel-vaga rel-vaga-nova group text-left">
        <span className="rel-indice">{numeroDaVaga(indice)}</span>
        <span className="flex items-center gap-1.5 font-display text-lg uppercase leading-none tracking-wide text-white/25 group-hover:text-(--rel-accent) transition-colors">
          <Plus size={14} strokeWidth={3} /> novo laço
        </span>
      </button>
    );
  }
  return (
    <form
      className="rel-vaga"
      onSubmit={(e) => {
        e.preventDefault();
        onCriar();
      }}
    >
      <span className="rel-indice">{numeroDaVaga(indice)}</span>
      <input
        autoFocus
        type="text"
        value={nome}
        maxLength={RELACAO_NOME_MAX}
        onChange={(e) => onNome(e.target.value)}
        onKeyDown={(e) => e.key === 'Escape' && onCancelar()}
        className="rel-name flex-1 min-w-0 border-b border-(--rel-accent)/60 focus:border-(--rel-accent)"
        placeholder="nome da pessoa"
        aria-label="Nome da pessoa"
      />
      <button type="submit" disabled={!nome.trim()} className="rel-use">
        criar
      </button>
      <button type="button" onClick={onCancelar} className="text-white/50 hover:text-(--rel-accent) p-1" aria-label="Cancelar">
        <X size={16} />
      </button>
    </form>
  );
}

export default function RelationsSection({ relacoes, onChange, onVoltar }: RelationsSectionProps) {
  const [adicionando, setAdicionando] = useState(false);
  const [novoNome, setNovoNome] = useState('');
  const [abertaId, setAbertaId] = useState<string | null>(null); // laço com os efeitos abertos
  const [apagando, setApagando] = useState(false);
  const [carimbo, setCarimbo] = useState<CarimboRelacao | null>(null);

  const aberta = relacoes.find((r) => r.id === abertaId) ?? null;
  const cheia = relacoes.length >= RELACAO_LIMITE;
  // 12 vagas fixas, em duas colunas de 6: o laço da vaga, ou nada (vaga livre)
  const colunas = [0, 1].map((c) => Array.from({ length: POR_COLUNA }, (_, i) => c * POR_COLUNA + i));

  // o carimbo fica um instante e os efeitos fecham sozinhos (e a aba volta às perícias)
  useEffect(() => {
    if (!carimbo) return;
    const timer = window.setTimeout(() => fecharEfeitos(), CARIMBO_MS);
    return () => window.clearTimeout(timer);
  }, [carimbo]);

  // depois de usar um efeito (com carimbo na tela), volta direto às perícias
  const fecharEfeitos = () => {
    const usado = carimbo !== null;
    setAbertaId(null);
    setCarimbo(null);
    setApagando(false);
    if (usado) onVoltar();
  };

  const abrirEfeitos = (id: string) => {
    setAdicionando(false);
    setAbertaId(id);
    setCarimbo(null);
    setApagando(false);
  };

  const cancelarNovo = () => {
    setAdicionando(false);
    setNovoNome('');
  };

  const adicionar = () => {
    const id = Date.now().toString();
    if (!adicionarRelacao(relacoes, novoNome, id)) return;
    onChange((lista) => adicionarRelacao(lista, novoNome, id) ?? lista);
    cancelarNovo();
  };

  const usar = (r: Relacao, efeito: RelacaoEfeito) => {
    if (!invocarRelacao(relacoes, r.id, efeito)) return;
    onChange((lista) => invocarRelacao(lista, r.id, efeito) ?? lista);
    const info = grauInfo(r.grau);
    const nome = r.nome.trim() || 'a pessoa';
    if (efeito === 'teste') {
      setCarimbo({ key: Date.now(), titulo: `+d${info.dado}`, sub: 'soma no seu próximo teste' });
    } else if (efeito === 'ajudar') {
      setCarimbo({ key: Date.now(), titulo: `+d${info.dado} → ${nome}`, sub: 'anuncie na mesa · além do passo' });
    } else if (efeito === 'motivar') {
      const rolagem = rolarMotivar(r.grau);
      setCarimbo({
        key: Date.now(),
        titulo: `${nome} +${rolagem?.total ?? 0} pd`,
        sub: rolagem ? rolagem.dados.map((d) => `d${d.sides} ${d.value}`).join(' · ') : '',
      });
    } else {
      setCarimbo({ key: Date.now(), titulo: 'Ação extra', sub: `para ajudar ${nome}` });
    }
  };

  return (
    <div className="rel-scope relative h-full">
      {/* Quadro: fica no lugar (só invisível) enquanto os efeitos de um laço estão abertos */}
      <div className={`h-full flex flex-col transition-[opacity,visibility] duration-200 ${aberta ? 'opacity-0 invisible' : ''}`}>
        {/* Cabeçalho: voltar · título · novo laço */}
        <div className="flex items-center gap-2.5 h-10 shrink-0 border-b border-(--rel-accent)/30">
          <button type="button" onClick={onVoltar} className="rel-voltar" title="Voltar às perícias" aria-label="Voltar às perícias">
            <ArrowLeft size={16} strokeWidth={2.5} />
          </button>
          <div className="heart-glitch font-display text-3xl leading-[0.8] uppercase text-(--rel-accent) mr-auto pt-1" data-text="Relações">
            Relações
          </div>
          <button
            type="button"
            onClick={() => setAdicionando(true)}
            disabled={cheia || adicionando}
            className="rel-add shrink-0"
            title={cheia ? `Limite de ${RELACAO_LIMITE} laços` : 'Novo laço: o nome da pessoa'}
          >
            <Plus size={12} strokeWidth={3} />
            <span>novo laço</span>
          </button>
        </div>

        {/* As 12 vagas dividem a altura toda: duas colunas de 6 a partir de lg, uma coluna de 12 no celular */}
        <div className="flex-1 min-h-0 grid grid-cols-1 grid-rows-2 lg:grid-cols-2 lg:grid-rows-1">
          {colunas.map((vagas, c) => (
            <div key={c} className={`min-h-0 min-w-0 grid grid-cols-1 grid-rows-6 ${c ? 'lg:border-l lg:border-(--rel-accent)/15 lg:pl-3 xl:pl-5' : 'lg:pr-3 xl:pr-5'}`}>
              {vagas.map((indice) => {
                const r = relacoes[indice];
                if (r) return <LinhaRelacao key={r.id} r={r} indice={indice} onChange={onChange} onUsar={() => abrirEfeitos(r.id)} />;
                if (indice === relacoes.length)
                  return (
                    <VagaNova
                      key="nova"
                      indice={indice}
                      adicionando={adicionando}
                      nome={novoNome}
                      onComecar={() => setAdicionando(true)}
                      onNome={setNovoNome}
                      onCriar={adicionar}
                      onCancelar={cancelarNovo}
                    />
                  );
                return (
                  <div key={`vaga-${indice}`} className="rel-vaga rel-vaga-livre" aria-hidden>
                    <span className="rel-indice">{numeroDaVaga(indice)}</span>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Menu do laço escolhido: no mesmo espaço do quadro, por cima dele */}
      <AnimatePresence>
        {aberta && (
          <RelationsMenu
            key={aberta.id}
            r={aberta}
            carimbo={carimbo}
            apagando={apagando}
            onFechar={fecharEfeitos}
            onUsar={(efeito) => usar(aberta, efeito)}
            onDesistir={() => onChange((lista) => desistirDoDado(lista, aberta.id))}
            onApagar={() => {
              if (!apagando) return setApagando(true);
              onChange((lista) => removerRelacao(lista, aberta.id));
              fecharEfeitos();
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
