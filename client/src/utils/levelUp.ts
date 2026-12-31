// Criação da ficha (nível 1) e level up (regra em docs/regras/engenharia-reversa/03-niveis-e-progressao.md).
//
// PV e PD máximos continuam números salvos, que o jogador pode corrigir à mão: cada nível só soma o
// que ganhou. O histórico em `progressao` guarda as escolhas para desfazer o último nível.

import { PROFILES, availableRanks, findProfileAbility, type AbilityRank, type ProfileAbility, type ProfileId } from '@/data/profiles';
import { NIVEL_MAX, NIVEL_MIN } from '@/data/patamares';
import type { VocacaoId } from '@/data/vocacoes';
import { ATTRIBUTE_DICE, PERICIA_DICE, shiftAttributeDie, shiftPericiaDie } from '@/utils/dice';
import { patamarDoNivel } from '@/utils/nivel';
import { abilityToSkillFields, analysisMax, createProfileState, getCoreRank, impetoCapacity, swapCoreSkill, type ProfileState } from '@/utils/profiles';
import { createNex, sincronizarBonusNex, type NexState } from '@/utils/nex';
import { somarRecurso } from '@/utils/vitality';
import { bonusRecursos, efeitoPerito, syncCartaVocacao } from '@/utils/vocacoes';

export type Atributo = 'físico' | 'mental' | 'emoção';
export type DistribuicaoId = 'forte' | 'equilibrado' | 'resoluto';

export interface Distribuicao {
  id: DistribuicaoId;
  nome: string;
  pv: number;
  pd: number;
}

export const DISTRIBUICOES: readonly Distribuicao[] = [
  { id: 'forte', nome: 'Forte', pv: 4, pd: 2 },
  { id: 'equilibrado', nome: 'Equilibrado', pv: 3, pd: 3 },
  { id: 'resoluto', nome: 'Resoluto', pv: 2, pd: 4 },
];

export const PONTOS_PERICIA = 2;
/** Aumentos de passo na criação: todos os atributos começam em d6. */
export const AUMENTOS_INICIAIS = 2;
const ATRIBUTO_INICIAL = 6;
const ATRIBUTOS: Atributo[] = ['físico', 'mental', 'emoção'];

const distribuicao = (id: DistribuicaoId) => DISTRIBUICOES.find((d) => d.id === id)!;

/** O que o nível alcançado dá, além de PV, PD e pontos de perícia. */
export const ganhosDoNivel = (nivel: number) => ({
  treinamento: nivel >= 3 && nivel % 2 === 1,
  atributo: nivel === 4 || nivel === 8,
});

export interface PassoNivel {
  nivel: number;
  distribuicao: DistribuicaoId;
  /** PV e PD somados ao máximo (distribuição + aumento de atributo; sem o bônus da vocação). */
  pv: number;
  pd: number;
  /** Ids das perícias que subiram um passo (o mesmo id duas vezes = dois passos). */
  pericias: string[];
  /** Id da habilidade de perfil aprendida ou aprimorada. */
  treinamento?: string;
  atributo?: Atributo;
}

export interface Progressao {
  /** false = ficha nova, ainda sem as escolhas do nível 1. */
  criada: boolean;
  historico: PassoNivel[];
  /** Quanto dos máximos atuais veio de Robusto/Resoluto. */
  bonusVocacao: { pv: number; pd: number };
}

export const createProgressao = (): Progressao => ({ criada: false, historico: [], bonusVocacao: { pv: 0, pd: 0 } });

interface SkillLike {
  catalogId?: string;
  rank?: AbilityRank;
}

/** O pedaço da ficha que o level up lê e muda. */
export interface FichaNivel<S extends SkillLike = SkillLike> {
  nivel: number;
  vocation: VocacaoId | '';
  vocacaoEscolha: string;
  attributes: Record<Atributo, number>;
  pericias: Array<{ id: string; name: string; training: number; field?: string }>;
  skills: S[];
  hp: { current: number; max: number };
  sanity: { current: number; max: number };
  profile: ProfileState;
  progressao: Progressao;
  /** Os máximos também levam o bônus do NEX (utils/nex). */
  nex?: NexState;
}

type MakeSkill<S> = (fields: ReturnType<typeof abilityToSkillFields>) => S;

// ---------- salvamento ----------

const inteiro = (v: unknown) => Math.round(Number(v)) || 0;

