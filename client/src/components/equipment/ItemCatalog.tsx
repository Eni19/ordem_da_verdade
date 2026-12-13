// Catálogo de itens: as abas por categoria em cima e os recortes de papel espalhados sobre o
// fundo escuro como um álbum de recortes. Tocar num item abre a bancada (WeaponForge), com os
// detalhes e os botões de guardar. Os dados vêm de data/items.ts; a conversão para a ficha de utils/items.ts.
import { useMemo, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { ITEM_CATALOG, ITEM_CATEGORIES, itemArt, parseItemShape, type CatalogItem, type ItemCategory } from '@/data/items';
import { type WeaponSpecialTraitId } from '@/data/weapons';
import { catalogToWeaponData } from '@/utils/items';
import { createWeapon } from '@/utils/weapons';
import type { MainContainer } from './containers';
import WeaponForge, { type BenchStat, type ForgeOrigin } from './WeaponForge';
import { playStow } from './stowAnimation';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  /** Guarda o item; devolve false se não coube (mensagem já mostrada). Armas levam os aprimoramentos da bancada. */
  onAdd: (entry: CatalogItem, destino: 'main' | 'pocket', specialTraits?: WeaponSpecialTraitId[]) => boolean;
  onUseContainer: (container: MainContainer) => void;
  onBlankItem: () => void;
  hasProtection: boolean;
  currentContainer: MainContainer;
  /** Antes da animação de guardar: o painel mostra o destino (aba certa, rolado até lá). */
  onStowStart?: (destino: 'main' | 'pocket') => void;
}

/** Inclinação pequena e estável por item: o recorte não fica reto, mas a página fica calma. */
function tilt(id: string) {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return ((((h >>> 0) & 0xff) / 255) * 2 - 1) * 5;
}

/** Para onde cada recorte voa quando a bancada abre (estável por item). */
function scatter(id: string, i: number) {
  const a = (tilt(id + 'x') / 5) * Math.PI + i;
  return { '--sx': `${Math.round(Math.cos(a) * 340)}px`, '--sy': `${Math.round(Math.sin(a) * 260 + 80)}px`, '--sr': `${Math.round(tilt(id) * 6)}deg` };
}

