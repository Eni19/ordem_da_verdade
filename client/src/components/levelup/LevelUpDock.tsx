// Faixa presa embaixo da tela que conduz a criação e o level up. As escolhas ficam na ficha;
// aqui só o nível, a instrução da etapa e os botões de seguir.

import { useEffect, useState } from 'react';
import { ChevronLeft, X } from 'lucide-react';
import { findPericiaDefinition } from '@/data/pericias';
import { findProfileAbility } from '@/data/profiles';
import { passoDesfazivel, type FichaNivel } from '@/utils/levelUp';
import type { LevelUp } from './useLevelUp';

const ATRIBUTOS = {
  físico: 'Físico',
  mental: 'Mente',
  emoção: 'Emoção',
} as const;

function instrucao(lv: LevelUp, ficha: FichaNivel<any>): { titulo: string; texto: string } {
  const criando = lv.modo === 'criar';
  if (lv.modo === 'desfazer')
    return {
      titulo: `Desfazer nível ${ficha.nivel}`,
      texto: 'A ficha já mostra como era antes.',
    };
  switch (lv.etapa) {
    case 'perfil':
      return {
        titulo: 'Perfil',
        texto: 'Como o personagem age. Toque em uma carta para ler.',
      };
    case 'vocacao':
      return {
        titulo: 'Vocação',
        texto: 'No que ele é melhor. Toque em uma carta para ler.',
      };
    case 'escolhaVocacao':
      return lv.vocacao?.escolha === 'atributo'
        ? {
            titulo: lv.vocacao.nome,
            texto: 'Toque no dado do atributo em que ele é focado.',
          }
        : {
            titulo: lv.vocacao?.nome ?? '',
            texto: 'Escolha na lista a perícia em que ele é perito.',
          };
    case 'vida':
      return {
        titulo: 'Vida e determinação',
        texto: 'Escolha como os pontos deste nível entram.',
      };
    case 'atributo':
      if (criando)
        return {
          titulo: 'Atributos',
          texto: lv.faltamAumentos
            ? `Toque nos dados. ${lv.faltamAumentos === 1 ? 'Falta 1 aumento.' : `Faltam ${lv.faltamAumentos} aumentos.`}`
            : 'Aumentos distribuídos.',
        };
      return {
        titulo: 'Atributo',
        texto: lv.aumentaveis.length
          ? 'Toque em um dado para ele subir um passo.'
          : 'Todos já estão no máximo do patamar.',
      };
    case 'pericias':
      if (!lv.totalPericias)
        return {
          titulo: 'Perícias',
          texto: 'Todas já estão no máximo do patamar.',
        };
      if (lv.faltamPericias <= 0) return { titulo: 'Perícias', texto: 'Tudo distribuído.' };
      return {
        titulo: 'Perícias',
        texto: criando
          ? `Escolha as treinadas. ${lv.faltamPericias === 1 ? 'Falta 1.' : `Faltam ${lv.faltamPericias}.`}`
          : `Toque nas que melhoraram. ${lv.faltamPericias === 1 ? 'Falta 1 ponto.' : `Faltam ${lv.faltamPericias} pontos.`}`,
      };
    case 'treinamento':
      if (!ficha.profile.id)
        return {
          titulo: 'Treinamento',
          texto: 'Escolha antes um perfil no topo da ficha.',
        };
      if (!lv.treinos.length)
        return {
          titulo: 'Treinamento',
          texto: 'Tudo do seu perfil já está no máximo.',
        };
      return {
        titulo: 'Treinamento',
        texto: 'Aprenda uma habilidade ou aprimore uma sua.',
      };
    default:
      return {
        titulo: criando ? 'Seu personagem' : `Nível ${lv.nivel}`,
        texto: 'Confira a ficha e confirme.',
      };
  }
}

