import { Plus, Trash2, ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';
import WeaponEditor from '@/components/WeaponEditor';
import { isTwoHanded, type Weapon } from '@/utils/weapons';

interface WeaponsListProps {
  weapons: Weapon[];
  onUpdateWeapon: (weaponId: string, field: keyof Weapon, value: any) => void;
  onAddWeapon: () => void;
  onDeleteWeapon: (weaponId: string) => void;
  onToggleActive: (weaponId: string) => void;
  onRollWeaponTest: (weapon: Weapon) => void;
  onCloseMenu?: () => void;
}

export default function WeaponsList({
  weapons,
  onUpdateWeapon,
  onAddWeapon,
  onDeleteWeapon,
  onToggleActive,
  onRollWeaponTest,
  onCloseMenu,
}: WeaponsListProps) {
  const activeWeapons = weapons.filter((w) => w.isActive);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between mb-2">
        <h3 className="font-display text-base text-primary uppercase">Armas em Mãos</h3>
        <button
          onClick={onAddWeapon}
          className="p-1 text-primary hover:bg-primary hover:bg-opacity-10 border border-primary text-[10px] uppercase font-bold flex items-center gap-1 transition-all"
        >
          <Plus size={12} />
          Criar Arma
        </button>
      </div>

      {/* Slots */}
      <div className="space-y-4">
        {[0, 1].map((index) => {
          const weapon = activeWeapons[index];
          // Arma Grande ocupa as duas mãos: o segundo espaço fica preso a ela
          const heldByTwoHanded = !weapon && index === 1 && activeWeapons[0] && isTwoHanded(activeWeapons[0]);
          if (heldByTwoHanded) {
            return (
              <div key={`equip-slot-${index}`} className="equip-slot relative">
                <div className="equip-slot-inner h-12 bg-black border-2 border-dashed border-primary/20 flex items-center justify-center text-primary/40 uppercase font-bold text-[10px] tracking-widest">
                  Duas mãos · {activeWeapons[0].name || 'arma'}
                </div>
              </div>
            );
          }
          return (
            <div key={`equip-slot-${index}`} className="equip-slot relative">
              {weapon ? (
                <div className="animate-in fade-in-50 slide-in-from-top-2 duration-300">

                  <WeaponEditor
                    weapon={weapon}
                    onUpdate={(field, value) => onUpdateWeapon(weapon.id, field, value)}
                    onDelete={() => onDeleteWeapon(weapon.id)}
                    onRollTest={() => onRollWeaponTest(weapon)}
                    onCloseMenu={onCloseMenu}
                  />
                </div>
              ) : (
                <div className="equip-slot-inner h-32 bg-black border-2 border-dashed border-primary/30 flex flex-col items-center justify-center text-primary/40 uppercase font-bold text-[10px] tracking-widest gap-2 transition-all duration-200">
                  <span>Slot {index + 1} Livre</span>
                  <span className="text-center px-4 opacity-50">
                    Arraste uma arma do inventário e solte aqui para equipar
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
