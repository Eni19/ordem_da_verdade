// Seletor do perfil psicológico no topo da ficha.
// O painel do perfil (ímpeto, análise, prontidão) e a esperança ficam no menu radial: ProfileRadial.

import { PROFILES, PROFILE_IDS, type ProfileId } from '@/data/profiles';

export function ProfileSelect({
  profileId,
  onSelectProfile,
}: {
  profileId: ProfileId | null;
  onSelectProfile: (id: ProfileId | null) => void;
}) {
  const color = profileId ? PROFILES[profileId].color : undefined;
  return (
    <select
      value={profileId ?? ''}
      onChange={(e) => onSelectProfile((e.target.value || null) as ProfileId | null)}
      aria-label="Perfil psicológico"
      title={profileId ? PROFILES[profileId].motto : 'Escolha o perfil psicológico'}
      className={`input-occult text-lg md:text-2xl font-display uppercase bg-black border-b-2 border-primary focus:border-primary min-w-0 px-2 py-1 cursor-pointer ${profileId ? '' : 'text-primary'}`}
      style={color ? { color, borderColor: color } : undefined}
    >
      <option value="" className="text-primary">Perfil</option>
      {PROFILE_IDS.map((id) => (
        <option key={id} value={id} style={{ color: PROFILES[id].color }}>
          {PROFILES[id].name}
        </option>
      ))}
    </select>
  );
}