export default function ItemCatalog({ isOpen, onClose, onAdd, onUseContainer, onBlankItem, hasProtection, currentContainer, onStowStart }: Props) {
  const [category, setCategory] = useState<ItemCategory>('armas');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  // bancada de montagem: arma escolhida, de onde o recorte saiu e os aprimoramentos postos
  const [forge, setForge] = useState<{ id: string; origin: ForgeOrigin | null } | null>(null);
  const [specials, setSpecials] = useState<WeaponSpecialTraitId[]>([]);

  const items = useMemo(() => ITEM_CATALOG.filter((i) => i.category === category && !i.hidden), [category]);
  const selected = ITEM_CATALOG.find((i) => i.id === selectedId && i.category === category) ?? null;

  const notify = (text: string) => {
    setFlash(text);
    window.setTimeout(() => setFlash((cur) => (cur === text ? null : cur)), 1600);
  };

  const [stowing, setStowing] = useState(false);
  const close = () => {
    setForge(null);
    setSpecials([]);
    setStowing(false);
    onClose();
  };

  /** Guarda e toca a animação: o catálogo encolhe até a mochila (ou bolsos) e fecha. */
  const add = async (destino: 'main' | 'pocket') => {
    if (!selected || stowing) return;
    const traits = forge && selected.weapon ? specials : undefined;
    if (!onAdd(selected, destino, traits)) return;
    const content = document.querySelector<HTMLElement>('.eq-catalog');
    const art = content?.querySelector<HTMLImageElement>('[data-stow-art]') ?? null;
    setStowing(true);
    onStowStart?.(destino);
    // espera o painel trocar de aba e rolar até o destino
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const target = document.querySelector<HTMLElement>(`[data-stow-target="${destino}"]`);
    if (!target) {
      setStowing(false);
      notify(destino === 'main' ? 'Guardado na mochila' : 'Guardado nos bolsos');
      return;
    }
    await playStow({
      content,
      overlay: document.querySelector<HTMLElement>('[data-slot="dialog-overlay"]'),
      art,
      target,
    });
    close();
  };

  const forgeEntry = forge ? ITEM_CATALOG.find((i) => i.id === forge.id) ?? null : null;
  const forgeWeapon = forgeEntry?.weapon ? { ...createWeapon('bancada'), ...catalogToWeaponData(forgeEntry), specialTraits: specials } : null;

  const openForge = (it: CatalogItem, button: HTMLElement) => {
    const img = button.querySelector('img');
    setSelectedId(it.id);
    setSpecials([]);
    setFlash(null);
    setForge({ id: it.id, origin: img ? { rect: img.getBoundingClientRect(), rotate: tilt(it.id) } : null });
  };

  const benchStats = (it: CatalogItem): BenchStat[] | undefined => {
    if (it.protection)
      return [
        { label: 'evasão', value: `+${it.protection.defenseBonus}`, big: true },
        { label: 'tipo', value: it.protection.protectionType === 'heavy' ? 'Pesada' : 'Leve' },
      ];
    return undefined;
  };

  const benchActions = (it: CatalogItem) =>
    it.container ? (
      <div className="grid">
        <button
          type="button"
          className="eq-cmd eq-cmd-hot"
          disabled={currentContainer === it.container}
          onClick={() => {
            onUseContainer(it.container!);
            notify('Mochila trocada');
          }}
        >
          {currentContainer === it.container ? 'Em uso' : 'Usar como mochila'}
          <small>inventário</small>
        </button>
      </div>
    ) : it.protection && hasProtection ? (
      <p className="px-3 py-3 text-center font-mono text-[10px] uppercase tracking-[0.15em] text-white/60">
        Já há uma proteção na ficha. Remova a atual para trocar.
      </p>
    ) : (
      <div className="grid grid-cols-2">
        <button type="button" className="eq-cmd eq-cmd-hot" disabled={stowing} onClick={() => add('main')}>
          Guardar
          <small>na mochila</small>
        </button>
        <button type="button" className="eq-cmd border-l border-primary/30" disabled={stowing} onClick={() => add('pocket')}>
          Guardar
          <small>nos bolsos</small>
        </button>
      </div>
    );

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && close()}>
      <DialogContent
        onOpenAutoFocus={(e) => e.preventDefault()}
        className="eq-catalog z-[90] flex h-[90vh] w-[96vw] max-w-[96vw] flex-col gap-0 overflow-hidden rounded-none border-2 border-primary bg-black p-0 sm:max-w-5xl"
      >
        <div className="flex items-end justify-between gap-3 border-b border-primary/30 px-4 pb-2 pt-3 pr-12">
          <div>
            <div className="font-mono text-[9px] font-bold uppercase tracking-[0.3em] text-primary">Inventário</div>
            <DialogTitle className="font-display text-4xl uppercase leading-[0.85] text-white">Catálogo</DialogTitle>
            <DialogDescription className="sr-only">Escolha um item por categoria e guarde na mochila ou nos bolsos.</DialogDescription>
          </div>
          <button
            type="button"
            onClick={onBlankItem}
            className="border border-primary/60 px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-primary transition-colors hover:bg-primary hover:text-black"
          >
            + Item em branco
          </button>
        </div>

        {/* as abas quebram linha em vez de rolar de lado: todas ficam sempre à vista */}
        <div className="eq-catalog-tabs flex shrink-0 flex-wrap border-b border-primary/40" role="tablist">
          {ITEM_CATEGORIES.map((c) => {
            const count = ITEM_CATALOG.filter((i) => i.category === c.id && !i.hidden).length;
            const active = c.id === category;
            return (
              <button
                key={c.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setCategory(c.id);
                  setForge(null);
                  setSelectedId(null);
                }}
                className={`-mb-px shrink-0 border-b border-r border-primary/30 px-2.5 pb-1.5 pt-2 font-display text-base uppercase leading-none transition-colors sm:px-3 sm:text-lg ${
                  active ? 'bg-primary text-black' : 'text-primary hover:bg-primary/15'
                }`}
              >
                {c.label}
                <small className={`ml-1 font-mono text-[9px] ${active ? 'text-black/70' : 'text-white/40'}`}>{count}</small>
              </button>
            );
          })}
        </div>

        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          <div className="eq-catalog-board min-h-0 flex-1 overflow-y-auto">
            {/* disposição editorial: um item grande, outros menores, colunas desencontradas e
                bastante espaço vazio entre eles (o padrão se repete a cada 5 itens, ver .eq-mag) */}
            <div key={category} className="eq-mag px-5 pb-20 pt-8 sm:px-10" data-scatter={forge ? '' : undefined}>
              {items.map((it, i) => {
                const isSel = it.id === selectedId;
                return (
                  <button
                    key={it.id}
                    type="button"
                    onClick={(e) => openForge(it, e.currentTarget)}
                    aria-pressed={isSel}
                    aria-label={it.name}
                    data-large={it.large ? '' : undefined}
                    data-small={it.small ? '' : undefined}
                    className="eq-cut group relative flex flex-col"
                    style={{ '--rot': `${tilt(it.id)}deg`, animationDelay: forge ? `${(i % 6) * 25}ms` : `${i * 60}ms`, ...scatter(it.id, i) } as React.CSSProperties}
                  >
                    <span className="eq-cut-frame relative flex min-h-0 flex-1 items-center justify-center">
                      {isSel && <span className="eq-tape" aria-hidden />}
                      <img src={itemArt(it)} alt="" loading="lazy" draggable={false} className="eq-cut-img max-h-full max-w-full object-contain" />
                    </span>
                    <span className="mt-2 flex items-baseline gap-2 border-t border-white/15 pt-1.5 text-left">
                      <span className="font-mono text-[9px] font-bold text-primary">{String(i + 1).padStart(2, '0')}</span>
                      <span
                        className={`truncate font-mono text-[10px] font-bold uppercase tracking-[0.15em] ${
                          isSel ? 'text-primary' : 'text-white/60 group-hover:text-white'
                        }`}
                      >
                        {it.name}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

        </div>

        <AnimatePresence>
          {forgeEntry && (
            <WeaponForge
              key={forgeEntry.id}
              weapon={forgeWeapon}
              name={forgeEntry.name}
              description={forgeEntry.weapon ? undefined : forgeEntry.description}
              shape={parseItemShape(forgeEntry.shape)}
              itemStats={benchStats(forgeEntry)}
              art={itemArt(forgeEntry)}
              origin={forge!.origin}
              kicker={ITEM_CATEGORIES.find((c) => c.id === forgeEntry.category)?.label ?? 'item'}
              onChange={setSpecials}
              onBack={() => setForge(null)}
              flash={flash}
              actions={benchActions(forgeEntry)}
            />
          )}
        </AnimatePresence>
      </DialogContent>
    </Dialog>
  );
}
