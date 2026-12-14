// Cartão do equipamento, no mesmo formato do quadro de insanidade: cabeçalho (rótulo mono +
// nome grande em Bebas + valor à direita), o quadro com a silhueta e os slots, e embaixo a faixa
// de comandos do slot selecionado, com uma linha de detalhe.
import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { AnimatePresence } from 'framer-motion';
import AttackPrompt from './AttackPrompt';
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
  /** Texto do caderno do investigador (o slot mostra se há anotações). */
  notebook: string;
  onChangeContainer?: (c: MainContainer) => void;
  onAttack: (w: Weapon) => void;
  onToggleWeapon: (id: string) => void;
  onUpdateWeapon: (id: string, field: keyof Weapon, value: unknown) => void;
  onEditItem: (id: string) => void;
  /** Abre a aba do caderno, embaixo, com a caixa de texto. */
  onShowNotebook: () => void;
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
