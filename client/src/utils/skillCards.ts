// Cartas de habilidade ("figurinhas"): dados que a carta mostra, sem React nem canvas.
// A arte é gerada a partir de uma semente fixa por habilidade, então a mesma
// habilidade sempre tem a mesma carta.

import {
  PROFILES,
  RANK_LABELS,
  abilityCost,
  findProfileAbility,
  type AbilityRank,
  type ProfileAbility,
  type ProfileId,
} from '@/data/profiles';
import { SKILL_ART } from '@/data/skillArt';
import { GRUPOS_PODER, PODERES, type PoderParanormal } from '@/data/elementos';
import { SIGILOS, type Sigilo } from '@/data/sigilos';
import type { VocacaoDefinition } from '@/data/vocacoes';
import type { PatamarInfo } from '@/data/patamares';
import { poderDaCarta } from '@/utils/nex';
import { opcoesDeEscolha, vocacaoDaCarta } from '@/utils/vocacoes';

export interface SkillCardModel {
  key: string; // id da habilidade do catálogo, ou "blank" / id da habilidade livre
  abilityId?: string;
  profile: ProfileId | null;
  name: string;
  tag: string; // etiqueta acima do nome
  stats: Array<{ label: string; value: string }>; // linha de 3 estatísticas
  color: string; // cor de destaque (perfil ou vermelho do tema)
  seed: number;
  core: boolean;
  image?: string; // ilustração própria (URL); sem ela, a arte é gerada
  selo?: string; // letra do selo redondo; sem ela, a do perfil
  sigilo?: Sigilo; // desenho no centro da arte gerada
  number?: string; // número na coleção do perfil, ex.: "03/09"
}

export const THEME_RED = '#ff1744';
/** Osso: separa a carta da vocação das cartas de perfil (laranja, azul, verde) e das livres (vermelho). */
export const VOCACAO_COLOR = '#ead7a8';

/** Hash FNV-1a de 32 bits: semente estável a partir de um texto. */
export function hashSeed(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** Gerador pseudoaleatório determinístico (mulberry32), valores em [0, 1). */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Custo curto para caber na carta ("Espaços de ímpeto" → "Ímpeto", "—" → "Livre"). */
export function shortCost(cost: string): string {
  const trimmed = cost.trim();
  if (!trimmed || trimmed === '—' || trimmed === '-' || trimmed === '0') return 'Livre';
  if (/espa[çc]os de [íi]mpeto/i.test(trimmed)) return 'Ímpeto';
  if (/^marcadores$/i.test(trimmed)) return 'Análise';
  return trimmed.length > 9 ? `${trimmed.slice(0, 8)}…` : trimmed;
}

export function cardFromAbility(ability: ProfileAbility, rank: AbilityRank = 'base'): SkillCardModel {
  const profile = PROFILES[ability.profile];
  const collection = [profile.core, ...profile.abilities];
  const position = collection.findIndex((a) => a.id === ability.id) + 1;
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    key: ability.id,
    abilityId: ability.id,
    profile: ability.profile,
    name: ability.name,
    tag: ability.core ? 'Habilidade de perfil' : profile.name,
    stats: [
      { label: 'Custo', value: shortCost(abilityCost(ability, rank)) },
      { label: 'Nível', value: RANK_LABELS[rank] },
      { label: 'Perfil', value: profile.name },
    ],
    color: profile.color,
    seed: hashSeed(ability.id),
    core: !!ability.core,
    image: SKILL_ART[ability.id],
    number: position > 0 ? `${pad(position)}/${pad(collection.length)}` : undefined,
  };
}

/** O que a carta da vocação lê da ficha: o patamar e a escolha (atributo do Focado, perícia do Perito). */
export interface VocacaoNaFicha {
  patamar: PatamarInfo;
  escolha: string;
}

