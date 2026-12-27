import { useEffect, useState } from 'react';
import type { PericiaAttribute } from '@/data/pericias';
import { rollDie, type PassosTeste } from '@/utils/dice';
import type { Cena } from '@/utils/cena';
import { ajustarReserva, custoDoEsforco, dadosBonus, gastarAvanco, normalizeFuga, type Avanco, type Fuga } from '@/utils/perseguicao';

// O avanço da perseguição, dividido entre o painel (ChasePanel: separa o fôlego) e a lista de
// perícias (Pericias: a próxima perícia rolada ali é o teste). Sem tela de preparo no meio.

export type Preparo = Omit<Avanco, 'periciaId'>;
const VAZIO: Preparo = { folego: [], esforco: false };

export interface RolarOpcoes {
  /** Sem isto, o atributo-base da perícia. */
  atributo?: PericiaAttribute;
  bonus?: number[];
  subirPasso?: boolean;
  /** Passos mexidos à mão no menu da perícia. */
  passos?: PassosTeste;
}

interface UseAvancoProps {
  cena: Cena | null;
  /** Dado do Físico agora: a reserva de fôlego acompanha. */
  fisico: number;
  onChange: (update: (cena: Cena) => Cena) => void;
  onRolar: (periciaId: string, opcoes?: RolarOpcoes) => number;
  onDano: (pv: number) => void;
}

export function useAvanco({ cena, fisico, onChange, onRolar, onDano }: UseAvancoProps) {
  // tudo vale só para a cena em que começou
  const [preparado, setPreparado] = useState<{ cenaId: number; preparo: Preparo } | null>(null);
  const [rolado, setRolado] = useState<{ cenaId: number; rollId: number; dano: number } | null>(null);

  const perseguicao = cena?.tipo === 'perseguicao' ? cena : null;
  const fuga: Fuga = perseguicao?.fuga ?? normalizeFuga(null);
  const preparo = perseguicao && preparado?.cenaId === perseguicao.id ? preparado.preparo : null;
  const corrida = perseguicao && rolado?.cenaId === perseguicao.id ? rolado : null;

  const cenaId = perseguicao?.id;
  useEffect(() => {
    if (!cenaId) return;
    onChange((c) => {
      const ajustada = c.fuga && ajustarReserva(c.fuga, fisico);
      return ajustada === c.fuga ? c : { ...c, fuga: ajustada };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cenaId, fisico, fuga.reserva.length]);

  const guardar = (novo: Preparo) => perseguicao && setPreparado({ cenaId: perseguicao.id, preparo: novo });

  return {
    fuga,
    /** Avanço armado: a próxima perícia rolada na lista conta como avançar. */
    preparo,
    /** Teste de avançar já rolado, à espera do "deu certo?". */
    corrida,
    /** Começa um avanço, sempre sem nada marcado. */
    armar: () => guardar(VAZIO),
    /** Marca ou desmarca o dado de fôlego daquele lugar. */
    alternarFolego: (lugar: number) => {
      if (!preparo || !fuga.reserva[lugar]) return;
      const marcado = preparo.folego.includes(lugar);
      guardar({ ...preparo, folego: marcado ? preparo.folego.filter((l) => l !== lugar) : [...preparo.folego, lugar] });
    },
    alternarEsforco: () => preparo && guardar({ ...preparo, esforco: !preparo.esforco }),
    cancelar: () => setPreparado(null),
    /** `extras`: dados somados à mão no menu da perícia (o +1d6 de um aliado, por exemplo). */
    correr: (periciaId: string, atributo: PericiaAttribute, extras: number[] = [], passos?: PassosTeste) => {
      if (!perseguicao || !preparo) return;
      const avanco: Avanco = { ...preparo, periciaId };
      let dano = 0;
      if (avanco.esforco) for (let i = 0; i < custoDoEsforco(fuga); i++) dano += rollDie(4);
      onChange((c) => ({ ...c, fuga: gastarAvanco(c.fuga ?? fuga, avanco) }));
      if (dano) onDano(dano);
      const rollId = onRolar(periciaId, {
        atributo,
        bonus: [...dadosBonus(avanco), ...extras],
        subirPasso: avanco.esforco,
        passos,
      });
      setPreparado(null);
      setRolado({ cenaId: perseguicao.id, rollId, dano });
    },
    concluir: () => setRolado(null),
  };
}

export type Jogada = ReturnType<typeof useAvanco>;
