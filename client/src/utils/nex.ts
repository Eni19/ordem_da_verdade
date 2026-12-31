// NEX, a exposição paranormal: um segundo nível, de 10 em 10% até 99%.
// Regra em docs/regras/engenharia-reversa/09-paranormal-e-nex.md.
//
// Como no level up, PV e PD máximos continuam números salvos: `bonus` guarda quanto deles veio do
// NEX, e `sincronizarBonusNex` soma só a diferença. Afinidade e alterações ainda não existem aqui.

import { GRUPOS_PODER, findPoder, type PoderParanormal } from '@/data/elementos';
import { somarRecurso } from '@/utils/vitality';

export const MARCOS_NEX = [10, 20, 30, 40, 50, 60, 70, 80, 90, 99] as const;
/** Até onde a ficha deixa subir por enquanto (pedido do autor: focar até 60%). */
export const NEX_LIMITE = 60;
/** PV e PD de cada marco. */
export const RECURSOS_POR_MARCO = 2;
/** Marco da afinidade: não dá poder paranormal. */
export const MARCO_AFINIDADE = 50;

export interface PoderAprendido {
  marco: number;
  /** Id do catálogo (data/elementos). */
  id: string;
}

export interface NexState {
  valor: number;
  poderes: PoderAprendido[];
  bonus: { pv: number; pd: number };
}

/** O pedaço da ficha que o NEX lê e muda. */
export interface FichaNex {
  attributes: { físico: number; mental: number; emoção: number };
  hp: { current: number; max: number };
  sanity: { current: number; max: number };
  nex: NexState;
}

export const createNex = (): NexState => ({ valor: 0, poderes: [], bonus: { pv: 0, pd: 0 } });

/** Leva qualquer número ao marco mais próximo por baixo (0 = sem exposição). */
export const marcoDe = (valor: number): number => [...MARCOS_NEX].reverse().find((m) => m <= valor) ?? 0;

export const daPoder = (marco: number): boolean => marco !== MARCO_AFINIDADE;

export const marcosAlcancados = (valor: number): number[] => MARCOS_NEX.filter((m) => m <= valor);

export function normalizeNex(raw: unknown): NexState {
  if (typeof raw !== 'object' || raw === null) return createNex();
  const r = raw as Record<string, any>;
  const valor = marcoDe(Number(r.valor) || 0);
  const poderes: PoderAprendido[] = [];
  for (const p of Array.isArray(r.poderes) ? r.poderes : []) {
    const poder = findPoder(p?.id);
    if (!poder) continue;
    if (!marcosAlcancados(valor).includes(p.marco) || !daPoder(p.marco) || poderes.some((o) => o.marco === p.marco)) continue;
    poderes.push({ marco: p.marco, id: poder.id });
  }
  return {
    valor,
    poderes,
    bonus: { pv: Math.round(Number(r.bonus?.pv)) || 0, pd: Math.round(Number(r.bonus?.pd)) || 0 },
  };
}

// ---------- PV e PD ----------

export function bonusNex({ valor }: NexState): { pv: number; pd: number } {
  const total = marcosAlcancados(valor).length * RECURSOS_POR_MARCO;
  return { pv: total, pd: total };
}

/** Acerta os máximos com o NEX. Chame ao mudar o NEX e ao carregar a ficha. */
export function sincronizarBonusNex<F extends Pick<FichaNex, 'hp' | 'sanity' | 'nex'>>(ficha: F): F {
  const antes = ficha.nex.bonus;
  const agora = bonusNex(ficha.nex);
  if (antes.pv === agora.pv && antes.pd === agora.pd) return ficha;
  return {
    ...ficha,
    hp: somarRecurso(ficha.hp, agora.pv - antes.pv),
    sanity: somarRecurso(ficha.sanity, agora.pd - antes.pd),
    nex: { ...ficha.nex, bonus: agora },
  };
}

// ---------- subir e recuar ----------

export const proximoMarco = (valor: number): number | null => {
  const proximo = MARCOS_NEX.find((m) => m > valor);
  return proximo && proximo <= NEX_LIMITE ? proximo : null;
};

export function subirNex<F extends FichaNex>(ficha: F): F {
  const valor = proximoMarco(ficha.nex.valor);
  return valor ? sincronizarBonusNex({ ...ficha, nex: { ...ficha.nex, valor } }) : ficha;
}