export function cardFromVocacao(vocacao: VocacaoDefinition, { patamar, escolha }: VocacaoNaFicha): SkillCardModel {
  const escolhido = opcoesDeEscolha(vocacao).find((o) => o.id === escolha)?.nome;
  return {
    key: `vocacao.${vocacao.id}`,
    profile: null,
    name: vocacao.nome,
    tag: escolhido ? `Vocação · ${escolhido}` : 'Vocação',
    stats: [
      { label: 'Custo', value: shortCost(vocacao.custos?.[patamar.id] ?? '') },
      { label: 'Patamar', value: patamar.nome },
      { label: 'Origem', value: 'Vocação' },
    ],
    color: VOCACAO_COLOR,
    seed: hashSeed(`vocacao.${vocacao.id}`),
    core: true,
  };
}

const LIMITE_CURTO = { rodada: '1/rodada', cena: '1/cena', interludio: '1/interlúdio' } as const;

/** Poder paranormal. A ilustração entra em data/skillArt.ts com o id do poder ("sangue.arma"). */
export function cardFromPoder(poder: PoderParanormal, marco?: number): SkillCardModel {
  const { nome, cor } = GRUPOS_PODER[poder.grupo];
  const mao = PODERES.filter((p) => p.grupo === poder.grupo);
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    key: poder.id,
    profile: null,
    name: poder.nome,
    tag: marco ? `Poder · NEX ${marco}%` : 'Poder paranormal',
    stats: [
      { label: 'Custo', value: poder.custo ? `${poder.custo.valor} ${poder.custo.recurso.toUpperCase()}` : 'Livre' },
      { label: 'Elemento', value: nome },
      { label: 'Uso', value: poder.limite ? LIMITE_CURTO[poder.limite] : 'Livre' },
    ],
    color: cor,
    seed: hashSeed(poder.id),
    core: false,
    image: SKILL_ART[poder.id],
    selo: nome[0],
    sigilo: SIGILOS[poder.id],
    number: `${pad(mao.indexOf(poder) + 1)}/${pad(mao.length)}`,
  };
}

/** Carta em branco: cria uma habilidade livre (nome, custo e efeito editáveis). */
export const BLANK_CARD: SkillCardModel = {
  key: 'blank',
  profile: null,
  name: 'Habilidade livre',
  tag: 'Carta em branco',
  stats: [
    { label: 'Custo', value: '?' },
    { label: 'Nível', value: '—' },
    { label: 'Origem', value: 'Livre' },
  ],
  color: THEME_RED,
  seed: hashSeed('blank'),
  core: false,
};

interface SkillLike {
  id: string;
  name: string;
  origin: string;
  cost: string;
  catalogId?: string;
  rank?: AbilityRank;
}

/** Carta de uma habilidade já na ficha (do catálogo ou livre). */
export function cardFromSkill(skill: SkillLike, naFicha?: VocacaoNaFicha): SkillCardModel {
  const vocacao = vocacaoDaCarta(skill.catalogId);
  if (vocacao && naFicha) return cardFromVocacao(vocacao, naFicha);
  const doNex = poderDaCarta(skill.catalogId);
  if (doNex) return cardFromPoder(doNex.poder, doNex.marco);
  const ability = findProfileAbility(skill.catalogId);
  if (ability) return cardFromAbility(ability, skill.rank ?? 'base');
  return {
    key: skill.id,
    profile: null,
    name: skill.name || 'Habilidade',
    tag: 'Habilidade livre',
    stats: [
      { label: 'Custo', value: shortCost(skill.cost || '') },
      { label: 'Nível', value: '—' },
      { label: 'Origem', value: skill.origin?.trim() ? skill.origin.trim().slice(0, 10) : 'Livre' },
    ],
    color: THEME_RED,
    // semente pelo id: a arte não muda enquanto o jogador digita o nome
    seed: hashSeed(skill.id),
    core: false,
  };
}

/** Cartas da vitrine: habilidades do perfil (a de perfil primeiro) e, por último, a carta em branco. */
export function pickerCards(
  profileId: ProfileId | null,
  knownAbilityIds: string[],
): Array<{ card: SkillCardModel; known: boolean }> {
  const abilities = profileId ? [PROFILES[profileId].core, ...PROFILES[profileId].abilities] : [];
  return [
    ...abilities.map((ability) => ({ card: cardFromAbility(ability), known: knownAbilityIds.includes(ability.id) })),
    { card: BLANK_CARD, known: false },
  ];
}
