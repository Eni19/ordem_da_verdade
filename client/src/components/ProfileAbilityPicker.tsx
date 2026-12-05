import { Check, Plus, Zap } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { PROFILES, type ProfileAbility, type ProfileId } from '@/data/profiles';

interface ProfileAbilityPickerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  profileId: ProfileId | null;
  knownAbilityIds: string[];
  onAdd: (ability: ProfileAbility) => void;
}

// Lista as habilidades do perfil escolhido para adicionar à aba Habilidades
export default function ProfileAbilityPicker({ open, onOpenChange, profileId, knownAbilityIds, onAdd }: ProfileAbilityPickerProps) {
  const definition = profileId ? PROFILES[profileId] : null;
  const abilities = definition ? [definition.core, ...definition.abilities] : [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-black border-2 border-primary max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl text-primary uppercase">
            Habilidades de {definition?.name ?? 'perfil'}
          </DialogTitle>
          <DialogDescription className="font-mono text-xs">
            {definition
              ? 'Aprenda com Treinamento (nível 3 e níveis ímpares seguintes). O nível de cada habilidade é ajustado no cartão.'
              : 'Escolha um perfil no painel do perfil para ver as habilidades dele.'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          {abilities.map((ability) => {
            const known = knownAbilityIds.includes(ability.id);
            return (
              <div
                key={ability.id}
                className="ability-option border p-2 space-y-1"
                style={{ borderColor: known ? '#3f3f46' : definition!.color }}
              >
                <div className="flex items-center gap-2">
                  <span className="font-display text-base uppercase leading-none" style={{ color: known ? '#71717a' : definition!.color }}>
                    {ability.name}
                  </span>
                  {ability.core && <span className="text-[9px] font-mono uppercase border px-1 text-white/60 border-white/30">Perfil</span>}
                  <span className="text-[10px] font-mono text-white/40">{ability.cost}</span>
                  <button
                    type="button"
                    onClick={() => onAdd(ability)}
                    disabled={known}
                    className="ml-auto h-6 px-2 flex items-center gap-1 text-[10px] font-bold uppercase text-black disabled:bg-zinc-800 disabled:text-zinc-500"
                    style={{ backgroundColor: known ? undefined : definition!.color }}
                    aria-label={known ? `${ability.name} já aprendida` : `Adicionar ${ability.name}`}
                  >
                    {known ? <><Check size={12} /> Na ficha</> : <><Plus size={12} /> Adicionar</>}
                  </button>
                </div>
                <p className="text-[11px] font-mono text-white/70 leading-snug">{ability.base}</p>
                <p className="text-[10px] font-mono text-white/40 leading-snug">
                  <span className="uppercase">Aprimorado:</span> {ability.aprimorado}
                </p>
                {ability.automation && (
                  <p className="text-[10px] font-mono leading-snug flex gap-1" style={{ color: definition!.color }}>
                    <Zap size={11} className="shrink-0 mt-px" /> {ability.automation}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