/** Ficha salva antes do level up conta como já criada e mantém os valores que tem. */
export function normalizeProgressao(raw: unknown, vocation: VocacaoId | '', nivel: number): Progressao {
  if (typeof raw !== 'object' || raw === null) {
    return { criada: true, historico: [], bonusVocacao: bonusRecursos(vocation, patamarDoNivel(nivel).id) };
  }
  const r = raw as Record<string, any>;
  const historico = (Array.isArray(r.historico) ? r.historico : []).filter(
    (p: any) =>
      p && typeof p === 'object' && Number.isInteger(p.nivel) && Array.isArray(p.pericias) &&
      DISTRIBUICOES.some((d) => d.id === p.distribuicao),
  ) as Array<Record<string, any>>;
  return {
    criada: r.criada !== false,
    historico: historico.map((p) => ({
      nivel: p.nivel,
      distribuicao: p.distribuicao,
      pv: inteiro(p.pv),
      pd: inteiro(p.pd),
      pericias: p.pericias.filter((id: unknown) => typeof id === 'string'),
      ...(findProfileAbility(p.treinamento) ? { treinamento: p.treinamento } : {}),
      ...(ATRIBUTOS.includes(p.atributo) ? { atributo: p.atributo } : {}),
    })),
    bonusVocacao: { pv: inteiro(r.bonusVocacao?.pv), pd: inteiro(r.bonusVocacao?.pd) },
  };
}

// ---------- PV e PD ----------

/** Acerta os máximos com o bônus de Robusto/Resoluto. Chame ao mudar a vocação ou o nível. */
export function sincronizarBonusVocacao<F extends Pick<FichaNivel, 'nivel' | 'vocation' | 'hp' | 'sanity' | 'progressao'>>(ficha: F): F {
  const antes = ficha.progressao.bonusVocacao;
  const agora = bonusRecursos(ficha.vocation, patamarDoNivel(ficha.nivel).id);
  if (antes.pv === agora.pv && antes.pd === agora.pd) return ficha;
  return {
    ...ficha,
    hp: somarRecurso(ficha.hp, agora.pv - antes.pv),
    sanity: somarRecurso(ficha.sanity, agora.pd - antes.pd),
    progressao: { ...ficha.progressao, bonusVocacao: agora },
  };
}

/** Os dois bônus que dependem de nível, vocação e atributos. */
function sincronizarBonus<F extends FichaNivel<any>>(ficha: F): F {
  const comVocacao = sincronizarBonusVocacao(ficha);
  return comVocacao.nex ? sincronizarBonusNex({ ...comVocacao, nex: comVocacao.nex }) : comVocacao;
}

// ---------- opções de cada escolha ----------

/** Passos que a perícia ainda pode subir no patamar (0 para a perícia do Perito: o dado vem da vocação). */
export function passosLivres(ficha: Pick<FichaNivel, 'vocation' | 'vocacaoEscolha'>, pericia: { id: string; training: number }, nivel: number): number {
  const patamar = patamarDoNivel(nivel);
  if (efeitoPerito(ficha.vocation, ficha.vocacaoEscolha, patamar.id)?.periciaId === pericia.id) return 0;
  return PERICIA_DICE.filter((d) => d > pericia.training && d <= patamar.dadoPericia).length;
}

/** Pontos que dá para gastar (menos de 2 só se quase tudo já estiver no limite). */
export const pontosDisponiveis = (ficha: Pick<FichaNivel, 'vocation' | 'vocacaoEscolha' | 'pericias'>, nivel: number): number =>
  Math.min(PONTOS_PERICIA, ficha.pericias.reduce((soma, p) => soma + passosLivres(ficha, p, nivel), 0));

export const atributosAumentaveis = (attributes: Record<Atributo, number>, nivel: number): Atributo[] =>
  ATRIBUTOS.filter((a) => attributes[a] < patamarDoNivel(nivel).dadoAtributo);

export interface OpcaoTreinamento {
  ability: ProfileAbility;
  de: AbilityRank | null; // null = aprender
  para: AbilityRank;
}

/** Habilidades do perfil que podem ser aprendidas ou aprimoradas (a principal conta como Base mesmo sem a carta). */
export function opcoesTreinamento(profile: ProfileState, skills: SkillLike[]): OpcaoTreinamento[] {
  if (!profile.id) return [];
  const { core, abilities } = PROFILES[profile.id];
  return [core, ...abilities].flatMap((ability) => {
    const carta = skills.find((s) => s.catalogId === ability.id);
    const de = carta ? carta.rank ?? 'base' : ability.core ? 'base' : null;
    const ranks = availableRanks(ability);
    const para = ranks[de ? ranks.indexOf(de) + 1 : 0];
    return para ? [{ ability, de, para }] : [];
  });
}

