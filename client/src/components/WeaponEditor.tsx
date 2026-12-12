import { useState } from 'react';
import { Trash2, Plus, Minus } from 'lucide-react';
import { toast } from 'sonner';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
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
import {
  WEAPON_GROUP_LABELS,
  WEAPON_RANGE_LABELS,
  WEAPON_REACH_DESCRIPTIONS,
  WEAPON_REACH_LABELS,
  WEAPON_SPECIAL_TRAITS,
  WEAPON_SPECIAL_TRAIT_IDS,
  WEAPON_TRAITS,
  WEAPON_TRAIT_IDS,
  type WeaponGroup,
  type WeaponRange,
  type WeaponReach,
  type WeaponSpecialTraitId,
  type WeaponTraitId,
} from '@/data/weapons';
import {
  MAX_SPECIAL_TRAITS,
  ammoAfterSceneRoll,
  countLimitedSpecialTraits,
  describeWeaponStats,
  defaultSkillForRange,
  getCurrentAmmoDie,
  getInitialAmmoDie,
  getWeaponCost,
  getWeaponWeight,
  isTwoHanded,
  pruneSpecialTraits,
  removeSpecialTrait,
  shiftAmmoDie,
  specialTraitBlockReason,
  type Weapon,
  type WeaponTag,
} from '@/utils/weapons';
import { rollDie } from '@/utils/dice';

const ATTRIBUTE_OPTIONS = ['físico', 'mental', 'emoção'];

