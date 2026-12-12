// Cartão do equipamento, no mesmo formato do quadro de insanidade: cabeçalho (rótulo mono +
// nome grande em Bebas + valor à direita), o quadro com a silhueta e os slots, e embaixo a faixa
// de comandos do slot selecionado, com uma linha de detalhe.
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { WEAPON_SPECIAL_TRAITS, WEAPON_TRAITS } from '@/data/weapons';
import { describeWeaponStats, isTwoHanded, type Weapon } from '@/utils/weapons';
import { AmmoTracker } from '@/components/WeaponEditor';
import EquipmentStage, { type SlotView } from './EquipmentStage';
import { MAIN_CONTAINER_OPTIONS, getContainerCols, type MainContainer } from './containers';
import { SLOT_DEFS, type SlotId } from './slots';

interface ItemLike {
  id: string;
  name: string;
  description: string;
  defenseBonus?: number;
  protectionType?: 'light' | 'heavy';
}

interface Props {
  slots: SlotView[];
  selected: SlotId;
  onSelect: (id: SlotId) => void;
  openKey: number;
  evasion: number;
  /** Arma do slot de mão selecionado (ou a de duas mãos que ocupa os dois). */
  weapon?: Weapon;
  linked?: boolean;
  protection?: ItemLike;
  mainContainer: MainContainer;
  fisicoStep: number;
  pocketCount: number;
  onChangeContainer?: (c: MainContainer) => void;
  onAttack: (w: Weapon) => void;
  onToggleWeapon: (id: string) => void;
  onUpdateWeapon: (id: string, field: keyof Weapon, value: unknown) => void;
  onEditItem: (id: string) => void;
  onShowPockets: () => void;
  onUnequipSlot?: (id: SlotId) => void;
  /** Item em uso no slot selecionado (vestimenta, ferramenta, acessório). */
  worn?: ItemLike;
  onUnequip?: (id: string) => void;
}

interface Cmd {
  label: string;
  sub?: string;
  hot?: boolean;
  onClick?: () => void;
  icon?: 'prev' | 'next';
}

