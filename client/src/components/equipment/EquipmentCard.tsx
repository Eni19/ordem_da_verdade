// Cartão do equipamento, no mesmo formato do quadro de insanidade: cabeçalho (rótulo mono +
// nome grande em Bebas + valor à direita), o quadro com a silhueta e os slots, e embaixo a faixa
// de comandos do slot selecionado, com uma linha de detalhe.
import { useRef, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import AttackPrompt from './AttackPrompt';
import { WEAPON_SPECIAL_TRAITS, WEAPON_TRAITS } from '@/data/weapons';
import { describeWeaponStats, isTwoHanded, type Weapon } from '@/utils/weapons';
import { canFire, needsAmmo, type AmmoStock } from '@/utils/ammo';
import AmmoTracker from './AmmoTracker';
import { ARMOR_TRAITS, armorOf, type ArmorStats } from '@/utils/armor';
import EquipmentStage, { type SlotView } from './EquipmentStage';
import { MAIN_CONTAINER_OPTIONS, getContainerCols, type MainContainer } from './containers';
import { SLOT_DEFS, type SlotId } from './slots';

interface ItemLike {
  id: string;
  name: string;
  description: string;
  catalogId?: string;
  armor?: ArmorStats;
  armorSpent?: number;
}

interface Props {
  slots: SlotView[];
  selected: SlotId;
  onSelect: (id: SlotId) => void;
  openKey: number;
  /** Arma do slot de mão selecionado (ou a de duas mãos que ocupa os dois). */
  weapon?: Weapon;
  linked?: boolean;
  mainContainer: MainContainer;
  fisicoStep: number;
  /** Texto do caderno do investigador (o slot mostra se há anotações). */
  notebook: string;
  onAttack: (w: Weapon) => void;
  onToggleWeapon: (id: string) => void;
  /** Dado de Munição da mochila. */
  ammo: AmmoStock;
  onLowerAmmo: () => void;
  onRaiseAmmo: () => void;
  onEditItem: (id: string) => void;
  /** Abre a aba do caderno, embaixo, com a caixa de texto. */
  onShowNotebook: () => void;
  onUnequipSlot?: (id: SlotId) => void;
  /** Item em uso no slot selecionado (vestimenta, ferramenta, acessório). */
  worn?: ItemLike;
  onUnequip?: (id: string) => void;
  /** Consertar item: a proteção volta com todos os pontos. */
  onRepair?: (id: string) => void;
}

interface Cmd {
  label: string;
  sub?: string;
  hot?: boolean;
  onClick?: () => void;
}

export default function EquipmentCard(props: Props) {
  const def = SLOT_DEFS.find((d) => d.id === props.selected) ?? SLOT_DEFS[0];
  const view = props.slots.find((s) => s.def.id === def.id);

  // teste de ataque: tocar na arma de uma mão abre o carimbo "Atacar" no quadro
  const stageRef = useRef<HTMLDivElement>(null);
  const [attack, setAttack] = useState<{ slot: SlotId; origin: { x: number; y: number } | null } | null>(null);
  const selectSlot = (id: SlotId) => {
    props.onSelect(id);
    // tocar no caderno já abre as anotações embaixo
    if (id === 'caderno') props.onShowNotebook();
    const v = props.slots.find((s) => s.def.id === id);
    if ((id === 'mao1' || id === 'mao2') && v?.filled) {
      const img = stageRef.current?.querySelector(`[data-art-slot="${id}"]`);
      const box = stageRef.current?.getBoundingClientRect();
      const r = img?.getBoundingClientRect();
      setAttack({ slot: id, origin: r && box ? { x: r.left + r.width / 2 - box.left, y: r.top + r.height / 2 - box.top } : null });
    }
  };
  const attackWeapon = attack && attack.slot === props.selected ? props.weapon : undefined;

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
        { label: 'Atacar', sub: canFire(w, props.ammo) ? stats[0].replace('Dano ', '') : 'sem munição', hot: canFire(w, props.ammo), onClick: () => props.onAttack(w) },
        { label: 'Editar', sub: 'arma', onClick: () => props.onEditItem(w.id) },
        { label: 'Soltar', sub: 'guardar', onClick: () => props.onToggleWeapon(w.id) },
      ];
      detail = (
        <>
          <span>
            {w.skill} + {w.attribute} · {props.linked || isTwoHanded(w) ? 'duas mãos' : 'uma mão'} · {stats.slice(1).join(' · ')}
          </span>
          {traits.length > 0 && <span className="block text-white/50">{traits.join(' · ')}</span>}
          {needsAmmo(w) && (
            <span className="mt-1.5 block border-t border-primary/30 pt-1.5">
              <AmmoTracker stock={props.ammo} onLower={props.onLowerAmmo} onRaise={props.onRaiseAmmo} />
            </span>
          )}
        </>
      );
    } else {
      name = 'Mão vazia';
      detail = <span>Arraste uma arma do inventário para cá.</span>;
    }
  } else if (def.id === 'mochila') {
    // a mochila só se troca pelo catálogo (aba Mochilas); aqui só mostra o espaço
    const opt = MAIN_CONTAINER_OPTIONS.find((o) => o.id === props.mainContainer) ?? MAIN_CONTAINER_OPTIONS[0];
    name = opt.label;
    cmds = [{ label: `${getContainerCols(props.fisicoStep)} × ${opt.rows}`, sub: 'espaço', hot: true }];
    detail = <span>Linhas pela mochila, colunas pelo Físico. Troque de mochila pelo catálogo.</span>;
  } else if (def.id === 'caderno') {
    name = 'Caderno do investigador';
    cmds = [{ label: 'Abrir', sub: 'anotações', hot: true, onClick: props.onShowNotebook }];
    const firstLine = props.notebook.trim().split('\n')[0];
    detail = <span className="truncate">{firstLine || 'Nenhuma anotação ainda.'}</span>;
  } else if (props.worn) {
    const worn = props.worn;
    name = worn.name;
    cmds = [
      { label: 'Editar', sub: 'item', onClick: () => props.onEditItem(worn.id) },
      { label: 'Tirar', sub: 'guardar', onClick: props.onUnequip ? () => props.onUnequip!(worn.id) : undefined },
    ];
    const armor = armorOf(worn);
    if (armor) {
      const left = Math.max(0, armor.points - (worn.armorSpent ?? 0));
      if (left < armor.points && props.onRepair) cmds.splice(1, 0, { label: 'Consertar', sub: 'interlúdio', hot: true, onClick: () => props.onRepair!(worn.id) });
      detail = (
        <>
          <span>{left} de {armor.points} pontos de armadura</span>
          {armor.traits.map((t) => (
            <span key={t} className="block text-white/50">{ARMOR_TRAITS[t].name}: {ARMOR_TRAITS[t].effect}</span>
          ))}
        </>
      );
    } else if (worn.description) detail = <span>{worn.description}</span>;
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
      </div>

      <div ref={stageRef} className="relative">
        <EquipmentStage slots={props.slots} selected={props.selected} onSelect={selectSlot} openKey={props.openKey} onUnequip={props.onUnequipSlot} />
        <AnimatePresence>
          {attack && attackWeapon && (
            <AttackPrompt
              key={attack.slot}
              weapon={attackWeapon}
              art={props.slots.find((s) => s.def.id === attack.slot)?.art}
              origin={attack.origin}
              side={SLOT_DEFS.find((d) => d.id === attack.slot)?.side === 'right' ? 'right' : 'left'}
              handLabel={SLOT_DEFS.find((d) => d.id === attack.slot)?.label ?? ''}
              noAmmo={!canFire(attackWeapon, props.ammo)}
              onAttack={props.onAttack}
              onClose={() => setAttack(null)}
            />
          )}
        </AnimatePresence>
      </div>

      {cmds.length > 0 && (
        <div className="grid border-t border-primary/40" style={{ gridTemplateColumns: `repeat(${cmds.length}, minmax(0, 1fr))` }}>
          {cmds.map((c, i) => (
            <button
              key={i}
              type="button"
              disabled={!c.onClick}
              onClick={c.onClick}
              className={`eq-cmd ${c.hot ? 'eq-cmd-hot' : ''} ${i > 0 ? 'border-l border-primary/30' : ''} ${!c.onClick && !c.hot ? 'eq-cmd-static' : ''}`}
            >
              {c.label}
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
