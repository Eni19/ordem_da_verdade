// Salvamento da ficha: um único formato para a nuvem e para o arquivo JSON,
// e as chamadas à API de fichas.
//
// Regra: o que é salvo é o estado inteiro da ficha (CharacterData), sem lista
// de campos escrita à mão. Campo novo na ficha é salvo automaticamente.

import { ATTRIBUTE_DICE } from '@/utils/dice';

/** Versão do formato do JSON da ficha. Suba quando mudar um campo de forma incompatível. */
export const CHARACTER_SCHEMA_VERSION = 1;

export function serializeCharacter<T extends object>(character: T) {
  return {
    ...character,
    attributeScale: 'dice' as const,
    schemaVersion: CHARACTER_SCHEMA_VERSION,
  };
}

/**
 * Escala dos atributos de uma ficha carregada.
 * - 'dice': o valor é o número de faces (d4–d20).
 * - 'legacy': fichas antigas, valores de 0 a 5.
 * Arquivos JSON exportados antes desta correção não tinham `attributeScale`;
 * nesse caso a escala é deduzida pelos valores (0, 1, 2, 3 e 5 só existem na
 * escala antiga; 6+ só na de dados; só 4 é ambíguo e fica como escala antiga).
 */
export function detectAttributeScale(data: { attributeScale?: unknown; attributes?: unknown }): 'dice' | 'legacy' {
  if (data.attributeScale === 'dice') return 'dice';
  if (data.attributeScale !== undefined) return 'legacy';
  if (typeof data.attributes !== 'object' || data.attributes === null) return 'legacy';
  const values = Object.values(data.attributes as Record<string, unknown>)
    .map(Number)
    .filter((v) => Number.isFinite(v));
  if (values.length === 0) return 'legacy';
  const allDice = values.every((v) => (ATTRIBUTE_DICE as readonly number[]).includes(v));
  const hasDiceOnlyValue = values.some((v) => v > 5);
  return allDice && hasDiceOnlyValue ? 'dice' : 'legacy';
}

// ---------- API ----------

export interface CloudCharacter<T = Record<string, unknown>> {
  id: string;
  name: string;
  revision: number;
  created_at: string;
  updated_at: string;
  data: T;
}

export type SaveResult<T> =
  | { status: 'ok'; character: CloudCharacter<T> }
  | { status: 'conflict'; current: CloudCharacter<T> }
  | { status: 'not_found' }
  | { status: 'error'; message: string };

const errorMessage = async (res: Response) => {
  const body = await res.json().catch(() => ({}));
  return (body as { message?: string; error?: string }).message ?? (body as { error?: string }).error ?? `Erro ${res.status}`;
};

export async function fetchCloudCharacter<T = Record<string, unknown>>(id: string): Promise<SaveResult<T>> {
  try {
    const res = await fetch(`/api/characters/${id}`);
    if (res.status === 404) return { status: 'not_found' };
    if (!res.ok) return { status: 'error', message: await errorMessage(res) };
    return { status: 'ok', character: await res.json() };
  } catch (err) {
    return { status: 'error', message: err instanceof Error ? err.message : String(err) };
  }
}

/** Cria (sem id) ou atualiza (com id) a ficha. `revision` faz o servidor recusar se a ficha mudou em outro lugar. */
export async function saveCloudCharacter<T = Record<string, unknown>>(params: {
  id: string | null;
  name: string;
  data: object;
  revision?: number | null;
}): Promise<SaveResult<T>> {
  const { id, name, data, revision } = params;
  try {
    const res = await fetch(id ? `/api/characters/${id}` : '/api/characters', {
      method: id ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, data, ...(id && revision != null ? { revision } : {}) }),
    });
    if (res.status === 404) return { status: 'not_found' };
    if (res.status === 409) {
      const body = await res.json();
      return { status: 'conflict', current: body.current };
    }
    if (!res.ok) return { status: 'error', message: await errorMessage(res) };
    return { status: 'ok', character: await res.json() };
  } catch (err) {
    return { status: 'error', message: err instanceof Error ? err.message : String(err) };
  }
}
