// Cartas para ler e escolher, no lugar da lista de habilidades: perfil e vocação na criação,
// Treinamento no level up. Tocar vira a carta; o botão do verso escolhe.

import { useState } from 'react';
import { Check, RotateCw } from 'lucide-react';
import FrenteCarta from '@/components/FrenteCarta';
import TextoHabilidade from '@/components/TextoHabilidade';
import VocacaoPatamares from '@/components/VocacaoPatamares';
import { cardArtDataUrl } from '@/components/skillCardCanvas';
import type { PatamarInfo } from '@/data/patamares';
import { PROFILES, PROFILE_IDS, RANK_LABELS, abilityCost } from '@/data/profiles';
import { VOCACOES } from '@/data/vocacoes';
import type { OpcaoTreinamento } from '@/utils/levelUp';
import { cardFromAbility, cardFromVocacao, type SkillCardModel } from '@/utils/skillCards';

interface CartaOpcao {
  id: string;
  card: SkillCardModel;
  selo?: string;
  botao: string;
  verso: React.ReactNode;
}

interface Grupo {
  titulo?: string;
  cartas: CartaOpcao[];
}

function versoTreino({ ability, de, para }: OpcaoTreinamento, cor: string) {
  const custo = abilityCost(ability, para);
  const custoAntes = de ? abilityCost(ability, de) : custo;
  const nomeCusto = (c: string) => (c === '—' ? 'sem custo' : c);
  const temCusto = custo !== '—' || custoAntes !== '—';
  const custos = temCusto && (
    <p className="opacity-70">
      Custo: {custo === custoAntes ? custo : `${nomeCusto(custoAntes)} → ${nomeCusto(custo)}`}
    </p>
  );
  if (!de)
    return (
      <div className="space-y-2">
        <p>
          <TextoHabilidade ability={ability} rank={para} />
        </p>
        {custos}
      </div>
    );
  const rotulo = 'block text-[10px] font-bold uppercase';
  return (
    <div className="space-y-2">
      {/* como fica vem primeiro, com o que muda na cor do perfil; como está hoje, abaixo */}
      <p>
        <span className={rotulo} style={{ color: cor }}>
          Novo: {RANK_LABELS[para]}
        </span>
        <TextoHabilidade ability={ability} rank={para} cor={cor} />
      </p>
      {custos}
      <p className="border-t border-white/20 pt-2 opacity-60">
        <span className={rotulo}>Hoje: {RANK_LABELS[de]}</span>
        <TextoHabilidade ability={ability} rank={de} />
      </p>
    </div>
  );
}

export function gruposPerfil(): Grupo[] {
  return [
    {
      cartas: PROFILE_IDS.map((id) => {
        const { core, description, motto, name } = PROFILES[id];
        return {
          id,
          card: {
            ...cardFromAbility(core),
            name,
            tag: motto,
            number: undefined,
          },
          botao: 'Escolher',
          verso: (
            <div className="space-y-2">
              <p>{description}</p>
              <p>
                <span className="block text-[10px] font-bold uppercase" style={{ color: PROFILES[id].color }}>
                  {core.name}
                </span>
                <TextoHabilidade ability={core} rank="base" />
              </p>
            </div>
          ),
        };
      }),
    },
  ];
}

export function gruposVocacao(patamar: PatamarInfo): Grupo[] {
  return [
    {
      cartas: VOCACOES.map((v) => {
        const card = cardFromVocacao(v, { patamar, escolha: '' });
        return {
          id: v.id,
          card: { ...card, number: String(v.d10).padStart(2, '0') },
          botao: 'Escolher',
          verso: (
            <>
              <div className="-mx-0.5 mb-2">
                <VocacaoPatamares vocacao={v} patamar={patamar.id} cor={card.color} />
              </div>
              {v.regra}
            </>
          ),
        };
      }),
    },
  ];
}

export function gruposTreino(treinos: OpcaoTreinamento[]): Grupo[] {
  const cartas = (lista: OpcaoTreinamento[]): CartaOpcao[] =>
    lista.map((t) => {
      const card = cardFromAbility(t.ability, t.para);
      return {
        id: t.ability.id,
        card,
        selo: t.de ? `${RANK_LABELS[t.de]} → ${RANK_LABELS[t.para]}` : undefined,
        botao: t.de ? 'Aprimorar' : 'Aprender',
        verso: versoTreino(t, card.color),
      };
    });
  return [
    { titulo: 'Aprimorar', cartas: cartas(treinos.filter((t) => t.de)) },
    { titulo: 'Aprender', cartas: cartas(treinos.filter((t) => !t.de)) },
  ].filter((g) => g.cartas.length);
}

