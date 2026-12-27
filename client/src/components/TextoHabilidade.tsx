// Texto de uma habilidade de perfil no nível escolhido e os botões que trocam o nível.

import {
  RANK_LABELS,
  availableRanks,
  trechosHabilidade,
  type AbilityRank,
  type ProfileAbility,
} from '@/data/profiles';

/** O texto inteiro do nível; o que mudou em relação ao nível anterior sai na cor do perfil. */
export default function TextoHabilidade({ ability, rank, cor }: { ability: ProfileAbility; rank: AbilityRank; cor?: string }) {
  return (
    <span className="whitespace-pre-line">
      {trechosHabilidade(ability, rank).map((t, i) =>
        t.novo && cor ? (
          <strong key={i} style={{ color: cor }}>
            {t.texto}
          </strong>
        ) : (
          t.texto
        ),
      )}
    </span>
  );
}

export function NiveisHabilidade({
  ability,
  rank,
  cor,
  onEscolher,
}: {
  ability: ProfileAbility;
  rank: AbilityRank;
  cor: string;
  onEscolher: (rank: AbilityRank) => void;
}) {
  return (
    <div className="skill-rank flex gap-1" role="radiogroup" aria-label="Nível da habilidade">
      {availableRanks(ability).map((option) => (
        <button
          key={option}
          type="button"
          role="radio"
          aria-checked={rank === option}
          onClick={() => onEscolher(option)}
          className="flex-auto h-6 px-0.5 rounded-[5px] text-[9px] font-bold uppercase border transition-colors"
          style={
            rank === option ? { backgroundColor: cor, borderColor: cor, color: '#000' } : { borderColor: `${cor}55`, color: cor }
          }
        >
          {RANK_LABELS[option]}
        </button>
      ))}
    </div>
  );
}
