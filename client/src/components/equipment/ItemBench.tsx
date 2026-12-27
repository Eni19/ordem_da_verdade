// Edição de qualquer item do inventário na mesma bancada do catálogo. Arma: nome,
// aprimoramentos (traços especiais), números, traços de fábrica e custo. Outros itens: nome,
// descrição, tamanho e números (evasão da proteção). Excluir fica no rodapé; o resto (perícia,
// efeito extra, notas, formato) fica em "Mais opções", no editor antigo do item.
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import type { Weapon } from '@/utils/weapons';
import type { WeaponSpecialTraitId } from '@/data/weapons';
import { PRECOS, type Preco } from '@/data/riqueza';
import WeaponForge, { type BenchStat } from './WeaponForge';

export interface BenchItem {
  id: string;
  name: string;
  description: string;
  shape: boolean[][];
  type: string;
  defenseBonus?: number;
  protectionType?: 'light' | 'heavy';
  preco?: Preco;
}

interface Props {
  item: BenchItem | null;
  /** A arma, quando o item é arma. */
  weapon?: Weapon | null;
  art?: string;
  kicker: string;
  /** Item de munição: o Dado de Munição da mochila. */
  ammo?: React.ReactNode;
  onRename: (name: string) => void;
  onDescribe: (description: string) => void;
  /** Preço do item (undefined = deixar em branco). */
  onPrice: (preco: Preco | undefined) => void;
  onChangeTraits: (specialTraits: WeaponSpecialTraitId[]) => void;
  onMoreOptions: () => void;
  /** Pede para excluir o item (a confirmação é do painel). */
  onDelete: () => void;
  onClose: () => void;
}

export default function ItemBench({ item, weapon, art, kicker, ammo, onRename, onDescribe, onPrice, onChangeTraits, onMoreOptions, onDelete, onClose }: Props) {
  const stats: BenchStat[] | undefined =
    item?.type === 'protection'
      ? [
          { label: 'evasão', value: `+${item.defenseBonus ?? 0}`, big: true },
          { label: 'tipo', value: item.protectionType === 'heavy' ? 'Pesada' : 'Leve' },
        ]
      : undefined;
  return (
    <Dialog open={!!item} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        onOpenAutoFocus={(e) => e.preventDefault()}
        className="eq-catalog z-[90] flex h-[90vh] w-[96vw] max-w-[96vw] flex-col gap-0 overflow-hidden rounded-none border-2 border-primary bg-black p-0 sm:max-w-5xl"
      >
        <DialogTitle className="sr-only">Editar item</DialogTitle>
        <DialogDescription className="sr-only">Nome, descrição e detalhes do item.</DialogDescription>
        {item && (
          <WeaponForge
            weapon={weapon ?? null}
            name={weapon?.name ?? item.name}
            description={item.description}
            shape={item.shape}
            itemStats={stats}
            art={art}
            origin={null}
            kicker={kicker}
            backLabel="fechar"
            onRename={onRename}
            onDescribe={weapon ? undefined : onDescribe}
            onChange={onChangeTraits}
            onBack={onClose}
            actions={
              <>
              {ammo && <div className="border-b border-primary/30 px-3 py-2">{ammo}</div>}
              <div className="flex items-center gap-3 border-b border-primary/30 px-3 py-2">
                <span className="w-24 shrink-0 font-mono text-[10px] font-bold uppercase leading-tight tracking-wider text-white/60">
                  Preço
                  <span className="block text-primary">{PRECOS.find((p) => p.valor === item.preco)?.nome ?? 'em branco'}</span>
                </span>
                <div className="grid flex-1 grid-cols-7 border border-primary/40" role="group" aria-label="Preço do item">
                  {PRECOS.map((p, i) => (
                    <button
                      key={p.valor}
                      type="button"
                      title={`${p.nome}: ${p.guia}`}
                      aria-label={`Preço ${p.rotulo}, ${p.nome}`}
                      aria-pressed={item.preco === p.valor}
                      onClick={() => onPrice(item.preco === p.valor ? undefined : p.valor)}
                      className={`eq-cmd min-h-0 py-2 ${item.preco === p.valor ? 'eq-cmd-hot' : ''} ${i ? 'border-l border-primary/30' : ''}`}
                    >
                      {p.rotulo}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-[1fr_1fr_auto]">
                <button type="button" className="eq-cmd eq-cmd-hot" onClick={onClose}>
                  Pronto
                  <small>salva sozinho</small>
                </button>
                <button type="button" className="eq-cmd border-l border-primary/30" onClick={onMoreOptions}>
                  Mais opções
                  <small>{weapon ? 'perícia, notas' : 'formato, notas'}</small>
                </button>
                <button type="button" className="eq-cmd eq-cmd-danger border-l border-primary/30 px-4" onClick={onDelete}>
                  Excluir
                  <small>item</small>
                </button>
              </div>
              </>
            }
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
