// Vocação do personagem: escolha, carta na área de habilidades e efeito do Perito.
//
// Na ficha: `vocation` = id da vocação ('' = nenhuma), `vocacaoEscolha` = atributo do Focado ou
// perícia do Perito, `ocupacao` = texto livre (a lista de ocupações ainda não existe).
// A carta fica em `skills` com catalogId "vocacao.<id>"; o texto dela sai do catálogo e do patamar.

import { VOCACOES, type VocacaoDefinition, type VocacaoId } from '@/data/vocacoes';
import { PERICIA_CATALOG } from '@/data/pericias';
import { PATAMARES, type Patamar } from '@/data/patamares';

const PREFIXO = 'vocacao.';

const semAcento = (texto: string) =>
  texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();

export const findVocacao = (id: unknown): VocacaoDefinition | undefined => VOCACOES.find((v) => v.id === id);

/** Vocação de uma carta da ficha (undefined = a carta não é de vocação). */
export const vocacaoDaCarta = (catalogId: string | undefined): VocacaoDefinition | undefined =>
  catalogId?.startsWith(PREFIXO) ? findVocacao(catalogId.slice(PREFIXO.length)) : undefined;

export const ATRIBUTOS_ESCOLHA = [
  { id: 'físico', nome: 'Físico' },
  { id: 'mental', nome: 'Mente' },
  { id: 'emoção', nome: 'Emoção' },
];

/** Opções que a ficha pede ao escolher a vocação (vazio = nada a escolher aqui). */
export function opcoesDeEscolha(vocacao: VocacaoDefinition | undefined): Array<{ id: string; nome: string }> {
  if (vocacao?.escolha === 'atributo') return ATRIBUTOS_ESCOLHA;
  if (vocacao?.escolha === 'pericia') return PERICIA_CATALOG.map((p) => ({ id: p.id, nome: p.name }));
  return [];
}

export interface VocacaoSalva {
  vocation: VocacaoId | '';
  vocacaoEscolha: string;
  ocupacao: string;
}

/** Fichas antigas tinham um texto livre em `vocation`: nome de vocação vira a vocação, o resto vira ocupação. */
export function normalizeVocacao(data: { vocation?: unknown; vocacaoEscolha?: unknown; ocupacao?: unknown }): VocacaoSalva {
  const texto = typeof data.vocation === 'string' ? data.vocation.trim() : '';
  const vocacao = VOCACOES.find((v) => v.id === semAcento(texto));
  const escolha = opcoesDeEscolha(vocacao).find((o) => o.id === data.vocacaoEscolha)?.id ?? '';
  const ocupacao = typeof data.ocupacao === 'string' ? data.ocupacao : '';
  return {
    vocation: vocacao?.id ?? '',
    vocacaoEscolha: escolha,
    ocupacao: ocupacao || (vocacao ? '' : texto),
  };
}

export const vocacaoToSkillFields = (vocacao: VocacaoDefinition) => ({
  name: vocacao.nome,
  origin: 'Vocação',
  cost: '',
  effect: vocacao.regra,
  catalogId: `${PREFIXO}${vocacao.id}`,
});

/** Deixa na ficha só a carta da vocação atual: no lugar da antiga ou, sem antiga, logo no começo. */
export function syncCartaVocacao<T extends { catalogId?: string }>(
  skills: T[],
  vocation: VocacaoId | '',
  makeSkill: (fields: ReturnType<typeof vocacaoToSkillFields>) => T,
): T[] {
  const vocacao = findVocacao(vocation);
  const ehCarta = (s: T) => !!s.catalogId?.startsWith(PREFIXO);
  const antiga = skills.findIndex(ehCarta);
  const atual = skills.find((s) => ehCarta(s) && vocacaoDaCarta(s.catalogId) === vocacao);
  const outras = skills.filter((s) => !ehCarta(s));
  if (!vocacao) return outras;
  outras.splice(Math.max(0, antiga), 0, atual ?? makeSkill(vocacaoToSkillFields(vocacao)));
  return outras;
}

// ---------- Perito ----------

const PERITO_DADO: Record<Patamar, number> = { iniciante: 8, veterano: 10, elite: 12, lenda: 12 };

export interface PeritoEfeito {
  periciaId: string;
  dado: number;
  bonus: number;
}

/** Perícia do Perito: o dado passa do limite do patamar e, na lenda, soma +1 no teste. */
export function efeitoPerito(vocation: VocacaoId | '', escolha: string, patamar: Patamar): PeritoEfeito | null {
  if (vocation !== 'perito' || !escolha) return null;
  return { periciaId: escolha, dado: PERITO_DADO[patamar], bonus: patamar === 'lenda' ? 1 : 0 };
}

/** Perícias com o dado do Perito aplicado. O treino salvo não muda: trocar de vocação devolve o dado de antes. */
export function comPerito<T extends { id: string; training: number }>(pericias: T[], perito: PeritoEfeito | null): T[] {
  if (!perito) return pericias;
  return pericias.map((p) =>
    p.id === perito.periciaId ? { ...p, training: Math.max(p.training, perito.dado) } : p,
  );
}

// ---------- Robusto e Resoluto ----------

/** PV e PD máximos que a vocação dá no patamar (Robusto: +3 PV cada; Resoluto: +3 PD cada). */
export function bonusRecursos(vocation: VocacaoId | '', patamar: Patamar): { pv: number; pd: number } {
  const total = 3 * (PATAMARES.findIndex((p) => p.id === patamar) + 1);
  return { pv: vocation === 'robusto' ? total : 0, pd: vocation === 'resoluto' ? total : 0 };
}