const autoResizeTextarea = (el: HTMLTextAreaElement) => {
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight}px`;
};

interface WeaponEditorProps {
  weapon: Weapon;
  onUpdate: (field: keyof Weapon, value: any) => void;
  onDelete?: () => void;
  onRollTest?: () => void;
  onCloseMenu?: () => void;
  hideName?: boolean;
  isInspectMode?: boolean;
}

const signed = (n: number) => (n >= 0 ? `+${n}` : `${n}`);

const weaponStats = describeWeaponStats;

export function AmmoTracker({ weapon, onUpdate }: { weapon: Weapon; onUpdate: WeaponEditorProps['onUpdate'] }) {
  const die = getCurrentAmmoDie(weapon);
  const endScene = () => {
    if (die <= 0) return;
    const roll = rollDie(die);
    const next = ammoAfterSceneRoll(die, roll);
    onUpdate('ammoDie', next);
    if (next === 0) toast.error(`Munição: rolou 1 no d${die}. A munição acabou.`);
    else if (next < die) toast.warning(`Munição: rolou 1 no d${die}. O dado desce para d${next}.`);
    else toast.info(`Munição: rolou ${roll} no d${die}. Continua d${die}.`);
  };

  return (
    <div className="flex items-center gap-1 text-[10px] uppercase font-bold text-primary">
      <span className="mr-1">Munição</span>
      <button
        type="button"
        onClick={() => onUpdate('ammoDie', shiftAmmoDie(die, -1))}
        className="w-6 h-6 border border-primary flex items-center justify-center hover:bg-primary/10"
        aria-label="Descer o dado de munição"
      >
        <Minus size={10} />
      </button>
      <span className={`min-w-[2.5rem] text-center font-mono text-xs ${die === 0 ? 'text-red-500' : ''}`}>
        {die === 0 ? 'Vazia' : `d${die}`}
      </span>
      <button
        type="button"
        onClick={() => onUpdate('ammoDie', shiftAmmoDie(die, 1))}
        className="w-6 h-6 border border-primary flex items-center justify-center hover:bg-primary/10"
        aria-label="Subir o dado de munição"
      >
        <Plus size={10} />
      </button>
      <button
        type="button"
        onClick={endScene}
        disabled={die === 0}
        className="ml-auto px-2 h-6 border border-primary hover:bg-primary/10 disabled:opacity-30"
        title="Rolar o Dado de Munição no fim de uma cena em que usou munição"
      >
        Fim de cena
      </button>
      <button
        type="button"
        onClick={() => onUpdate('ammoDie', getInitialAmmoDie(weapon))}
        className="px-2 h-6 border border-primary hover:bg-primary/10"
        title="Pacote de munição novo"
      >
        Novo pacote
      </button>
    </div>
  );
}

export default function WeaponEditor({
  weapon,
  onUpdate,
  onDelete,
  onRollTest,
  onCloseMenu,
  hideName,
  isInspectMode = false,
}: WeaponEditorProps) {
  const [isAddingTag, setIsAddingTag] = useState(false);
  const [newTagName, setNewTagName] = useState('');
  const [newTagDescription, setNewTagDescription] = useState('');
  const [selectedTagId, setSelectedTagId] = useState<string | null>(null);
  const [isRemoving, setIsRemoving] = useState(false);
  const [pendingDeleteWeapon, setPendingDeleteWeapon] = useState(false);

  // Começa recolhida quando está equipada na lista lateral
  const [isCollapsed, setIsCollapsed] = useState(weapon.isActive && !isInspectMode);

  const traits = weapon.traits ?? [];
  const specialTraits = weapon.specialTraits ?? [];
  const usesAmmo = traits.includes('requer_municao');

  /** Aplica várias mudanças e limpa traços especiais que deixaram de valer. */
  const update = (patch: Partial<Weapon>) => {
    const next = { ...weapon, ...patch } as Weapon;
    Object.entries(patch).forEach(([key, value]) => onUpdate(key as keyof Weapon, value));
    const pruned = pruneSpecialTraits(next);
    if (pruned.length !== next.specialTraits.length) onUpdate('specialTraits', pruned);
  };

  const setRange = (range: WeaponRange) => {
    const patch: Partial<Weapon> = { range, reach: range === 'ranged' ? weapon.reach ?? 'curto' : undefined };
    if (weapon.skill === defaultSkillForRange(weapon.range) || !weapon.skill) patch.skill = defaultSkillForRange(range);
    if (range === 'melee') patch.firearm = false;
    update(patch);
  };

  const toggleTrait = (id: WeaponTraitId) => {
    update({ traits: traits.includes(id) ? traits.filter((t) => t !== id) : [...traits, id] });
  };

  const toggleSpecial = (id: WeaponSpecialTraitId) => {
    if (specialTraits.includes(id)) {
      onUpdate('specialTraits', removeSpecialTrait(specialTraits, id));
      return;
    }
    if (specialTraitBlockReason(weapon, id)) return;
    onUpdate('specialTraits', [...specialTraits, id]);
  };

  const handleAddTag = () => {
    if (!newTagName.trim()) return;
    const newTag: WeaponTag = {
      id: Date.now().toString(),
      name: newTagName,
      description: newTagDescription,
    };
    onUpdate('tags', [...weapon.tags, newTag]);
    setNewTagName('');
    setNewTagDescription('');
    setIsAddingTag(false);
  };

  const handleRemoveTag = (tagId: string) => {
    onUpdate('tags', weapon.tags.filter((tag) => tag.id !== tagId));
  };

  const traitChip = (active: boolean, disabled = false) =>
    `px-1.5 py-0.5 text-[10px] uppercase font-bold border transition-colors ${
      active
        ? 'bg-primary border-primary text-black'
        : disabled
          ? 'border-primary/20 text-primary/25 cursor-not-allowed'
          : 'border-primary/50 text-primary hover:bg-primary/10'
    }`;

  const activeTraitNames = [
    ...traits.map((t) => WEAPON_TRAITS[t]),
    ...specialTraits.map((t) => WEAPON_SPECIAL_TRAITS[t]),
  ];

  return (
    <div
      className={`border border-primary p-3 space-y-2 transition-all duration-300 ${
        isRemoving
          ? 'opacity-0 scale-95 max-h-0 overflow-hidden'
          : 'opacity-100 scale-100 max-h-[5000px]'
      } ${weapon.isActive ? 'bg-black/40 ring-1 ring-primary/20' : 'bg-black'}`}
    >
      {isCollapsed ? (
        // --- resumo (arma equipada) ---
        <div className="flex flex-col gap-2 w-full overflow-hidden">
          <div className="flex items-center justify-between w-full">
            <span className="font-display text-sm text-primary uppercase font-bold truncate">
              {weapon.name || 'Arma sem nome'}
            </span>
            <div className="flex items-center gap-1 flex-shrink-0">
              <button
                onClick={() => setIsCollapsed(false)}
                className="px-2 py-1 text-[10px] font-bold uppercase border border-primary text-primary hover:bg-primary/10 transition-colors"
                title="Editar arma"
              >
                Editar
              </button>
              <button
                onClick={() => onUpdate('isActive', false)}
                className="px-2 py-1 text-[10px] font-bold uppercase border border-primary bg-primary text-black hover:bg-primary/80 transition-colors"
                title="Desequipar"
              >
                Desequipar
              </button>
            </div>
          </div>
          <div className="flex items-center gap-2 text-[10px] text-primary/70 uppercase font-bold w-full flex-wrap">
            {weaponStats(weapon).map((s, i) => (
              <span key={s} className="flex items-center gap-2">
                {i > 0 && <span>|</span>}
                {s}
              </span>
            ))}
            {isTwoHanded(weapon) && (
              <>
                <span>|</span>
                <span>Duas mãos</span>
              </>
            )}
          </div>

          {activeTraitNames.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {activeTraitNames.map((t) => (
                <span
                  key={t.name}
                  title={t.description}
                  className="px-1 bg-primary/20 text-primary text-[9px] border border-primary/30 uppercase font-bold cursor-help"
                >
                  {t.name}
                </span>
              ))}
            </div>
          )}

          {usesAmmo && <AmmoTracker weapon={weapon} onUpdate={onUpdate} />}

          {weapon.hasExtraEffect && weapon.extraEffect && (
            <div className="w-full text-[10px] text-primary/80 italic mt-1 leading-tight whitespace-pre-wrap break-words max-h-32 overflow-y-auto pr-1">
              {weapon.extraEffect}
            </div>
          )}

          {weapon.tags && weapon.tags.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {weapon.tags.map((tag) => (
                <span key={tag.id} title={tag.description} className="px-1 text-primary/70 text-[9px] border border-primary/30 uppercase font-bold">
                  {tag.name}
                </span>
              ))}
            </div>
          )}
          {onRollTest && (
            <button
              onClick={onRollTest}
              className="w-full mt-1 btn-occult py-2 text-xs flex items-center justify-center"
            >
              Atacar
            </button>
          )}
        </div>
      ) : (
        // --- edição ---
        <>
          <div className="flex items-center gap-2 justify-between">
            {!hideName && (
              <input
                type="text"
                value={weapon.name}
                onChange={(e) => onUpdate('name', e.target.value)}
                className="flex-1 font-display text-sm text-primary uppercase bg-transparent border-b border-primary focus:outline-none focus:ring-0 py-0.5"
                placeholder="Nome da arma"
              />
            )}
            {weapon.isActive && !isInspectMode && (
              <span
                className={`px-2 py-1 text-xs font-bold uppercase border-2 bg-primary border-primary text-black ${hideName ? 'w-full text-center' : ''}`}
              >
                ✓ Equipada
              </span>
            )}
            {weapon.isActive && !isInspectMode && (
              <button
                onClick={() => setIsCollapsed(true)}
                className="px-2 py-1 text-[10px] font-bold uppercase border border-primary text-primary hover:bg-primary/10 transition-colors ml-1"
                title="Minimizar"
              >
                Minimizar
              </button>
            )}
          </div>

          {/* Grupo e alcance */}
          <div className="grid grid-cols-2 gap-2">
            <div className="flex items-center border border-primary bg-input h-8 overflow-hidden">
              {(['simples', 'marcial'] as WeaponGroup[]).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => update({ group: opt })}
                  className={`flex-1 h-full text-[10px] font-bold uppercase transition-all ${
                    (weapon.group ?? 'simples') === opt ? 'bg-primary text-black' : 'text-primary hover:bg-primary/10'
                  }`}
                >
                  {WEAPON_GROUP_LABELS[opt]}
                </button>
              ))}
            </div>
            <div className="flex items-center border border-primary bg-input h-8 overflow-hidden">
              {(['melee', 'ranged'] as WeaponRange[]).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setRange(opt)}
                  className={`flex-1 h-full text-[10px] font-bold uppercase transition-all ${
                    weapon.range === opt ? 'bg-primary text-black' : 'text-primary hover:bg-primary/10'
                  }`}
                >
                  {WEAPON_RANGE_LABELS[opt]}
                </button>
              ))}
            </div>
          </div>

          {weapon.range === 'ranged' && (
            <div className="flex items-center gap-2">
              <div className="flex flex-1 items-center border border-primary bg-input h-8 overflow-hidden">
                {(['curto', 'medio', 'longo'] as WeaponReach[]).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    title={WEAPON_REACH_DESCRIPTIONS[opt]}
                    onClick={() => update({ reach: opt })}
                    className={`flex-1 h-full text-[10px] font-bold uppercase transition-all ${
                      (weapon.reach ?? 'curto') === opt ? 'bg-primary text-black' : 'text-primary hover:bg-primary/10'
                    }`}
                  >
                    {WEAPON_REACH_LABELS[opt]}
                  </button>
                ))}
              </div>
              <label className="flex items-center gap-1.5 text-[10px] uppercase font-bold text-primary flex-shrink-0">
                <Checkbox
                  checked={!!weapon.firearm}
                  onCheckedChange={(v) => update({ firearm: !!v })}
                  className="border-primary"
                />
                Arma de fogo
              </label>
            </div>
          )}

          {/* Números e teste */}
          <div className="grid grid-cols-4 gap-2">
            <label className="flex flex-col gap-0.5 text-[9px] uppercase font-bold text-primary/70">
              Bônus de dano
              <input
                type="number"
                value={weapon.damageBonus}
                onChange={(e) => update({ damageBonus: parseInt(e.target.value) || 0 })}
                className="bg-input border border-primary text-primary text-xs p-1 h-8 text-center focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </label>
            <label className="flex flex-col gap-0.5 text-[9px] uppercase font-bold text-primary/70">
              Custo base
              <input
                type="number"
                min="0"
                value={weapon.baseCost}
                onChange={(e) => update({ baseCost: Math.max(0, parseInt(e.target.value) || 0) })}
                className="bg-input border border-primary text-primary text-xs p-1 h-8 text-center focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </label>
            <label className="flex flex-col gap-0.5 text-[9px] uppercase font-bold text-primary/70">
              Perícia
              <select
                value={weapon.skill}
                onChange={(e) => onUpdate('skill', e.target.value)}
                className="bg-input border border-primary text-primary text-xs p-1 h-8 focus:outline-none focus:ring-1 focus:ring-primary"
              >
                <option value="Luta">Luta</option>
                <option value="Pontaria">Pontaria</option>
                <option value="Ocultismo">Ocultismo</option>
              </select>
            </label>
            <label className="flex flex-col gap-0.5 text-[9px] uppercase font-bold text-primary/70">
              Atributo
              <select
                value={weapon.attribute}
                onChange={(e) => onUpdate('attribute', e.target.value)}
                className="bg-input border border-primary text-primary text-xs p-1 h-8 focus:outline-none focus:ring-1 focus:ring-primary"
              >
                {ATTRIBUTE_OPTIONS.map((attribute) => (
                  <option key={attribute} value={attribute}>
                    {attribute.charAt(0).toUpperCase() + attribute.slice(1)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10px] uppercase font-bold text-primary border border-primary/30 bg-primary/5 px-2 py-1">
            {weaponStats(weapon).map((s) => (
              <span key={s}>{s}</span>
            ))}
            <span>Custo {getWeaponCost(weapon)}</span>
            <span>Peso {getWeaponWeight(weapon)} {getWeaponWeight(weapon) === 1 ? 'item' : 'itens'}</span>
            {isTwoHanded(weapon) && <span>Duas mãos</span>}
          </div>

          {/* Traços */}
          <div className="space-y-1">
            <span className="text-xs text-primary font-bold uppercase">Traços</span>
            <div className="flex flex-wrap gap-1">
              {WEAPON_TRAIT_IDS.map((id) => (
                <button
                  key={id}
                  type="button"
                  title={WEAPON_TRAITS[id].description}
                  onClick={() => toggleTrait(id)}
                  className={traitChip(traits.includes(id))}
                >
                  {WEAPON_TRAITS[id].name}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <span className="text-xs text-primary font-bold uppercase">
              Traços especiais {countLimitedSpecialTraits(weapon)}/{MAX_SPECIAL_TRAITS}
              <span className="text-primary/50 normal-case font-normal"> · +1 de custo cada</span>
            </span>
            <div className="flex flex-wrap gap-1">
              {WEAPON_SPECIAL_TRAIT_IDS.map((id) => {
                const active = specialTraits.includes(id);
                const reason = active ? null : specialTraitBlockReason(weapon, id);
                return (
                  <button
                    key={id}
                    type="button"
                    title={reason ? `${WEAPON_SPECIAL_TRAITS[id].description} (${reason})` : WEAPON_SPECIAL_TRAITS[id].description}
                    onClick={() => toggleSpecial(id)}
                    disabled={!!reason}
                    className={traitChip(active, !!reason)}
                  >
                    {WEAPON_SPECIAL_TRAITS[id].name}
                  </button>
                );
              })}
            </div>
          </div>

          {activeTraitNames.length > 0 && (
            <ul className="text-[10px] text-primary/80 leading-snug space-y-0.5 border-l border-primary/40 pl-2">
              {activeTraitNames.map((t) => (
                <li key={t.name}>
                  <span className="font-bold uppercase">{t.name}:</span> {t.description}
                </li>
              ))}
            </ul>
          )}

          {usesAmmo && <AmmoTracker weapon={weapon} onUpdate={onUpdate} />}

          <label className="flex items-center gap-2 text-xs text-primary">
            <Checkbox
              checked={weapon.hasExtraEffect}
              onCheckedChange={(v) => onUpdate('hasExtraEffect', !!v)}
              className="border-primary"
            />
            <span className="text-xs">Efeito extra</span>
          </label>

          {weapon.hasExtraEffect && (
            <textarea
              value={weapon.extraEffect || ''}
              onChange={(e) => onUpdate('extraEffect', e.target.value)}
              className="w-full bg-transparent border border-primary text-primary text-xs p-1 focus:outline-none focus:ring-1 focus:ring-primary resize-y min-h-[40px] max-h-64 overflow-y-auto break-words"
              placeholder="Descreva o efeito..."
              rows={3}
            />
          )}

          <div className="border-t border-primary pt-2 mt-2">
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs text-primary font-bold uppercase">Notas livres</label>
              <Dialog open={isAddingTag} onOpenChange={setIsAddingTag}>
                <DialogTrigger asChild>
                  <button className="p-1 text-primary hover:bg-primary hover:bg-opacity-10 border border-primary text-xs flex items-center gap-1" aria-label="Adicionar nota">
                    <Plus size={12} />
                  </button>
                </DialogTrigger>
                <DialogContent className="border-2 border-primary bg-black text-primary">
                  <DialogHeader>
                    <DialogTitle className="text-primary">Adicionar nota</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-3">
                    <div>
                      <label className="text-xs font-bold uppercase block mb-1">Nome</label>
                      <input
                        type="text"
                        value={newTagName}
                        onChange={(e) => setNewTagName(e.target.value)}
                        className="w-full bg-input border border-primary text-primary text-sm p-2 focus:outline-none focus:ring-1 focus:ring-primary"
                        placeholder="Nome"
                        autoFocus
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold uppercase block mb-1">Descrição</label>
                      <textarea
                        value={newTagDescription}
                        onChange={(e) => setNewTagDescription(e.target.value)}
                        onInput={(e) => autoResizeTextarea(e.currentTarget)}
                        className="w-full bg-input border border-primary text-primary text-sm p-2 focus:outline-none focus:ring-1 focus:ring-primary resize-none overflow-hidden"
                        placeholder="Descreva..."
                        rows={3}
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={handleAddTag}
                        className="flex-1 px-3 py-2 bg-primary text-black font-bold uppercase text-xs border border-primary hover:bg-primary hover:bg-opacity-80"
                      >
                        Confirmar
                      </button>
                      <button
                        onClick={() => setIsAddingTag(false)}
                        className="flex-1 px-3 py-2 border border-primary text-primary font-bold uppercase text-xs hover:bg-primary hover:bg-opacity-10"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            </div>

            {weapon.tags.length > 0 ? (
              <div className="flex flex-wrap gap-1 mb-2">
                {weapon.tags.map((tag) => (
                  <Dialog
                    key={tag.id}
                    open={selectedTagId === tag.id}
                    onOpenChange={(open) => !open && setSelectedTagId(null)}
                  >
                    <DialogTrigger asChild>
                      <button
                        onClick={() => setSelectedTagId(tag.id)}
                        className="px-2 py-1 text-xs bg-primary bg-opacity-40 border border-primary text-black font-bold hover:bg-opacity-60 transition-all rounded"
                      >
                        {tag.name}
                      </button>
                    </DialogTrigger>
                    <DialogContent className="border-2 border-primary bg-black text-primary max-w-sm">
                      <DialogHeader>
                        <DialogTitle className="text-primary">{tag.name}</DialogTitle>
                      </DialogHeader>
                      <div className="space-y-3">
                        <p className="text-sm whitespace-pre-wrap text-gray-300">{tag.description}</p>
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleRemoveTag(tag.id)}
                            className="flex-1 px-3 py-2 bg-red-600 text-white font-bold uppercase text-xs border border-red-500 hover:bg-red-700"
                          >
                            <Trash2 size={12} className="inline mr-1" />
                            Remover
                          </button>
                          <button
                            onClick={() => setSelectedTagId(null)}
                            className="flex-1 px-3 py-2 border border-primary text-primary font-bold uppercase text-xs hover:bg-primary hover:bg-opacity-10"
                          >
                            Fechar
                          </button>
                        </div>
                      </div>
                    </DialogContent>
                  </Dialog>
                ))}
              </div>
            ) : (
              <p className="text-xs text-gray-500 mb-2">Nenhuma nota</p>
            )}
          </div>

          {!isInspectMode && onRollTest && (
            <div className="w-full pt-2 border-t border-primary">
              <button
                onClick={() => {
                  onRollTest();
                  onCloseMenu?.();
                }}
                className="w-full py-2 bg-primary hover:bg-opacity-80 text-black font-bold uppercase border border-primary transition-all text-xs"
              >
                Atacar
              </button>
            </div>
          )}

          {!isInspectMode && onDelete && (
            <>
              <button
                onClick={() => setPendingDeleteWeapon(true)}
                className="w-full py-2 bg-black border border-red-500 text-red-500 hover:bg-red-500 hover:text-white font-bold uppercase transition-all text-xs"
              >
                <Trash2 className="inline mr-1" size={12} />
                Remover arma
              </button>

              <AlertDialog
                open={pendingDeleteWeapon}
                onOpenChange={(open) => {
                  if (!open) setPendingDeleteWeapon(false);
                }}
              >
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Remover equipamento?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Esta ação remove permanentemente a arma {weapon.name || 'selecionada'}.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={() => {
                        setPendingDeleteWeapon(false);
                        setIsRemoving(true);
                        window.setTimeout(() => {
                          onDelete?.();
                        }, 300);
                      }}
                    >
                      Excluir
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </>
          )}
        </>
      )}
    </div>
  );
}
