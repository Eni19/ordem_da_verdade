// Escolha da vocação: as 10 em lista; tocar em uma abre a regra e os valores por patamar no lugar.

import { useEffect, useRef, useState } from 'react';
import { Dices } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import VocacaoPatamares from '@/components/VocacaoPatamares';
import { VOCACOES, type VocacaoId } from '@/data/vocacoes';
import type { Patamar } from '@/data/patamares';
import { rollDie } from '@/utils/dice';
import { opcoesDeEscolha } from '@/utils/vocacoes';

interface VocacaoDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vocation: VocacaoId | '';
  escolha: string;
  patamar: Patamar;
  onConfirmar: (vocation: VocacaoId | '', escolha: string) => void;
}

export default function VocacaoDialog({ open, onOpenChange, vocation, escolha, patamar, onConfirmar }: VocacaoDialogProps) {
  const [aberta, setAberta] = useState<VocacaoId | ''>(vocation);
  const [opcao, setOpcao] = useState(escolha);
  const listaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setAberta(vocation);
    setOpcao(escolha);
    // só ao abrir: depois disso quem manda é o que o jogador toca
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (open && aberta) listaRef.current?.querySelector(`[data-vocacao="${aberta}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [open, aberta]);

  const abrir = (id: VocacaoId | '') => {
    setAberta(id);
    setOpcao(id === vocation ? escolha : '');
  };
  const confirmar = (id: VocacaoId | '', valor: string) => {
    onConfirmar(id, valor);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onOpenAutoFocus={(e) => e.preventDefault()}
        className="z-[90] flex max-h-[88dvh] w-[94vw] max-w-[94vw] flex-col gap-0 overflow-hidden rounded-none border-2 border-primary bg-black p-0 sm:max-w-xl"
      >
        <div className="flex items-end justify-between gap-3 border-b border-primary/30 px-4 pb-3 pt-4 pr-12">
          <DialogTitle className="font-display text-4xl uppercase leading-[0.85] text-white">Vocação</DialogTitle>
          <DialogDescription className="sr-only">Escolha uma das 10 vocações ou sorteie no d10.</DialogDescription>
          <button
            type="button"
            onClick={() => abrir(VOCACOES[rollDie(VOCACOES.length) - 1].id)}
            className="flex items-center gap-1.5 font-mono text-xs font-bold uppercase text-primary hover:text-white transition-colors"
          >
            <Dices size={16} /> Sortear
          </button>
        </div>

        <div ref={listaRef} className="min-h-0 flex-1 overflow-y-auto">
          {VOCACOES.map((v) => {
            const expandida = aberta === v.id;
            const atual = vocation === v.id;
            const opcoes = opcoesDeEscolha(v);
            const falta = opcoes.length > 0 && !opcao;
            const igual = atual && opcao === escolha;
            return (
              <div key={v.id} data-vocacao={v.id} className="border-b border-primary/20 last:border-b-0">
                <button
                  type="button"
                  aria-expanded={expandida}
                  onClick={() => abrir(expandida ? '' : v.id)}
                  className={`group flex w-full items-baseline gap-3 px-4 py-2 text-left transition-colors ${
                    expandida ? 'text-white' : 'text-primary hover:bg-primary hover:text-black'
                  }`}
                >
                  <span className="w-5 shrink-0 font-mono text-xs opacity-60">{v.d10}</span>
                  <span className="shrink-0 font-display text-2xl uppercase leading-none">{v.nome}</span>
                  <span className="ml-auto text-right font-mono text-[11px] leading-tight opacity-80">
                    {atual ? 'sua vocação' : v.resumo}
                  </span>
                </button>
                {expandida && (
                  <div className="space-y-3 px-4 pb-4 pl-12 font-mono text-[13px] leading-relaxed text-white/85">
                    <p className="text-white/55">{v.lema}</p>
                    <p>{v.regra}</p>
                    <VocacaoPatamares vocacao={v} patamar={patamar} />
                    <div className="flex flex-wrap items-center gap-2">
                      {opcoes.length > 0 && (
                        <select
                          value={opcao}
                          onChange={(e) => setOpcao(e.target.value)}
                          aria-label={v.escolha === 'atributo' ? 'Atributo' : 'Perícia'}
                          className="h-9 min-w-0 flex-1 border-2 border-primary bg-black px-2 uppercase text-primary outline-none focus:ring-2 focus:ring-primary"
                        >
                          <option value="">{v.escolha === 'atributo' ? 'Qual atributo?' : 'Qual perícia?'}</option>
                          {opcoes.map((o) => (
                            <option key={o.id} value={o.id}>
                              {o.nome}
                            </option>
                          ))}
                        </select>
                      )}
                      {!igual && (
                        <button
                          type="button"
                          disabled={falta}
                          onClick={() => confirmar(v.id, opcao)}
                          className="btn-occult h-9 px-4! py-0! text-xs uppercase disabled:opacity-35 disabled:pointer-events-none"
                        >
                          {atual ? 'Trocar' : 'Escolher'}
                        </button>
                      )}
                      {atual && (
                        <button
                          type="button"
                          onClick={() => confirmar('', '')}
                          className="h-9 px-2 text-xs font-bold uppercase text-primary hover:text-white transition-colors"
                        >
                          Tirar vocação
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