/** O que muda, em poucas palavras, para a última etapa. */
function mudancas(lv: LevelUp, ficha: FichaNivel<any>): string[] {
  const p = lv.previa;
  if (!p || lv.etapa !== 'resumo' || lv.modo === 'criar') return [];
  const sinal = (n: number) => (n > 0 ? `+${n}` : `−${Math.abs(n)}`);
  const lista: string[] = [];
  if (p.hp.max !== ficha.hp.max) lista.push(`${sinal(p.hp.max - ficha.hp.max)} PV`);
  if (p.sanity.max !== ficha.sanity.max) lista.push(`${sinal(p.sanity.max - ficha.sanity.max)} PD`);
  for (const [id, nome] of Object.entries(ATRIBUTOS) as Array<[keyof typeof ATRIBUTOS, string]>)
    if (p.attributes[id] !== ficha.attributes[id]) lista.push(`${nome} d${p.attributes[id]}`);
  p.pericias.forEach((pericia, i) => {
    if (pericia.training !== ficha.pericias[i].training)
      lista.push(`${findPericiaDefinition(pericia.id)?.name ?? pericia.name} d${pericia.training}`);
  });
  const treino = lv.modo === 'desfazer' ? passoDesfazivel(ficha)?.treinamento : lv.cartaEscolhida;
  if (treino) lista.push(findProfileAbility(treino)?.name ?? '');
  if (lv.patamarNovo) lista.push(`patamar ${lv.patamar.nome}`);
  return lista.filter(Boolean);
}

export default function LevelUpDock({
  lv,
  espera,
  ficha,
  onSeguir,
  onPularCriacao,
}: {
  lv: LevelUp;
  /** Segundos até a faixa subir (só vale o da montagem). */
  espera: number;
  ficha: FichaNivel<any>;
  /** Continuar ou, na última etapa, confirmar. */
  onSeguir: (ultima: boolean) => void;
  onPularCriacao: () => void;
}) {
  const { cancelar } = lv;
  const [atraso] = useState(espera);
  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => e.key === 'Escape' && cancelar();
    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { titulo, texto } = instrucao(lv, ficha);
  const lista = mudancas(lv, ficha);
  const ultima = lv.indice === lv.etapas.length - 1;
  const primeira = lv.indice === 0;
  const podeDesfazer = !!passoDesfazivel(ficha);
  const confirmar =
    lv.modo === 'mestre'
      ? 'Treinar'
      : lv.modo === 'desfazer'
        ? 'Desfazer'
        : lv.modo === 'criar'
          ? 'Criar'
          : `Subir para o ${lv.nivel}`;
  const link = 'text-xs text-primary underline underline-offset-4 hover:text-white transition-colors';

  return (
    <div className="lvl-dock" style={{ animationDelay: `${atraso}s` }} role="region" aria-label="Level up">
      <div className="flex h-1" aria-hidden>
        {lv.etapas.map((e, i) => (
          <span key={e} className="lvl-dock-trecho" data-cheio={i <= lv.indice} />
        ))}
      </div>
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-5 gap-y-2 px-3 py-3 md:px-5">
        <div className="min-w-0 flex-1 basis-56" aria-live="polite">
          <div className="font-display text-2xl uppercase leading-none text-white md:text-3xl">{titulo}</div>
          <div className="mt-1 text-xs leading-snug text-white/75">{lista.length ? lista.join(' · ') : texto}</div>
        </div>

        {primeira && lv.modo !== 'desfazer' && (
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {lv.modo === 'criar' ? (
              <button type="button" className={link} onClick={onPularCriacao}>
                Já preenchi à mão
              </button>
            ) : (
              <>
                {lv.modo === 'subir' && (
                  <button type="button" className={link} onClick={() => lv.iniciar('mestre')}>
                    Treinamento do mestre
                  </button>
                )}
                {podeDesfazer && (
                  <button type="button" className={link} onClick={() => lv.iniciar('desfazer')}>
                    Desfazer nível {ficha.nivel}
                  </button>
                )}
              </>
            )}
          </div>
        )}

        <div className="ml-auto flex items-center gap-2">
          {!primeira && (
            <button
              type="button"
              onClick={lv.voltar}
              className="flex h-10 items-center gap-1 px-2 text-xs font-bold uppercase text-primary hover:text-white transition-colors"
            >
              <ChevronLeft size={16} /> Voltar
            </button>
          )}
          <button
            type="button"
            disabled={!lv.pronta}
            onClick={() => onSeguir(ultima)}
            className="btn-occult h-10 px-5! py-0! text-sm uppercase disabled:opacity-35 disabled:pointer-events-none"
          >
            {ultima ? confirmar : 'Continuar'}
          </button>
          <button
            type="button"
            onClick={cancelar}
            aria-label="Cancelar sem mudar a ficha"
            title="Cancelar sem mudar a ficha"
            className="flex h-10 w-9 items-center justify-center text-white/60 hover:text-white transition-colors"
          >
            <X size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