function Carta({
  opcao,
  ordem,
  virada,
  escolhida,
  apagada,
  onVirar,
  onEscolher,
}: {
  opcao: CartaOpcao;
  ordem: number;
  virada: boolean;
  escolhida: boolean;
  apagada: boolean;
  onVirar: () => void;
  onEscolher: () => void;
}) {
  const { card } = opcao;
  return (
    <div
      className="lvl-carta"
      data-escolhida={escolhida}
      data-apagada={apagada}
      style={
        {
          '--card-accent': card.color,
          animationDelay: `${ordem * 55}ms`,
        } as React.CSSProperties
      }
    >
      <div
        className={`skill-card ${virada ? 'is-flipped' : ''}`}
        onClick={(e) => !(e.target as HTMLElement).closest('button') && onVirar()}
      >
        <FrenteCarta card={card} arte={cardArtDataUrl(card)} oculta={virada} selo={opcao.selo}>
          {/* a frente também se vira pelo teclado */}
          <button
            type="button"
            onClick={onVirar}
            tabIndex={virada ? -1 : 0}
            className="absolute inset-0"
            aria-label={`Ler ${card.name}`}
          />
        </FrenteCarta>
        <div className="skill-card-face is-back flex flex-col gap-1.5 p-2.5" inert={!virada}>
          <h3 className="font-display text-xl uppercase leading-none">{card.name}</h3>
          <div className="min-h-0 flex-1 overflow-y-auto pr-1 font-mono text-[12px] leading-snug [scrollbar-color:#e0245e_transparent] [scrollbar-width:thin]">
            {opcao.verso}
          </div>
          <button
            type="button"
            aria-pressed={escolhida}
            onClick={onEscolher}
            className="flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-[6px] font-mono text-xs font-bold uppercase text-black transition-[filter] hover:brightness-125"
            style={{ backgroundColor: card.color }}
          >
            {escolhida ? (
              <>
                <Check size={14} /> Escolhida
              </>
            ) : (
              opcao.botao
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function CartasEscolha({
  grupos,
  escolhida,
  onEscolher,
  vazio,
}: {
  grupos: Grupo[];
  escolhida: string | null;
  onEscolher: (id: string) => void;
  vazio?: string;
}) {
  const [viradas, setViradas] = useState<Set<string>>(new Set());
  const todas = grupos.flatMap((g) => g.cartas.map((c) => c.id));
  const tudoVirado = todas.length > 0 && todas.every((id) => viradas.has(id));

  if (!todas.length)
    return <p className="border-2 border-primary bg-black p-8 text-center text-sm text-white/80">{vazio}</p>;

  let ordem = 0;
  return (
    <div className="border-2 border-primary bg-black p-3">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setViradas(tudoVirado ? new Set() : new Set(todas))}
          className="flex items-center gap-1.5 py-1 text-xs font-bold text-primary hover:text-white transition-colors"
        >
          <RotateCw size={13} /> {tudoVirado ? 'Ver as artes' : 'Virar todas para ler'}
        </button>
      </div>
      {/* no computador os grupos dividem a linha quando cabem */}
      <div className="md:flex md:flex-wrap md:justify-center md:gap-x-6">
        {grupos.map((grupo, i) => (
          <section key={grupo.titulo ?? i} className="min-w-0">
            {grupo.titulo && (
              <h3 className="mt-2 font-display text-xl uppercase leading-none text-primary">{grupo.titulo}</h3>
            )}
            <div className="lvl-mesa">
              {grupo.cartas.map((opcao) => (
                <Carta
                  key={opcao.id}
                  opcao={opcao}
                  ordem={ordem++}
                  virada={viradas.has(opcao.id)}
                  escolhida={escolhida === opcao.id}
                  apagada={!!escolhida && escolhida !== opcao.id}
                  onVirar={() =>
                    setViradas((v) => {
                      const novo = new Set(v);
                      if (!novo.delete(opcao.id)) novo.add(opcao.id);
                      return novo;
                    })
                  }
                  onEscolher={() => onEscolher(opcao.id)}
                />
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