/** Aprende ou aprimora uma habilidade (level up ou Treinamento dado pelo mestre). */
export function treinar<S extends SkillLike>(profile: ProfileState, skills: S[], abilityId: string, makeSkill: MakeSkill<S>): S[] {
  const opcao = opcoesTreinamento(profile, skills).find((o) => o.ability.id === abilityId);
  if (!opcao) return skills;
  const fields = abilityToSkillFields(opcao.ability, opcao.para);
  return skills.some((s) => s.catalogId === abilityId)
    ? skills.map((s) => (s.catalogId === abilityId ? { ...s, ...fields } : s))
    : [...skills, makeSkill(fields)];
}

/** Volta um nível da habilidade; no Base, a carta sai (menos a principal do perfil). */
function destreinar<S extends SkillLike>(skills: S[], abilityId: string): S[] {
  const ability = findProfileAbility(abilityId);
  if (!ability) return skills;
  return skills.flatMap((s) => {
    if (s.catalogId !== abilityId) return [s];
    const ranks = availableRanks(ability);
    const anterior = ranks[ranks.indexOf(s.rank ?? 'base') - 1];
    if (anterior) return [{ ...s, ...abilityToSkillFields(ability, anterior) }];
    return ability.core ? [s] : [];
  });
}

/** Ímpeto e marcadores não passam do limite do nível atual da habilidade principal. */
export function limitarRecursos(profile: ProfileState, skills: SkillLike[]): ProfileState {
  const rank = getCoreRank(profile, skills);
  return {
    ...profile,
    impeto: Math.min(profile.impeto, impetoCapacity(rank)),
    analysisMarkers: Math.min(profile.analysisMarkers, analysisMax(rank)),
  };
}

// ---------- level up ----------

export interface EscolhasNivel {
  distribuicao: DistribuicaoId | null;
  pericias: string[];
  treinamento: string | null;
  atributo: Atributo | null;
}

export const ESCOLHAS_VAZIAS: EscolhasNivel = { distribuicao: null, pericias: [], treinamento: null, atributo: null };

/** Ganho de PV e PD do nível, sem o bônus da vocação. */
export function ganhoRecursos(attributes: Record<Atributo, number>, escolhas: Pick<EscolhasNivel, 'distribuicao' | 'atributo'>) {
  const base = escolhas.distribuicao ? distribuicao(escolhas.distribuicao) : { pv: 0, pd: 0 };
  const a = escolhas.atributo;
  // a base de PV é o valor do Físico e a de PD, o da Emoção: o aumento acompanha
  const aumento = a ? shiftAttributeDie(attributes[a], 1) - attributes[a] : 0;
  return { pv: base.pv + (a === 'físico' ? aumento : 0), pd: base.pd + (a === 'emoção' ? aumento : 0) };
}

const mudarPericias = <P extends { id: string; training: number }>(pericias: P[], ids: string[], sentido: 1 | -1): P[] =>
  pericias.map((p) => {
    const passos = ids.filter((id) => id === p.id).length;
    return passos ? { ...p, training: shiftPericiaDie(p.training, passos * sentido) } : p;
  });

export function subirNivel<S extends SkillLike, F extends FichaNivel<S>>(ficha: F, escolhas: EscolhasNivel, makeSkill: MakeSkill<S>): F {
  return escolhas.distribuicao ? previaNivel(ficha, escolhas, makeSkill) : ficha;
}

/** Como a ficha fica com as escolhas feitas até agora (a distribuição ainda pode faltar). */
export function previaNivel<S extends SkillLike, F extends FichaNivel<S>>(ficha: F, escolhas: EscolhasNivel, makeSkill: MakeSkill<S>): F {
  if (ficha.nivel >= NIVEL_MAX) return ficha;
  const nivel = ficha.nivel + 1;
  const ganhos = ganhosDoNivel(nivel);
  const atributo = ganhos.atributo ? escolhas.atributo : null;
  const treinamento = ganhos.treinamento ? escolhas.treinamento : null;
  const { pv, pd } = ganhoRecursos(ficha.attributes, { ...escolhas, atributo });
  const passo: PassoNivel = {
    nivel,
    distribuicao: escolhas.distribuicao ?? 'equilibrado',
    pv,
    pd,
    pericias: escolhas.pericias,
    ...(treinamento ? { treinamento } : {}),
    ...(atributo ? { atributo } : {}),
  };
  return sincronizarBonus({
    ...ficha,
    nivel,
    hp: somarRecurso(ficha.hp, pv),
    sanity: somarRecurso(ficha.sanity, pd),
    attributes: atributo ? { ...ficha.attributes, [atributo]: shiftAttributeDie(ficha.attributes[atributo], 1) } : ficha.attributes,
    pericias: mudarPericias(ficha.pericias, escolhas.pericias, 1),
    skills: treinamento ? treinar(ficha.profile, ficha.skills, treinamento, makeSkill) : ficha.skills,
    progressao: { ...ficha.progressao, criada: true, historico: [...ficha.progressao.historico, passo] },
  });
}