export default function EquipmentCard(props: Props) {
  const def = SLOT_DEFS.find((d) => d.id === props.selected) ?? SLOT_DEFS[0];
  const view = props.slots.find((s) => s.def.id === def.id);

  let name = view?.title ?? 'Vazio';
  let cmds: Cmd[] = [];
  let detail: React.ReactNode = null;

  if (def.id === 'mao1' || def.id === 'mao2') {
    const w = props.weapon;
    if (w) {
      name = w.name || 'Arma sem nome';
      const stats = describeWeaponStats(w);
      const traits = [...w.traits.map((t) => WEAPON_TRAITS[t].name), ...w.specialTraits.map((t) => WEAPON_SPECIAL_TRAITS[t].name)];
      cmds = [
        { label: 'Atacar', sub: stats[0].replace('Dano ', ''), hot: true, onClick: () => props.onAttack(w) },
        { label: 'Editar', sub: 'arma', onClick: () => props.onEditItem(w.id) },
        { label: 'Soltar', sub: 'guardar', onClick: () => props.onToggleWeapon(w.id) },
      ];
      detail = (
        <>
          <span>
            {w.skill} + {w.attribute} · {props.linked || isTwoHanded(w) ? 'duas mãos' : 'uma mão'} · {stats.slice(1).join(' · ')}
          </span>
          {traits.length > 0 && <span className="block text-white/50">{traits.join(' · ')}</span>}
          {w.traits.includes('requer_municao') && (
            <span className="eq-ammo mt-1.5 block">
              <AmmoTracker weapon={w} onUpdate={(field, value) => props.onUpdateWeapon(w.id, field, value)} />
            </span>
          )}
        </>
      );
    } else {
      name = 'Mão vazia';
      detail = <span>Arraste uma arma do inventário para cá.</span>;
    }
  } else if (def.id === 'protecao') {
    const p = props.protection;
    if (p) {
      name = p.name;
      cmds = [
        { label: `Evasão +${p.defenseBonus || 0}`, sub: p.protectionType === 'heavy' ? 'pesada' : 'leve' },
        { label: 'Editar', sub: 'proteção', onClick: () => props.onEditItem(p.id) },
      ];
      detail = <span>{p.protectionType === 'heavy' ? 'Bloqueio e aparar; sem esquiva.' : 'Esquiva, bloqueio e aparar.'}</span>;
    } else {
      name = 'Sem proteção';
    }
  } else if (def.id === 'mochila') {
    const i = Math.max(0, MAIN_CONTAINER_OPTIONS.findIndex((o) => o.id === props.mainContainer));
    const opt = MAIN_CONTAINER_OPTIONS[i];
    name = opt.label;
    const go = (d: number) => props.onChangeContainer?.(MAIN_CONTAINER_OPTIONS[(i + d + MAIN_CONTAINER_OPTIONS.length) % MAIN_CONTAINER_OPTIONS.length].id);
    cmds = [
      { label: '', icon: 'prev', onClick: props.onChangeContainer ? () => go(-1) : undefined },
      { label: `${getContainerCols(props.fisicoStep)} × ${opt.rows}`, sub: 'espaço', hot: true },
      { label: '', icon: 'next', onClick: props.onChangeContainer ? () => go(1) : undefined },
    ];
    detail = <span>Linhas pela mochila, colunas pelo Físico.</span>;
  } else if (def.id === 'bolsos') {
    name = props.pocketCount ? `${props.pocketCount} ${props.pocketCount === 1 ? 'item' : 'itens'}` : 'Bolsos vazios';
    cmds = [{ label: 'Abrir', sub: 'bolsos', hot: true, onClick: props.onShowPockets }];
  } else if (props.worn) {
    const worn = props.worn;
    name = worn.name;
    cmds = [
      { label: 'Editar', sub: 'item', onClick: () => props.onEditItem(worn.id) },
      { label: 'Tirar', sub: 'guardar', onClick: props.onUnequip ? () => props.onUnequip!(worn.id) : undefined },
    ];
    if (worn.description) detail = <span>{worn.description}</span>;
  } else {
    name = 'Vazio';
    detail = <span>Arraste um item do inventário para cá.</span>;
  }

  return (
    <div className="border border-primary/60 bg-black">
      <div className="flex items-end justify-between gap-3 border-b border-primary/30 px-3 pb-2 pt-2">
        <div className="min-w-0">
          <div className="font-mono text-[9px] font-bold uppercase tracking-[0.3em] text-primary">{def.label}</div>
          <div className="mt-0.5 truncate font-display text-4xl uppercase leading-[0.85] text-white">{name}</div>
        </div>
        <div className="shrink-0 text-right" title="Evasão">
          <div className="font-mono text-[9px] font-bold uppercase tracking-[0.3em] text-primary">Evasão</div>
          <div className="mt-1 font-mono text-lg font-bold leading-none text-white">{props.evasion}</div>
        </div>
      </div>

      <EquipmentStage slots={props.slots} selected={props.selected} onSelect={props.onSelect} openKey={props.openKey} onUnequip={props.onUnequipSlot} />

      {cmds.length > 0 && (
        <div className="grid border-t border-primary/40" style={{ gridTemplateColumns: `repeat(${cmds.length}, minmax(0, 1fr))` }}>
          {cmds.map((c, i) => (
            <button
              key={i}
              type="button"
              disabled={!c.onClick}
              onClick={c.onClick}
              className={`eq-cmd ${c.hot ? 'eq-cmd-hot' : ''} ${i > 0 ? 'border-l border-primary/30' : ''} ${!c.onClick && !c.hot ? 'eq-cmd-static' : ''}`}
              aria-label={c.icon === 'prev' ? 'Mochila anterior' : c.icon === 'next' ? 'Próxima mochila' : undefined}
            >
              {c.icon === 'prev' ? <ChevronLeft size={20} /> : c.icon === 'next' ? <ChevronRight size={20} /> : c.label}
              {c.sub && <small>{c.sub}</small>}
            </button>
          ))}
        </div>
      )}
      {detail && (
        <p className="border-t border-primary/30 px-2 py-1.5 font-mono text-[11px] leading-snug text-white/80">{detail}</p>
      )}
    </div>
  );
}
