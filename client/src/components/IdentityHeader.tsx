// Topo da ficha: nome, nível (o patamar vem dele), vocação, ocupação e perfil.
// Só os nomes aparecem; os detalhes da vocação ficam no diálogo e na carta de habilidade.

import { useState } from 'react';
import { ChevronsUp } from 'lucide-react';
import { ProfileSelect } from '@/components/ProfilePanel';
import VocacaoDialog from '@/components/VocacaoDialog';
import type { ProfileId } from '@/data/profiles';
import type { VocacaoId } from '@/data/vocacoes';
import { PATAMARES } from '@/data/patamares';
import { patamarDoNivel } from '@/utils/nivel';
import { findVocacao } from '@/utils/vocacoes';

const CAMPO =
  'input-occult text-lg md:text-2xl font-display bg-black border-b-2 border-primary focus:border-primary min-w-0 w-full py-1';

interface IdentityHeaderProps {
  name: string;
  onNameChange: (name: string) => void;
  nivel: number;
  /** Corrige o número à mão, sem os ganhos do level up. */
  onNivelChange: (nivel: number) => void;
  /** Ficha nova, ainda sem as escolhas do nível 1: o botão cria em vez de subir. */
  porCriar: boolean;
  onLevelUp: () => void;
  vocation: VocacaoId | '';
  vocacaoEscolha: string;
  onVocacaoChange: (vocation: VocacaoId | '', escolha: string) => void;
  ocupacao: string;
  onOcupacaoChange: (ocupacao: string) => void;
  profileId: ProfileId | null;
  onSelectProfile: (id: ProfileId | null) => void;
}

export default function IdentityHeader({
  name,
  onNameChange,
  nivel,
  onNivelChange,
  porCriar,
  onLevelUp,
  vocation,
  vocacaoEscolha,
  onVocacaoChange,
  ocupacao,
  onOcupacaoChange,
  profileId,
  onSelectProfile,
}: IdentityHeaderProps) {
  const [escolhendo, setEscolhendo] = useState(false);
  const patamar = patamarDoNivel(nivel);
  const vocacao = findVocacao(vocation);

  return (
    // no celular, a folga à direita livra o nível das abas laterais
    <div className="flex flex-col lg:flex-row gap-2 mb-2 pr-5 md:pr-0">
      <div className="flex gap-2 min-w-0 lg:flex-[5]">
        <input
          type="text"
          value={name}
          onChange={(e) => onNameChange(e.target.value)}
          className={`${CAMPO} flex-1 px-3`}
          placeholder="Nome do Personagem"
          aria-label="Nome do personagem"
        />
        {/* Nível em cima do select nativo (transparente): a lista vem agrupada por patamar */}
        <div
          className="relative shrink-0 flex items-center gap-2 px-3 border-2 border-primary bg-black text-primary focus-within:ring-2 focus-within:ring-primary"
          title={`${patamar.nome}: atributos até d${patamar.dadoAtributo}, perícias até d${patamar.dadoPericia}, +${patamar.bonusFerimento} em testes de ferimento e trauma`}
        >
          <span data-nivel-numero className="font-display text-2xl md:text-3xl leading-none">{nivel}</span>
          <span className="font-mono leading-none uppercase">
            <span className="block text-[9px] text-primary/70">Nível</span>
            <span className="block mt-1 text-[11px] font-bold">{patamar.nome}</span>
          </span>
          <select
            value={nivel}
            onChange={(e) => onNivelChange(Number(e.target.value))}
            aria-label={`Corrigir nível à mão (patamar ${patamar.nome})`}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          >
            {PATAMARES.map((p) => (
              <optgroup key={p.id} label={`${p.nome} · perícias até d${p.dadoPericia}`} className="bg-black text-primary">
                {Array.from({ length: p.niveis[1] - p.niveis[0] + 1 }, (_, i) => p.niveis[0] + i).map((n) => (
                  <option key={n} value={n} className="bg-black text-primary">
                    Nível {n}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={onLevelUp}
          className="btn-occult shrink-0 flex items-center gap-1.5 px-2.5! py-0! text-xs uppercase"
          title={porCriar ? 'Fazer as escolhas do nível 1' : 'Subir de nível, treinar ou desfazer o último nível'}
          aria-label={porCriar ? 'Criar personagem' : 'Level up'}
        >
          <ChevronsUp size={18} />
          <span className={porCriar ? '' : 'hidden sm:inline'}>{porCriar ? 'Criar' : 'Level up'}</span>
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2 min-w-0 lg:flex-[6]">
        <button
          type="button"
          onClick={() => setEscolhendo(true)}
          className={`${CAMPO} px-2 text-left uppercase truncate cursor-pointer ${vocacao ? '' : 'text-primary'}`}
          title={vocacao ? vocacao.resumo : 'Escolher a vocação'}
          aria-label={vocacao ? `Vocação: ${vocacao.nome}` : 'Escolher a vocação'}
        >
          {vocacao?.nome ?? 'Vocação'}
        </button>
        <input
          type="text"
          value={ocupacao}
          onChange={(e) => onOcupacaoChange(e.target.value)}
          className={`${CAMPO} px-2 uppercase text-ellipsis placeholder:text-primary placeholder:opacity-100`}
          placeholder="Ocupação"
          aria-label="Ocupação"
          title={ocupacao || 'Ocupação'}
        />
        <ProfileSelect profileId={profileId} onSelectProfile={onSelectProfile} />
      </div>

      <VocacaoDialog
        open={escolhendo}
        onOpenChange={setEscolhendo}
        vocation={vocation}
        escolha={vocacaoEscolha}
        patamar={patamar.id}
        onConfirmar={onVocacaoChange}
      />
    </div>
  );
}
