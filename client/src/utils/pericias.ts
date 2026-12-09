// Perícias fixas: a ficha sempre tem todas as perícias do catálogo, na ordem
// do catálogo; o que muda por personagem é o dado de treino e, em Aptidão e
// Ofício, o campo escolhido (um só por personagem).
//
// Ao carregar, perícias antigas com nome equivalente passam o treino (e o
// campo) para a perícia nova; as que não têm equivalente vão para `legacy`,
// para não perder o dado salvo.

import { PERICIA_CATALOG, findPericiaDefinition, periciaLabel } from '@/data/pericias';
import { normalizePericiaDie } from '@/utils/dice';

export interface PericiaEntry {
  id: string;
  name: string; // rótulo pronto: "Aptidão (Exatas)"
  training: number; // faces do dado (4 = destreinado)
  field?: string; // id do campo (Aptidão / Ofício)
}

interface PericiaMatch {
  id: string;
  field?: string;
}

export const UNTRAINED_DIE = 4;
export const isPericiaTrained = (training: number | null | undefined) => (training ?? UNTRAINED_DIE) > UNTRAINED_DIE;

const normalizeName = (name: string) =>
  name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

// Nomes e ids antigos → perícia atual
const ALIASES: Record<string, PericiaMatch> = {
  bruxaria: { id: 'ocultismo' },
  inspecionar: { id: 'pesquisar' },
  fortitude: { id: 'vigor' },
  reflexos: { id: 'acrobacia' },
  guerra: { id: 'aptidao', field: 'tatica' },
  'aptidao guerra': { id: 'aptidao', field: 'tatica' },
  'aptidao.guerra': { id: 'aptidao', field: 'tatica' },
};

const NAME_INDEX = new Map<string, PericiaMatch>();
for (const def of PERICIA_CATALOG) {
  NAME_INDEX.set(normalizeName(def.name), { id: def.id });
  for (const field of def.fields ?? []) {
    const match = { id: def.id, field: field.id };
    NAME_INDEX.set(normalizeName(field.name), match); // "Artes", "Tática"
    NAME_INDEX.set(normalizeName(periciaLabel(def, field.id)), match); // "Aptidão (Artes)"
    NAME_INDEX.set(`${def.id}.${field.id}`, match); // id antigo "aptidao.artes"
  }
}
for (const [alias, match] of Object.entries(ALIASES)) NAME_INDEX.set(alias, match);

/** Perícia (e campo) do catálogo que corresponde a um nome ou id antigo. */
export function matchPericia(nameOrId: unknown): PericiaMatch | undefined {
  if (typeof nameOrId !== 'string') return undefined;
  if (findPericiaDefinition(nameOrId)) return { id: nameOrId };
  return NAME_INDEX.get(nameOrId) ?? NAME_INDEX.get(normalizeName(nameOrId));
}

/** Só o id da perícia (para nomes de perícia de armas). */
export const matchPericiaName = (name: unknown) => matchPericia(name)?.id;

/** Monta a entrada com rótulo e campo válidos. */
export function makePericiaEntry(id: string, training: number, field?: string): PericiaEntry {
  const def = findPericiaDefinition(id)!;
  const validField = def.fields?.some((f) => f.id === field) ? field : undefined;
  return {
    id,
    name: periciaLabel(def, validField),
    training,
    ...(def.fields ? { field: validField } : {}),
  };
}

export const createDefaultPericias = (): PericiaEntry[] =>
  PERICIA_CATALOG.map((def) => makePericiaEntry(def.id, UNTRAINED_DIE));

interface SavedPericia {
  id?: unknown;
  name?: unknown;
  training?: unknown;
  field?: unknown;
  isGeneric?: unknown;
}

/**
 * Monta a lista fixa a partir do que foi salvo (formato atual ou antigo).
 * `legacy` = perícias antigas sem equivalente (com treino acima de d4).
 */
export function buildPericias(saved: unknown): { pericias: PericiaEntry[]; legacy: PericiaEntry[] } {
  const best = new Map<string, { training: number; field?: string }>();
  const legacy: PericiaEntry[] = [];
  const list = Array.isArray(saved) ? (saved as SavedPericia[]) : [];

  for (const item of list) {
    if (!item || typeof item !== 'object' || item.isGeneric) continue;
    const die = normalizePericiaDie(item.training);
    const match = matchPericia(item.id) ?? matchPericia(item.name);
    if (match) {
      const field = typeof item.field === 'string' ? item.field : match.field;
      const current = best.get(match.id);
      // várias entradas antigas para a mesma perícia (ex.: dois campos de Aptidão): fica a de maior treino
      if (!current || die > current.training || (die === current.training && !current.field && field)) {
        best.set(match.id, { training: die, field });
      }
    } else if (typeof item.name === 'string' && item.name.trim() && die > UNTRAINED_DIE) {
      legacy.push({ id: String(item.id ?? item.name), name: item.name, training: die });
    }
  }

  return {
    pericias: PERICIA_CATALOG.map((def) => {
      const saved = best.get(def.id);
      return makePericiaEntry(def.id, saved?.training ?? UNTRAINED_DIE, saved?.field);
    }),
    legacy,
  };
}

/** Dado de treino da perícia (d4 se não achar). */
export function getPericiaDie(pericias: Array<{ id: string; training: number }>, id: string): number {
  return pericias.find((p) => p.id === id)?.training ?? UNTRAINED_DIE;
}
