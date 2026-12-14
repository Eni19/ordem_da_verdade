// Slots do corpo no painel de equipamento: o que existe, de que lado do quadro fica e onde
// liga no corpo.
import type { BodyAnchor } from './silhouetteFigure';

export type SlotId =
  | 'acessorio'
  | 'mochila'
  | 'vestimenta'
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

// Sem slot de proteção desde 2026-12-14 (pedido do autor): o colete balístico vai em Vestimenta.
// `row` é só a ordem de cima para baixo em cada lado; a altura sai de slotRowFraction (EquipmentStage).
export const SLOT_DEFS: SlotDef[] = [
  { id: 'acessorio', label: 'Acessório', side: 'left', row: 0, anchor: 'cabeca' },
  { id: 'vestimenta', label: 'Vestimenta', side: 'left', row: 1, anchor: 'tronco' },
  { id: 'mochila', label: 'Mochila', side: 'right', row: 1, anchor: 'ombro' },
  { id: 'mao1', label: 'Mão 1', side: 'left', row: 2, anchor: 'mao1' },
  { id: 'ferramenta', label: 'Ferramenta', side: 'right', row: 2, anchor: 'quadril' },
  { id: 'mao2', label: 'Mão 2', side: 'left', row: 3, anchor: 'mao2' },
  { id: 'caderno', label: 'Caderno', side: 'right', row: 3, anchor: 'coxa' },
];