/** Volta um marco e esquece o poder que veio dele. */
export function recuarNex<F extends FichaNex>(ficha: F): F {
  const { valor, poderes } = ficha.nex;
  if (!valor) return ficha;
  return sincronizarBonusNex({
    ...ficha,
    nex: { ...ficha.nex, valor: marcoDe(valor - 1), poderes: poderes.filter((p) => p.marco !== valor) },
  });
}

// ---------- poderes ----------

export const poderDoMarco = (nex: NexState, marco: number): PoderAprendido | undefined =>
  nex.poderes.find((p) => p.marco === marco);

/** Marcos já alcançados que ainda não têm poder escolhido. */
export const marcosPendentes = (nex: NexState): number[] =>
  marcosAlcancados(nex.valor).filter((m) => daPoder(m) && !poderDoMarco(nex, m));

/** Por que o poder não pode ser aprendido neste marco, ou null se pode. */
export function bloqueioPoder(ficha: Pick<FichaNex, 'nex' | 'attributes'>, poder: PoderParanormal, marco: number): string | null {
  const outros = ficha.nex.poderes.filter((p) => p.id === poder.id && p.marco !== marco);
  if (!outros.length) return null;
  if (!poder.repetivel) return `Já aprendido em ${outros[0].marco}%`;
  const limite = Math.floor(ficha.attributes.mental / 2);
  return outros.length >= limite ? `Limite de ${limite} rituais` : null;
}

/** Aprende o poder do marco (ou troca o que estava lá). Escolha inválida não muda nada. */
export function aprenderPoder<F extends Pick<FichaNex, 'nex' | 'attributes'>>(ficha: F, { marco, id }: PoderAprendido): F {
  const poder = findPoder(id);
  if (!poder || !daPoder(marco) || !marcosAlcancados(ficha.nex.valor).includes(marco)) return ficha;
  if (bloqueioPoder(ficha, poder, marco)) return ficha;
  const poderes = [...ficha.nex.poderes.filter((p) => p.marco !== marco), { marco, id }].sort((a, b) => a.marco - b.marco);
  return { ...ficha, nex: { ...ficha.nex, poderes } };
}

// ---------- cartas na área de habilidades ----------
// Cada poder aprendido tem uma carta em `skills` com catalogId "nex.<marco>.<id do poder>". Quem manda é
// `nex.poderes`: a carta só guarda o lugar dela na mesa, e o texto sai do catálogo.

export function poderDaCarta(catalogId: string | undefined): { marco: number; poder: PoderParanormal } | undefined {
  const [, marco, id] = catalogId?.match(/^nex\.(\d+)\.(.+)$/) ?? [];
  const poder = findPoder(id);
  return poder && { marco: Number(marco), poder };
}

const camposDaCarta = ({ marco, id }: PoderAprendido) => ({
  name: findPoder(id)?.nome ?? '',
  origin: `NEX ${marco}%`,
  cost: '',
  effect: '',
  catalogId: `nex.${marco}.${id}`,
});

/** Deixa na ficha só as cartas dos poderes aprendidos: a trocada fica no lugar da antiga, a nova vai para o fim. */
export function syncCartasNex<T extends { catalogId?: string }>(
  skills: T[],
  nex: NexState,
  makeSkill: (campos: ReturnType<typeof camposDaCarta>) => T,
): T[] {
  const faltam = new Map(nex.poderes.map((p) => [p.marco, p]));
  const lista = skills.flatMap((s) => {
    if (!s.catalogId?.startsWith('nex.')) return [s];
    const carta = poderDaCarta(s.catalogId);
    const atual = carta && faltam.get(carta.marco);
    if (!carta || !atual) return [];
    faltam.delete(carta.marco);
    return [atual.id === carta.poder.id ? s : makeSkill(camposDaCarta(atual))];
  });
  return [...lista, ...Array.from(faltam.values(), (p) => makeSkill(camposDaCarta(p)))];
}

/** Esquece o poder do marco sem mexer no NEX: o marco volta a ficar por escolher. */
export const esquecerPoder = (nex: NexState, marco: number): NexState => ({
  ...nex,
  poderes: nex.poderes.filter((p) => p.marco !== marco),
});

/** Cor do ponto do marco: a do elemento do poder. */
export const corDoMarco = (nex: NexState, marco: number): string =>
  GRUPOS_PODER[findPoder(poderDoMarco(nex, marco)?.id)?.grupo ?? 'geral'].cor;