/** Último level up, se ainda for o do nível atual (nível corrigido à mão não tem o que desfazer). */
export function passoDesfazivel(ficha: Pick<FichaNivel, 'nivel' | 'progressao'>): PassoNivel | null {
  const ultimo = ficha.progressao.historico.at(-1);
  return ultimo && ultimo.nivel === ficha.nivel ? ultimo : null;
}

export function desfazerNivel<S extends SkillLike, F extends FichaNivel<S>>(ficha: F): F {
  const passo = passoDesfazivel(ficha);
  if (!passo) return ficha;
  const { atributo, treinamento } = passo;
  const skills = treinamento ? destreinar(ficha.skills, treinamento) : ficha.skills;
  return sincronizarBonus({
    ...ficha,
    nivel: Math.max(NIVEL_MIN, ficha.nivel - 1),
    hp: somarRecurso(ficha.hp, -passo.pv),
    sanity: somarRecurso(ficha.sanity, -passo.pd),
    attributes: atributo ? { ...ficha.attributes, [atributo]: shiftAttributeDie(ficha.attributes[atributo], -1) } : ficha.attributes,
    pericias: mudarPericias(ficha.pericias, passo.pericias, -1),
    skills,
    profile: limitarRecursos(ficha.profile, skills),
    progressao: { ...ficha.progressao, historico: ficha.progressao.historico.slice(0, -1) },
  });
}

// ---------- criação (nível 1) ----------

export interface Identidade {
  profileId: ProfileId | null;
  vocation: VocacaoId | '';
  vocacaoEscolha: string;
}

/** Perfil e vocação escolhidos na criação, já com as cartas deles. */
export function comIdentidade<S extends SkillLike & { id: string }, F extends FichaNivel<S>>(
  ficha: F,
  { profileId, vocation, vocacaoEscolha }: Identidade,
  makeSkill: (fields: { name: string; origin: string; cost: string; effect: string; catalogId: string; rank?: AbilityRank }) => S,
): F {
  return {
    ...ficha,
    profile: profileId === ficha.profile.id ? ficha.profile : createProfileState(profileId),
    vocation,
    vocacaoEscolha,
    skills: syncCartaVocacao(swapCoreSkill(ficha.skills, ficha.profile.id, profileId, makeSkill), vocation, makeSkill),
  };
}

export interface EscolhasCriacao {
  /** Aumentos de passo por atributo (somam AUMENTOS_INICIAIS). */
  aumentos: Record<Atributo, number>;
  pericias: string[];
  distribuicao: DistribuicaoId | null;
}

export const CRIACAO_VAZIA: EscolhasCriacao = { aumentos: { físico: 0, mental: 0, emoção: 0 }, pericias: [], distribuicao: null };

export function atributosIniciais(aumentos: Record<Atributo, number>): Record<Atributo, number> {
  const dado = (a: Atributo) => ATTRIBUTE_DICE[ATTRIBUTE_DICE.indexOf(ATRIBUTO_INICIAL) + aumentos[a]];
  return { físico: dado('físico'), mental: dado('mental'), emoção: dado('emoção') };
}

/**
 * Perícias treinadas (d6) na criação: o valor de Mente + os 2 pontos do nível 1. No Iniciante o
 * máximo é d6, então cada ponto só pode treinar mais uma perícia.
 */
export const periciasIniciais = (aumentos: Record<Atributo, number>): number => atributosIniciais(aumentos).mental + PONTOS_PERICIA;

export function criarPersonagem<F extends FichaNivel>(ficha: F, escolhas: EscolhasCriacao): F {
  return escolhas.distribuicao ? previaCriacao(ficha, escolhas) : ficha;
}

/** Como a ficha nova fica com as escolhas feitas até agora. */
export function previaCriacao<F extends FichaNivel>(ficha: F, escolhas: EscolhasCriacao): F {
  const attributes = atributosIniciais(escolhas.aumentos);
  const vida = escolhas.distribuicao ? distribuicao(escolhas.distribuicao) : { pv: 0, pd: 0 };
  const pv = attributes.físico + vida.pv;
  const pd = attributes.emoção + vida.pd;
  return sincronizarBonus({
    ...ficha,
    nivel: NIVEL_MIN,
    attributes,
    pericias: ficha.pericias.map((p) => ({ ...p, training: escolhas.pericias.includes(p.id) ? 6 : 4 })),
    hp: { current: pv, max: pv },
    sanity: { current: pd, max: pd },
    progressao: { criada: true, historico: [], bonusVocacao: { pv: 0, pd: 0 } },
    ...(ficha.nex ? { nex: { ...ficha.nex, bonus: createNex().bonus } } : {}),
  });
}
