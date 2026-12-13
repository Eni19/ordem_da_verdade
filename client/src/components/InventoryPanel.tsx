import React, { useState, useMemo } from 'react';
import { ChevronLeft, ChevronRight, Plus, Box, Skull, Zap, Shield, Sword, Crosshair, Backpack, Package, Shirt, Wrench, Gem } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import anime from 'animejs';
import InventoryGrid, { InventoryItem, getRotatedShape } from './InventoryGrid';
import ItemShapeEditor from './ItemShapeEditor';
import WeaponEditor from './WeaponEditor';
import ItemBench from './equipment/ItemBench';
import ProtectionEditor from './ProtectionEditor';
import { createWeapon, isTwoHanded, type Weapon } from '@/utils/weapons';
import EquipmentCard from './equipment/EquipmentCard';
import ItemCatalog from './equipment/ItemCatalog';
import { toast } from 'sonner';
import { catalogToInventoryItem, catalogToWeaponData, findFreeSpot } from '@/utils/items';
import FreeBag from './equipment/FreeBag';
import type { WeaponSpecialTraitId } from '@/data/weapons';
import { OUTSIDE_BAG_BLOCK, WORN_SLOTS, slotDropBlocker, weaponsInHands, type BodySlot, type WornSlot } from '@/utils/equipment';
import { ITEM_CATEGORIES, findCatalogItem, itemArt, type CatalogItem } from '@/data/items';
import type { SlotView } from './equipment/EquipmentStage';
import { SLOT_DEFS, type SlotId } from './equipment/slots';
import { MAIN_CONTAINER_OPTIONS, getContainerCols, getContainerRows, type MainContainer } from './equipment/containers';
import './equipment/equipment.css';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

interface InventoryPanelProps {
  isOpen: boolean;
  showToggle: boolean;
  onToggle: () => void;
  inventory: InventoryItem[];
  mainContainer?: MainContainer;
  fisico: number;
  onAddItem: (data?: Partial<InventoryItem>, weaponData?: Partial<Weapon>) => void;
  onUpdateItem: (id: string, field: keyof InventoryItem, value: any) => void;
  onUpdateMainContainer?: (container: MainContainer) => void;
  inventoryMode?: 'livre' | 'grid';
  onChangeInventoryMode?: (mode: 'livre' | 'grid') => void;
  onDeleteItem: (id: string) => void;
  weapons: Weapon[];
  onUpdateWeapon: (weaponId: string, field: keyof Weapon, value: any) => void;
  onAddWeapon: () => void;
  onDeleteWeapon: (weaponId: string) => void;
  onToggleWeaponActive: (weaponId: string) => void;
  onRollWeaponTest: (weapon: Weapon) => void;
  /** Equipa a arma numa mão específica (arrastar para o slot). */
  onEquipWeaponInHand?: (weaponId: string, hand: 'mao1' | 'mao2') => void;
  onCloseMenu?: () => void;
  /** Evasão total, mostrada no cabeçalho do cartão de equipamento. */
  evasion?: number;
}

function DraggableContainer({ item, onPositionChange, children }: { item: InventoryItem, onPositionChange: (id: string, x: number, y: number) => void, children: React.ReactNode }) {
  const containerRef = React.useRef<HTMLDivElement>(null);

  const handlePointerDown = (e: React.PointerEvent) => {
    if (!(e.target as HTMLElement).closest('.drag-handle')) return;
    const el = containerRef.current;
    if (!el) return;

    e.stopPropagation();
    e.preventDefault();

    el.setPointerCapture(e.pointerId);

    const startX = e.clientX - (item.panelPosition?.x || 20);
    const startY = e.clientY - (item.panelPosition?.y || 400);

    let currentX = item.panelPosition?.x || 20;
    let currentY = item.panelPosition?.y || 400;

    el.style.zIndex = '50';

    const onMove = (moveEv: PointerEvent) => {
      currentX = moveEv.clientX - startX;
      currentY = moveEv.clientY - startY;

      const panelElement = el.parentElement;
      if (panelElement) {
        // Garante que pelo menos um pedaço continue visível
        const maxLeft = Math.max(50, panelElement.clientWidth - 50);
        currentX = Math.max(0, Math.min(currentX, maxLeft));
        currentY = Math.max(0, currentY);
      }

      anime.set(el, { left: currentX, top: currentY });
    };

    const onUp = (upEv: PointerEvent) => {
      el.releasePointerCapture(upEv.pointerId);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.style.zIndex = '10';
      onPositionChange(item.id, currentX, currentY);
    };

    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
  };

  return (
    <div
      ref={containerRef}
      className="absolute z-10 pb-8"
      style={{ left: item.panelPosition?.x || 20, top: item.panelPosition?.y || 400 }}
      onPointerDown={handlePointerDown}
    >
      {children}
    </div>
  );
}

