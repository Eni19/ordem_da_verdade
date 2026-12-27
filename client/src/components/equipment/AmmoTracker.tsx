// Dado de Munição da mochila (utils/ammo). Aparece na arma que usa munição e na bancada do item
// de munição. Quando rolar é decisão do mestre: a ficha só rola e desce o dado no 1.
import { Minus, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { dieBelow, type AmmoStock } from '@/utils/ammo';
import { rollDie } from '@/utils/dice';

interface Props {
  stock: AmmoStock;
  onLower: () => void;
  onRaise: () => void;
}

export default function AmmoTracker({ stock, onLower, onRaise }: Props) {
  const { die, packs, empty } = stock;
  const roll = () => {
    const value = rollDie(die);
    if (value > 1) {
      toast.info(`Munição: rolou ${value} no d${die}. Continua d${die}.`);
      return;
    }
    const next = dieBelow(die);
    onLower();
    if (next === 0) toast.error(`Munição: rolou 1 no d${die}. A munição acabou.`);
    else toast.warning(`Munição: rolou 1 no d${die}. O dado desce para d${next}.`);
  };
  const step = 'flex h-8 w-8 items-center justify-center border border-primary text-primary hover:bg-primary hover:text-black disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-primary';

  return (
    <span className="flex items-center gap-1 font-mono text-[10px] font-bold uppercase">
      <span className="mr-auto leading-tight text-white/60">
        Munição
        <span className="block text-primary">
          {packs > 0 ? `${packs} ${packs === 1 ? 'pacote' : 'pacotes'}` : empty > 0 ? 'acabou' : 'nenhuma na mochila'}
        </span>
      </span>
      <button type="button" className={step} onClick={onLower} disabled={die === 0} aria-label="Descer um passo o dado de munição" title="Descer um passo (falha crítica, a critério do mestre)">
        <Minus size={12} />
      </button>
      <span className={`min-w-[2.75rem] text-center font-display text-2xl leading-none ${die ? 'text-white' : 'text-primary'}`}>{die ? `d${die}` : '—'}</span>
      <button type="button" className={step} onClick={onRaise} disabled={die === 12 || (die === 0 && empty === 0)} aria-label="Subir um passo o dado de munição">
        <Plus size={12} />
      </button>
      <button
        type="button"
        onClick={roll}
        disabled={die === 0}
        className="ml-1 h-8 border border-primary px-3 text-primary hover:bg-primary hover:text-black disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-primary"
        title="Rolar o Dado de Munição quando o mestre pedir: no 1, desce um passo"
      >
        Rolar
      </button>
    </span>
  );
}
