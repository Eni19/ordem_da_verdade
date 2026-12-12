// Edição da arma do inventário na mesma bancada do catálogo: nome, aprimoramentos (traços
// especiais), números, traços de fábrica e custo. O resto (perícia, efeito extra, notas,
// tamanho, excluir) fica em "Mais opções", no editor antigo do item.
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import type { Weapon } from '@/utils/weapons';
import type { WeaponSpecialTraitId } from '@/data/weapons';
import WeaponForge from './WeaponForge';

interface Props {
  weapon: Weapon | null;
  art?: string;
  onRename: (name: string) => void;
  onChangeTraits: (specialTraits: WeaponSpecialTraitId[]) => void;
  onMoreOptions: () => void;
  onClose: () => void;
}

export default function WeaponBench({ weapon, art, onRename, onChangeTraits, onMoreOptions, onClose }: Props) {
  return (
    <Dialog open={!!weapon} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        onOpenAutoFocus={(e) => e.preventDefault()}
        className="eq-catalog z-[90] flex h-[90vh] w-[96vw] max-w-[96vw] flex-col gap-0 overflow-hidden rounded-none border-2 border-primary bg-black p-0 sm:max-w-5xl"
      >
        <DialogTitle className="sr-only">Editar arma</DialogTitle>
        <DialogDescription className="sr-only">Nome e aprimoramentos da arma.</DialogDescription>
        {weapon && (
          <WeaponForge
            weapon={weapon}
            name={weapon.name}
            art={art}
            origin={null}
            kicker="inventário"
            backLabel="fechar"
            onRename={onRename}
            onChange={onChangeTraits}
            onBack={onClose}
            actions={
              <div className="grid grid-cols-2">
                <button type="button" className="eq-cmd eq-cmd-hot" onClick={onClose}>
                  Pronto
                  <small>salva sozinho</small>
                </button>
                <button type="button" className="eq-cmd border-l border-primary/30" onClick={onMoreOptions}>
                  Mais opções
                  <small>perícia, notas, excluir</small>
                </button>
              </div>
            }
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