export default function InventoryPanel({
  isOpen,
  showToggle,
  onToggle,
  inventory,
  mainContainer = 'mochila_simples',
  fisico,
  onAddItem,
  onUpdateItem,
  onUpdateMainContainer,
  inventoryMode = 'livre',
  onChangeInventoryMode,
  onDeleteItem,
  weapons,
  onUpdateWeapon,
  onAddWeapon,
  onDeleteWeapon,
  onToggleWeaponActive,
  onEquipWeaponInHand,
  onRollWeaponTest,
  onCloseMenu,
  evasion = 0,
}: InventoryPanelProps) {
  const [pendingDeleteItem, setPendingDeleteItem] = useState<InventoryItem | null>(null);
  const [pendingWeaponData, setPendingWeaponData] = useState<Partial<Weapon>>({});
  const [pendingProtectionData, setPendingProtectionData] = useState<Partial<InventoryItem>>({});
  const [contextMenu, setContextMenu] = useState<{ x: number, y: number, item: InventoryItem } | null>(null);

  React.useEffect(() => {
    const handleClick = () => setContextMenu(null);
    window.addEventListener('click', handleClick);
    return () => window.removeEventListener('click', handleClick);
  }, []);

  const handleContextMenu = (e: React.MouseEvent, item: InventoryItem) => {
    e.preventDefault();
    
    // Prevent menu from going offscreen
    let x = e.clientX;
    let y = e.clientY;
    
    // Simple boundary check (assuming menu is ~150x150)
    if (x > window.innerWidth - 150) x -= 150;
    if (y > window.innerHeight - 150) y -= 150;

    setContextMenu({ x, y, item });
  };

  // Modals
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  // item aberto na bancada (edição no estilo do catálogo, para qualquer item)
  const [benchItemId, setBenchItemId] = useState<string | null>(null);
  const openItem = (item: InventoryItem) => setBenchItemId(item.id);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [activeTab, setActiveTab] = useState<'mochila' | 'bolsos'>('mochila');

  const baseGrid = {
    cols: getContainerCols(fisico),
    rows: getContainerRows(mainContainer)
  };

  // ---------- slots do corpo ----------
  const [selectedSlot, setSelectedSlot] = useState<SlotId>('mao1');
  const [openKey, setOpenKey] = useState(0);
  const bagRef = React.useRef<HTMLElement>(null);
  React.useEffect(() => {
    if (isOpen) setOpenKey((k) => k + 1);
  }, [isOpen]);

  const { mao1: handOne, mao2: handTwo } = weaponsInHands(weapons);
  const wornIn = (slot: WornSlot) => inventory.find((i) => i.equippedSlot === slot);
  const protectionItem = inventory.find((i) => i.type === 'protection');
  const pocketCount = inventory.filter((i) => i.containerId === 'pocket').length;
  const artOf = (id?: string) => inventory.find((i) => i.id === id)?.icon;
  const weaponIcon = (w: Weapon | null) => (w?.range === 'ranged' ? Crosshair : Sword);

  const slotViews: SlotView[] = useMemo(() => SLOT_DEFS.map((def) => {
    switch (def.id) {
      case 'mao1':
        return { def, filled: !!handOne, title: handOne?.name, icon: weaponIcon(handOne), art: artOf(handOne?.id), removable: true };
      case 'mao2': {
        const linked = !handTwo && !!handOne && isTwoHanded(handOne);
        const w = handTwo ?? (linked ? handOne : null);
        return { def, filled: !!w, linked, title: linked ? `${handOne?.name} (2 mãos)` : w?.name, icon: weaponIcon(w), art: artOf(w?.id), removable: true };
      }
      case 'protecao':
        return { def, filled: !!protectionItem, title: protectionItem?.name, icon: Shield, art: protectionItem?.icon };
      case 'mochila': {
        const opt = MAIN_CONTAINER_OPTIONS.find((o) => o.id === mainContainer);
        return { def, filled: true, title: opt?.label, icon: Backpack, art: opt?.art };
      }
      case 'bolsos':
        return { def, filled: pocketCount > 0, title: pocketCount ? `${pocketCount} ${pocketCount === 1 ? 'item' : 'itens'}` : undefined, icon: Package };
      default: {
        const worn = wornIn(def.id as WornSlot);
        const icon = def.id === 'vestimenta' ? Shirt : def.id === 'ferramenta' ? Wrench : Gem;
        return { def, filled: !!worn, title: worn?.name, icon, art: worn?.icon, removable: true };
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [handOne, handTwo, protectionItem, mainContainer, pocketCount, inventory]);

  const selectedWeapon = selectedSlot === 'mao1' ? handOne ?? undefined : selectedSlot === 'mao2' ? (handTwo ?? (handOne && isTwoHanded(handOne) ? handOne : null)) ?? undefined : undefined;
  const cellSize = 40; // Aumentado para 40px para melhorar visualização

  // ---------- arrastar do inventário para os slots do corpo ----------
  const equippedIds = [
    ...weapons.filter((w) => w.isActive).map((w) => w.id),
    ...inventory.filter((i) => i.equippedSlot).map((i) => i.id),
  ];
  const canDropOnSlot = (item: InventoryItem, slot: string) => slotDropBlocker(item, slot as BodySlot) === null;
  const handleSlotDrop = (itemId: string, slot: string) => {
    const item = inventory.find((i) => i.id === itemId);
    if (!item) return;
    const blocker = slotDropBlocker(item, slot as BodySlot);
    if (blocker) {
      toast.error(blocker);
      return;
    }
    setSelectedSlot(slot as SlotId);
    if (slot === 'mao1' || slot === 'mao2') {
      if (onEquipWeaponInHand) onEquipWeaponInHand(itemId, slot);
      else if (!weapons.find((w) => w.id === itemId)?.isActive) onToggleWeaponActive(itemId);
    } else if (slot === 'bolsos') {
      onUpdateItem(itemId, 'containerId', 'pocket');
      if (item.outsideBag) onUpdateItem(itemId, 'outsideBag', undefined);
    } else if ((WORN_SLOTS as string[]).includes(slot)) {
      const previous = wornIn(slot as WornSlot);
      if (previous && previous.id !== itemId) onUpdateItem(previous.id, 'equippedSlot', undefined);
      onUpdateItem(itemId, 'equippedSlot', slot);
    }
    // proteção: já conta enquanto estiver no inventário; o slot só passa a mostrá-la
  };

  const handleOpenNewItem = () => {
    setPendingWeaponData({});
    setPendingProtectionData({});
    setEditingItem({
      id: '',
      name: 'Novo Item',
      description: '',
      type: activeTab === 'bolsos' ? 'pocket' : 'common',
      shape: [[true]],
      rotation: 0,
      containerId: activeTab === 'bolsos' ? 'pocket' : 'main',
      position: { x: 0, y: 0 }
    } as any);
    setIsEditorOpen(true);
  };

  // ---------- catálogo ----------
  const [isCatalogOpen, setIsCatalogOpen] = useState(false);
  const handleAddFromCatalog = (entry: CatalogItem, destino: 'main' | 'pocket', specialTraits?: WeaponSpecialTraitId[]): boolean => {
    const data = catalogToInventoryItem(entry, destino);
    if (data.type === 'protection' && inventory.some((i) => i.type === 'protection')) {
      toast.error('Já há uma proteção na ficha.');
      return false;
    }
    let position: { x: number; y: number } | null = { x: 0, y: 0 };
    if (destino === 'main') {
      const occupied = inventory
        .filter((i) => i.containerId === 'main')
        .map((i) => ({ shape: getRotatedShape(i.shape, i.rotation || 0), position: i.position }));
      position = findFreeSpot(occupied, baseGrid.cols, baseGrid.rows, data.shape);
      // na mochila livre o item entra mesmo assim: acha lugar sozinho ou fica "fora da mochila"
      if (!position && inventoryMode !== 'livre') {
        toast.error(`${entry.name} não cabe na mochila.`);
        return false;
      }
    }
    const weaponData = catalogToWeaponData(entry);
    onAddItem({ ...data, position, rotation: 0 }, weaponData && specialTraits ? { ...weaponData, specialTraits: [...specialTraits] } : weaponData);
    return true;
  };

  const handleTryDelete = (item: InventoryItem) => {
    if (item.type === 'backpack' || item.type === 'quick_draw') {
      const itemsInside = inventory.filter(i => i.containerId === item.id);
      if (itemsInside.length > 0) {
        alert(`Você não pode excluir '${item.name}' pois ainda há itens dentro dela! Esvazie a expansão primeiro.`);
        return;
      }
    }
    setPendingDeleteItem(item);
  };

  const handleSaveItem = (itemData: Partial<InventoryItem>) => {
    if (itemData.type === 'protection') {
      const existingProtection = inventory.find(i => i.type === 'protection' && i.id !== editingItem?.id);
      if (existingProtection) {
        alert("Você já possui uma proteção no inventário! Remova a proteção atual antes de criar uma nova.");
        return false;
      }
    }

    if (editingItem && editingItem.id) {
      // Edit
      Object.entries(itemData).forEach(([key, val]) => {
        onUpdateItem(editingItem.id, key as keyof InventoryItem, val);
      });
      // Se for protection, aplica o pendingProtectionData junto
      if (itemData.type === 'protection') {
        Object.entries(pendingProtectionData).forEach(([key, val]) => {
          onUpdateItem(editingItem.id, key as keyof InventoryItem, val);
        });
      }
    } else {
      // Add novo
      onAddItem({ ...itemData, ...pendingProtectionData }, pendingWeaponData);
    }
    setIsEditorOpen(false);
    setPendingWeaponData({});
    setPendingProtectionData({});
    return true;
  };

  // Funçao para checar colisao ao mover
  const handleItemMove = (itemId: string, targetContainerId: string, position: { x: number, y: number }, rotation: number) => {
    const itemToMove = inventory.find(i => i.id === itemId);
    if (!itemToMove) return;

    // Check collision in target container
    const targetItems = inventory.filter(i => i.containerId === targetContainerId && i.id !== itemId && i.position);

    let hasCollision = false;
    const movedShape = getRotatedShape(itemToMove.shape, rotation);
    const mRows = movedShape.length;
    const mCols = movedShape[0].length;

    for (const tItem of targetItems) {
      if (!tItem.position) continue;
      const tShape = getRotatedShape(tItem.shape, tItem.rotation || 0);
      const tRows = tShape.length;
      const tCols = tShape[0].length;

      // Simple bounding box check first
      if (
        position.x < tItem.position.x + tCols &&
        position.x + mCols > tItem.position.x &&
        position.y < tItem.position.y + tRows &&
        position.y + mRows > tItem.position.y
      ) {
        // Detailed pixel-perfect overlap check
        for (let mr = 0; mr < mRows; mr++) {
          for (let mc = 0; mc < mCols; mc++) {
            if (movedShape[mr][mc]) {
              const absX = position.x + mc;
              const absY = position.y + mr;

              const tr = absY - tItem.position.y;
              const tc = absX - tItem.position.x;

              if (tr >= 0 && tr < tRows && tc >= 0 && tc < tCols) {
                if (tShape[tr][tc]) {
                  hasCollision = true;
                  break;
                }
              }
            }
          }
          if (hasCollision) break;
        }
      }
      if (hasCollision) break;
    }

    if (hasCollision) {
      // Revert position visually se necessário (no futuro podemos adicionar animação de volta)
      return;
    }

    onUpdateItem(itemId, 'containerId', targetContainerId);
    onUpdateItem(itemId, 'position', position);
    onUpdateItem(itemId, 'rotation', rotation);
  };

  return (
    <>
      {showToggle && (
        <button
          onClick={onToggle}
          className={`group fixed top-16 z-[60] h-16 w-6 hover:w-36 overflow-hidden bg-black border-2 border-primary hover:bg-primary hover:bg-opacity-10 flex items-center justify-start text-primary transition-all duration-300 ${
            isOpen ? 'right-[85vw] sm:right-[34rem]' : 'right-0'
          }`}
        >
          <span className="flex h-full w-5 flex-shrink-0 items-center justify-center">
            {isOpen ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
          </span>
          <span className="pr-4 text-sm font-display uppercase tracking-wide whitespace-nowrap opacity-0 -translate-x-2 transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100">
            Equipamentos
          </span>
        </button>
      )}

      {/* Painel: cartão do equipamento (silhueta + slots + comandos) e o inventário */}
      <div
        className={`fixed right-0 top-0 h-screen z-50 bg-black transition-all duration-300 flex flex-col ${isOpen ? 'w-[85vw] sm:w-[34rem] border-l-2 border-primary' : 'w-0 border-l-0'}`}
        style={{ paddingTop: '3rem' }}
      >
        {isOpen && (
          <ScrollArea className="flex-1 overflow-hidden [&_[data-slot=scroll-area-thumb]]:bg-primary">
            <div className="p-4 space-y-6">
              <EquipmentCard
                slots={slotViews}
                selected={selectedSlot}
                onSelect={setSelectedSlot}
                openKey={openKey}
                evasion={evasion}
                weapon={selectedWeapon}
                linked={selectedSlot === 'mao2' && handTwo === null && !!handOne && isTwoHanded(handOne)}
                protection={protectionItem}
                mainContainer={mainContainer}
                fisicoStep={fisico}
                pocketCount={pocketCount}
                onChangeContainer={onUpdateMainContainer}
                onAttack={(w) => onRollWeaponTest(w)}
                onToggleWeapon={onToggleWeaponActive}
                onUpdateWeapon={(id, field, value) => onUpdateWeapon(id, field, value)}
                onEditItem={(id) => {
                  const item = inventory.find((i) => i.id === id);
                  if (item) openItem(item);
                }}
                worn={(WORN_SLOTS as string[]).includes(selectedSlot) ? wornIn(selectedSlot as WornSlot) : undefined}
                onUnequip={(id) => onUpdateItem(id, 'equippedSlot', undefined)}
                onUnequipSlot={(slot) => {
                  if (slot === 'mao1' || slot === 'mao2') {
                    const w = slot === 'mao1' ? handOne : handTwo ?? (handOne && isTwoHanded(handOne) ? handOne : null);
                    if (w?.isActive) onToggleWeaponActive(w.id);
                  } else if ((WORN_SLOTS as string[]).includes(slot)) {
                    const worn = wornIn(slot as WornSlot);
                    if (worn) onUpdateItem(worn.id, 'equippedSlot', undefined);
                  }
                }}
                onShowPockets={() => {
                  setActiveTab('bolsos');
                  bagRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
              />

              {/* Inventário: mochila em grid (lógica antiga mantida) e bolsos */}
              <section ref={bagRef} className="eq-bag" data-unequip-drop="">
                <div className="flex items-center justify-between mb-3 border-b-2 border-primary pb-2">
                  <h3 className="font-display text-lg text-primary uppercase">Inventário</h3>
                  <div className="ml-auto mr-2 flex border border-primary/50" role="group" aria-label="Modo do inventário">
                    {(['livre', 'grid'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        aria-pressed={inventoryMode === mode}
                        onClick={() => onChangeInventoryMode?.(mode)}
                        className={`px-2 py-1 font-mono text-[10px] uppercase tracking-[0.15em] transition-colors ${
                          inventoryMode === mode ? 'bg-primary text-black' : 'text-primary hover:bg-primary/15'
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                  <button
                    onClick={() => setIsCatalogOpen(true)}
                    className="bg-primary text-black font-bold px-2 py-1 transition-colors flex items-center gap-1 text-xs uppercase hover:bg-white"
                  >
                    <Plus size={14} /> Adicionar
                  </button>
                </div>

                <div className="grid grid-cols-2 border border-primary/40">
                  {(['mochila', 'bolsos'] as const).map((tab, i) => (
                    <button
                      key={tab}
                      type="button"
                      data-stow-target={tab === 'bolsos' ? 'pocket' : undefined}
                      onClick={() => setActiveTab(tab)}
                      className={`eq-cmd min-h-0 py-2 ${activeTab === tab ? 'eq-cmd-hot' : ''} ${i ? 'border-l border-primary/30' : ''}`}
                    >
                      {tab === 'mochila' ? (MAIN_CONTAINER_OPTIONS.find((o) => o.id === mainContainer)?.label ?? 'Mochila') : 'Bolsos'}
                    </button>
                  ))}
                </div>

                {activeTab === 'mochila' && inventoryMode === 'livre' ? (
                  <FreeBag
                    items={inventory.filter((i) => i.containerId === 'main')}
                    width={baseGrid.cols}
                    height={baseGrid.rows}
                    equippedIds={equippedIds}
                    onPlace={(id, p) => {
                      onUpdateItem(id, 'freePosition', p ?? undefined);
                      if (p && inventory.find((i) => i.id === id)?.outsideBag) onUpdateItem(id, 'outsideBag', undefined);
                    }}
                    onMoveOut={(id) => {
                      // fora da mochila não fica equipado
                      if (weapons.find((w) => w.id === id)?.isActive) onToggleWeaponActive(id);
                      if (inventory.find((i) => i.id === id)?.equippedSlot) onUpdateItem(id, 'equippedSlot', undefined);
                      onUpdateItem(id, 'outsideBag', true);
                    }}
                    onDropBlocked={(msg) => toast.error(msg)}
                    onOpenItem={openItem}
                    onItemContextMenu={handleContextMenu}
                    onSlotDrop={handleSlotDrop}
                    canDropOnSlot={canDropOnSlot}
                    onOverflow={(item) => toast(`${item.name} não coube: ficou fora da mochila.`)}
                  />
                ) : activeTab === 'mochila' ? (
                  <div className="w-full overflow-x-auto pb-8" data-stow-target="main">
                    <div className="relative mt-4 flex min-h-[600px] min-w-max flex-col items-center px-4">
                      <InventoryGrid
                        containerId="main"
                        title={MAIN_CONTAINER_OPTIONS.find((o) => o.id === mainContainer)?.label ?? 'Mochila'}
                        cols={baseGrid.cols}
                        rows={baseGrid.rows}
                        cellSize={cellSize}
                        items={inventory.filter(i => i.containerId === 'main')}
                        onItemMove={handleItemMove}
                        onItemClick={openItem}
                        onItemRightClick={handleContextMenu}
                        activeWeaponIds={equippedIds}
                        onSlotDrop={handleSlotDrop}
                        canDropOnSlot={canDropOnSlot}
                      />

                      {/* Grids satélites: mochilas / expansões */}
                      {inventory.filter(i => i.type === 'backpack' || i.type === 'quick_draw').map(container => (
                        <DraggableContainer
                          key={container.id}
                          item={container}
                          onPositionChange={(id, x, y) => onUpdateItem(id, 'panelPosition', { x, y })}
                        >
                          <InventoryGrid
                            containerId={container.id}
                            title={container.name}
                            cols={container.gridSize?.cols || 2}
                            rows={container.gridSize?.rows || 2}
                            cellSize={cellSize}
                            items={inventory.filter(i => i.containerId === container.id)}
                            onItemMove={handleItemMove}
                            onItemClick={openItem}
                            onItemRightClick={handleContextMenu}
                            onHeaderContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); handleTryDelete(container); }}
                            activeWeaponIds={equippedIds}
                            onSlotDrop={handleSlotDrop}
                            canDropOnSlot={canDropOnSlot}
                          />
                        </DraggableContainer>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 space-y-2">
                    {inventory.filter(i => i.containerId === 'pocket').map(item => (
                      <div
                        key={item.id}
                        className="group flex cursor-pointer items-center justify-between border-2 border-primary bg-black p-2 transition-colors hover:bg-primary/10"
                        onClick={() => openItem(item)}
                        onContextMenu={(e) => handleContextMenu(e, item)}
                      >
                        <div className="flex items-center gap-3 overflow-hidden">
                          <Box size={16} className="flex-shrink-0 text-primary" />
                          <span className="truncate text-sm font-bold text-primary" title={item.name}>{item.name}</span>
                        </div>
                        <button
                          onClick={(e) => { e.stopPropagation(); handleTryDelete(item); }}
                          className="flex-shrink-0 p-1 text-primary/60 transition-colors hover:text-primary"
                          aria-label="Excluir item"
                        >
                          <Skull size={16} />
                        </button>
                      </div>
                    ))}
                    {inventory.filter(i => i.containerId === 'pocket').length === 0 && (
                      <p className="border border-primary/40 py-4 text-center font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">
                        Nenhum item nos bolsos
                      </p>
                    )}
                  </div>
                )}
              </section>
            </div>
          </ScrollArea>
        )}

        <ItemCatalog
          isOpen={isCatalogOpen}
          onClose={() => setIsCatalogOpen(false)}
          onAdd={handleAddFromCatalog}
          onUseContainer={(c) => onUpdateMainContainer?.(c)}
          onBlankItem={() => {
            setIsCatalogOpen(false);
            handleOpenNewItem();
          }}
          hasProtection={inventory.some((i) => i.type === 'protection')}
          currentContainer={mainContainer}
          onStowStart={(destino) => {
            // mostra onde o item vai parar antes de o catálogo encolher até lá
            if (destino === 'main') setActiveTab('mochila');
            const target = destino === 'main' ? bagRef.current?.querySelector('[data-stow-target="main"]') : bagRef.current;
            (target ?? bagRef.current)?.scrollIntoView({ block: 'center' });
          }}
        />

        {(() => {
          const item = inventory.find((i) => i.id === benchItemId) ?? null;
          const weapon = weapons.find((w) => w.id === benchItemId) ?? null;
          const cat = findCatalogItem(item?.catalogId ?? weapon?.catalogId);
          const kicker = cat ? ITEM_CATEGORIES.find((c) => c.id === cat.category)?.label ?? 'item' : weapon ? 'arma' : item?.type === 'protection' ? 'proteção' : 'item';
          return (
            <ItemBench
              item={item}
              weapon={weapon}
              art={item?.icon ?? (cat ? itemArt(cat) : undefined)}
              kicker={`inventário · ${kicker}`}
              onRename={(name) => {
                if (!benchItemId) return;
                if (weapon) onUpdateWeapon(benchItemId, 'name', name);
                onUpdateItem(benchItemId, 'name', name);
              }}
              onDescribe={(d) => benchItemId && onUpdateItem(benchItemId, 'description', d)}
              onChangeTraits={(traits) => benchItemId && onUpdateWeapon(benchItemId, 'specialTraits', traits)}
              onMoreOptions={() => {
                setBenchItemId(null);
                if (item) {
                  setEditingItem(item);
                  setIsEditorOpen(true);
                }
              }}
              onDelete={() => {
                setBenchItemId(null);
                if (item) handleTryDelete(item);
              }}
              onClose={() => setBenchItemId(null)}
            />
          );
        })()}

        <ItemShapeEditor
          isOpen={isEditorOpen}
          initialItem={editingItem}
          onSave={handleSaveItem}
          onDelete={editingItem ? () => { onDeleteItem(editingItem.id); setIsEditorOpen(false); setEditingItem(null); } : undefined}
          onClose={() => { setIsEditorOpen(false); setEditingItem(null); }}
          renderExtra={(type, itemId) => {
            if (type === 'weapon') {
              const existingWeapon = weapons.find(w => w.id === itemId);
              const weaponToEdit: Weapon = existingWeapon || {
                ...createWeapon(itemId || 'nova-arma'),
                name: editingItem?.name || '',
                ...pendingWeaponData,
              };

              return (
                <div className="w-full">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-primary uppercase tracking-widest text-xs font-bold flex items-center gap-2">
                      <Zap size={12} />
                      Estatísticas da Arma
                    </h4>
                  </div>
                  <WeaponEditor
                    weapon={weaponToEdit}
                    hideName={true}
                    isInspectMode={true}
                    onUpdate={(field, val) => {
                      if (existingWeapon) {
                        onUpdateWeapon(weaponToEdit.id, field, val);
                      } else {
                        setPendingWeaponData(prev => ({ ...prev, [field]: val }));
                      }
                    }}
                    onDelete={existingWeapon ? () => { /* noop */ } : undefined}
                    onRollTest={existingWeapon ? () => onRollWeaponTest(weaponToEdit) : undefined}
                  />
                </div>
              );
            }

            if (type === 'protection') {
              const existingProtection = inventory.find(i => i.id === itemId && i.type === 'protection');
              const protectionToEdit = (existingProtection || {
                id: itemId || Date.now().toString(),
                name: editingItem?.name || '',
                defenseBonus: 0,
                protectionType: 'light',
                hasExtraEffect: false,
                extraEffect: '',
                tags: [],
                ...pendingProtectionData
              }) as any;

              return (
                <div className="w-full">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-primary uppercase tracking-widest text-xs font-bold flex items-center gap-2">
                      <Shield size={12} />
                      Estatísticas de Proteção
                    </h4>
                  </div>
                  <ProtectionEditor
                    protection={protectionToEdit}
                    hideName={true}
                    onUpdate={(field, val) => {
                      if (existingProtection) {
                        onUpdateItem(protectionToEdit.id, field as keyof InventoryItem, val);
                      } else {
                        setPendingProtectionData(prev => ({ ...prev, [field]: val }));
                      }
                    }}
                  />
                </div>
              );
            }

            return null;
          }}
        />

        <AlertDialog open={Boolean(pendingDeleteItem)} onOpenChange={(open) => !open && setPendingDeleteItem(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Remover equipamento?</AlertDialogTitle>
              <AlertDialogDescription>
                Esta ação remove permanentemente o item {pendingDeleteItem?.name || 'selecionado'}.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  if (pendingDeleteItem) {
                    onDeleteItem(pendingDeleteItem.id);
                  }
                }}
              >
                Excluir
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Context Menu */}
        {contextMenu && (
          <div
            className="fixed z-[100] bg-black/95 border border-primary shadow-[0_0_15px_rgba(34,197,94,0.3)] flex flex-col min-w-[150px] overflow-hidden rounded-sm"
            style={{
              left: contextMenu.x,
              top: contextMenu.y,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* na mochila livre gira-se pela alça, roda do mouse ou botões embaixo do quadro */}
            {(inventoryMode === 'grid' || contextMenu.item.containerId !== 'main') && contextMenu.item.position && <button
              className="text-left px-4 py-2 text-xs uppercase tracking-wider text-primary hover:bg-primary/20 transition-colors border-b border-primary/20"
              onClick={() => {
                const item = contextMenu.item;
                const newRotation = (item.rotation + 90) % 360;
                handleItemMove(item.id, item.containerId, item.position!, newRotation);
                setContextMenu(null);
              }}
            >
              Girar
            </button>}
            <button
              className="text-left px-4 py-2 text-xs uppercase tracking-wider text-primary hover:bg-primary/20 transition-colors border-b border-primary/20"
              onClick={() => {
                openItem(contextMenu.item);
                setContextMenu(null);
              }}
            >
              Editar
            </button>
            {contextMenu.item.type === 'weapon' && (
              <button
                className="text-left px-4 py-2 text-xs uppercase tracking-wider text-yellow-500 hover:bg-yellow-500/20 transition-colors border-b border-primary/20"
                onClick={() => {
                  onToggleWeaponActive(contextMenu.item.id);
                  setContextMenu(null);
                }}
              >
                Equipar / Desequipar
              </button>
            )}
            <button
              className="text-left px-4 py-2 text-xs uppercase tracking-wider text-red-500 hover:bg-red-500/20 transition-colors"
              onClick={() => {
                handleTryDelete(contextMenu.item);
                setContextMenu(null);
              }}
            >
              Excluir
            </button>
          </div>
        )}
      </div>
    </>
  );
}
