// Slots do corpo no painel de equipamento: o que existe, de que lado do quadro fica e onde
// liga no corpo.
import type { BodyAnchor } from './silhouetteFigure';

export type SlotId =
  | 'acessorio'
  | 'mochila'
  | 'vestimenta'
  | 'protecao'
  | 'mao1'
  | 'mao2'
  | 'ferramenta'
  | 'caderno';

export interface SlotDef {
  id: SlotId;
  label: string;
  side: 'left' | 'right';
  row: number;
  anchor: BodyAnchor;
}

export const SLOT_DEFS: SlotDef[] = [
  { id: 'acessorio', label: 'Acessório', side: 'left', row: 0, anchor: 'cabeca' },
  { id: 'mochila', label: 'Mochila', side: 'right', row: 0, anchor: 'ombro' },
  { id: 'vestimenta', label: 'Vestimenta', side: 'left', row: 1, anchor: 'tronco' },
  { id: 'protecao', label: 'Proteção', side: 'right', row: 1, anchor: 'peito' },
  { id: 'mao1', label: 'Mão 1', side: 'left', row: 2, anchor: 'mao1' },
  { id: 'mao2', label: 'Mão 2', side: 'right', row: 2, anchor: 'mao2' },
  { id: 'ferramenta', label: 'Ferramenta', side: 'left', row: 3, anchor: 'quadril' },
  { id: 'caderno', label: 'Caderno', side: 'right', row: 3, anchor: 'coxa' },
];
