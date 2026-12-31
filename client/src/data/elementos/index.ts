// Poderes paranormais aprendidos com o NEX: um arquivo por grupo, com o texto do autor
// (docs/regras/engenharia-reversa/10-habilidades-de-elemento.md). Por enquanto a ficha só mostra o
// texto; a mecânica de cada grupo entra depois, em `utils/`, ligada pelo `id`.

import { PODERES_CONHECIMENTO } from './conhecimento';
import { PODERES_ENERGIA } from './energia';
import { PODERES_GERAIS } from './geral';
import { PODERES_MORTE } from './morte';
import { PODERES_SANGUE } from './sangue';
import type { GrupoPoder, PoderParanormal } from './tipos';

export type * from './tipos';

export const GRUPOS_PODER: Record<GrupoPoder, { nome: string; cor: string }> = {
  geral: { nome: 'Geral', cor: '#d8b4fe' },
  sangue: { nome: 'Sangue', cor: '#ff1744' },
  morte: { nome: 'Morte', cor: '#9fb4be' },
  conhecimento: { nome: 'Conhecimento', cor: '#f5b83d' },
  energia: { nome: 'Energia', cor: '#b45cff' },
};

/** Na ordem das cartas, com cada grupo junto. */
export const PODERES: readonly PoderParanormal[] = [
  ...PODERES_GERAIS,
  ...PODERES_SANGUE,
  ...PODERES_MORTE,
  ...PODERES_CONHECIMENTO,
  ...PODERES_ENERGIA,
];

export const findPoder = (id: unknown): PoderParanormal | undefined => PODERES.find((p) => p.id === id);
