// Catálogo de itens: as abas por categoria em cima, os recortes de papel espalhados sobre o
// fundo escuro como um álbum de recortes, e ao lado a ficha do item escolhido com os botões
// de guardar. Os dados vêm de data/items.ts; a conversão para a ficha de utils/items.ts.
import { useMemo, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { ITEM_CATALOG, ITEM_CATEGORIES, itemArt, parseItemShape, type CatalogItem, type ItemCategory } from '@/data/items';
import { WEAPON_TRAITS } from '@/data/weapons';
import { catalogToWeaponData } from '@/utils/items';
import { createWeapon, describeWeaponStats } from '@/utils/weapons';
import type { MainContainer } from './containers';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  /** Guarda o item; devolve false se não coube (mensagem já mostrada). */
  onAdd: (entry: CatalogItem, destino: 'main' | 'pocket') => boolean;
  onUseContainer: (container: MainContainer) => void;
  onBlankItem: () => void;
  hasProtection: boolean;
  currentContainer: MainContainer;
}

/** Inclinação pequena e estável por item: o recorte não fica reto, mas a página fica calma. */
function tilt(id: string) {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return ((((h >>> 0) & 0xff) / 255) * 2 - 1) * 5;
}

export default function ItemCatalog({ isOpen, onClose, onAdd, onUseContainer, onBlankItem, hasProtection, currentContainer }: Props) {
  const [category, setCategory] = useState<ItemCategory>('armas');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  const items = useMemo(() => ITEM_CATALOG.filter((i) => i.category === category), [category]);
  const selected = ITEM_CATALOG.find((i) => i.id === selectedId && i.category === category) ?? null;

  const notify = (text: string) => {
    setFlash(text);
    window.setTimeout(() => setFlash((cur) => (cur === text ? null : cur)), 1600);
  };

  const add = (destino: 'main' | 'pocket') => {
    if (!selected) return;
    if (onAdd(selected, destino)) notify(destino === 'main' ? 'Guardado na mochila' : 'Guardado nos bolsos');
  };

  const weaponPreview = selected?.weapon ? { ...createWeapon('previa'), ...catalogToWeaponData(selected) } : null;
  const shape = selected ? parseItemShape(selected.shape) : [];

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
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

        <div className="eq-catalog-tabs flex shrink-0 overflow-x-auto border-b border-primary/40" role="tablist">
          {ITEM_CATEGORIES.map((c) => {
            const count = ITEM_CATALOG.filter((i) => i.category === c.id).length;
            const active = c.id === category;
            return (
              <button
                key={c.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setCategory(c.id);
                  setSelectedId(null);
                }}
                className={`shrink-0 border-r border-primary/30 px-3 pb-1.5 pt-2 font-display text-lg uppercase leading-none transition-colors ${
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
            <div key={category} className="eq-mag px-5 pb-20 pt-8 sm:px-10">
              {items.map((it, i) => {
                const isSel = it.id === selectedId;
                return (
                  <button
                    key={it.id}
                    type="button"
                    onClick={() => setSelectedId(it.id)}
                    aria-pressed={isSel}
                    aria-label={it.name}
                    className="eq-cut group relative flex flex-col"
                    style={{ '--rot': `${tilt(it.id)}deg`, animationDelay: `${i * 60}ms` } as React.CSSProperties}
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

          <aside className="flex max-h-[46%] shrink-0 flex-col overflow-y-auto border-t border-primary/40 bg-black md:max-h-none md:w-80 md:border-l md:border-t-0">
            {!selected ? (
              <p className="m-auto px-6 py-8 text-center font-mono text-[10px] uppercase tracking-[0.25em] text-white/40">Toque num item</p>
            ) : (
              <>
                <div className="flex gap-3 p-4 md:flex-col">
                  <div className="flex h-24 w-24 shrink-0 items-center justify-center md:h-44 md:w-full">
                    <img src={itemArt(selected)} alt="" className="max-h-full max-w-full -rotate-2 object-contain" draggable={false} />
                  </div>
                  <div className="min-w-0 space-y-2">
                    <div>
                      <div className="font-mono text-[9px] font-bold uppercase tracking-[0.3em] text-primary">
                        {ITEM_CATEGORIES.find((c) => c.id === selected.category)?.label}
                      </div>
                      <h3 className="font-display text-3xl uppercase leading-[0.9] text-white">{selected.name}</h3>
                    </div>
                    <p className="font-mono text-[11px] leading-snug text-white/75">{selected.description}</p>

                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[9px] font-bold uppercase tracking-[0.25em] text-primary">Tamanho</span>
                      <span className="inline-grid gap-px" style={{ gridTemplateColumns: `repeat(${shape[0]?.length ?? 1}, 10px)` }}>
                        {shape.flat().map((on, k) => (
                          <span key={k} className={`h-[10px] w-[10px] ${on ? 'bg-primary' : 'bg-white/10'}`} />
                        ))}
                      </span>
                    </div>

                    {weaponPreview && (
                      <div className="space-y-1.5">
                        <p className="font-mono text-[11px] text-white">{describeWeaponStats(weaponPreview).join(' · ')}</p>
                        {weaponPreview.traits.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {weaponPreview.traits.map((t) => (
                              <span
                                key={t}
                                title={WEAPON_TRAITS[t].description}
                                className="border border-primary/60 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-primary"
                              >
                                {WEAPON_TRAITS[t].name}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                    {selected.protection && (
                      <p className="font-mono text-[11px] text-white">
                        Evasão +{selected.protection.defenseBonus} · {selected.protection.protectionType === 'heavy' ? 'pesada' : 'leve'}
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-auto">
                  {flash && (
                    <p className="eq-flash border-t border-primary/30 px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-primary">
                      {flash}
                    </p>
                  )}
                  {selected.container ? (
                    <div className="grid border-t border-primary/40">
                      <button
                        type="button"
                        className="eq-cmd eq-cmd-hot"
                        disabled={currentContainer === selected.container}
                        onClick={() => {
                          onUseContainer(selected.container!);
                          notify('Mochila trocada');
                        }}
                      >
                        {currentContainer === selected.container ? 'Em uso' : 'Usar como mochila'}
                        <small>inventário</small>
                      </button>
                    </div>
                  ) : selected.protection && hasProtection ? (
                    <p className="border-t border-primary/40 px-3 py-3 font-mono text-[10px] uppercase tracking-[0.15em] text-white/60">
                      Já há uma proteção na ficha. Remova a atual para trocar.
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 border-t border-primary/40">
                      <button type="button" className="eq-cmd eq-cmd-hot" onClick={() => add('main')}>
                        Guardar
                        <small>na mochila</small>
                      </button>
                      <button type="button" className="eq-cmd border-l border-primary/30" onClick={() => add('pocket')}>
                        Guardar
                        <small>nos bolsos</small>
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </aside>
        </div>
      </DialogContent>
    </Dialog>
  );
}
