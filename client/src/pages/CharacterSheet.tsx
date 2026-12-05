import { useCallback, useEffect, useRef, useState } from 'react';
import { Settings, X, BookOpen, Settings2, Trash2 } from 'lucide-react';
import anime from 'animejs';
import AttributeHexagon from '@/components/AttributeHexagon';
import SkillsList from '@/components/SkillsList';
import DiceRoller from '@/components/DiceRoller';
import VitalStats from '@/components/VitalStats';
import Pericias from '@/components/Pericias';
import HopeCounter from '@/components/HopeCounter';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import EvasionPanel, { type EvasionProtection } from '@/components/EvasionPanel';
import { ActiveDefenseOverlay, type ActiveDefenseWeaponOption } from '@/components/ActiveDefenseOverlay';
import {
  type DefenseType,
  isDefenseEligible,
  spendDefensiveCharge,
  findPericiaTrainingDie,
  getProtectionCategory,
} from '@/utils/activeDefenseLogic';
import InventoryPanel from '@/components/InventoryPanel';
import InsanityPanel from '@/components/InsanityPanel';
import RitualsPanel from '@/components/RitualsPanel';
import ConjurationOverlay from '@/components/ConjurationOverlay';
import SaveLoad from '@/components/SaveLoad';
import CharacterManager from '@/components/CharacterManager';
import ProfilePanel from '@/components/ProfilePanel';
import ProfileAbilityPicker from '@/components/ProfileAbilityPicker';
import type { DiceProfileTools } from '@/components/DiceRoller';
import { PROFILES, RANK_LABELS, findProfileAbility, type AbilityRank, type ProfileAbility, type ProfileId } from '@/data/profiles';
import {
  PRONTIDAO_COST,
  abilityToSkillFields,
  analysisMax,
  boostedAttributeDie,
  createProfileState,
  fillImpeto,
  gainAnalysis,
  getAbilityRank,
  getCoreRank,
  impetoCapacity,
  impetoDiceOptions,
  impetoPerFailure,
  normalizeProfile,
  spendAnalysis,
  spendImpeto,
  startNewScene,
  swapCoreSkill,
  type ProfileState,
} from '@/utils/profiles';
import PavorGradient from '@/components/PavorGradient';
import { runPavorWave } from '@/utils/pavorWave';
import type { Card, HandGrade, SpellEffect } from '@/utils/pokerLogic';
import {
  MAX_WOUNDS,
  WOUND_LABELS,
  addWound,
  applyDamage,
  applyHealing,
  chooseWound,
  createHalfMarker,
  getWoundDie,
  moveHalfMarker,
  normalizeVitality,
  reactivateHalfMarker,
  removeWound,
  setCurrentHp,
  setMaxHp,
  totalWounds,
  type HalfMarker,
  type VitalityState,
  type WoundAttribute,
  type Wounds,
} from '@/utils/vitality';
import type { VitalityHandlers } from '@/components/VitalityTracker';
import WoundChoiceModal, { WOUND_COLORS } from '@/components/WoundChoiceModal';
import {
  INSANITY_DIE_FONT,
  getAttributeStep,
  legacyAttributeValueToDie,
  normalizePericiaDie,
  rollDie,
  shiftAttributeDie,
  shiftPericiaDie,
} from '@/utils/dice';
import { toast } from 'sonner';
import {
  detectAttributeScale,
  fetchCloudCharacter,
  saveCloudCharacter,
  serializeCharacter,
  type CloudCharacter,
} from '@/utils/characterPersistence';

/**
 * Dark Occult Minimalism - Ficha de RPG Daggerheart
 * 
 * Estrutura:
 * - Topo: Nome do personagem
 * - Abaixo do nome: Vitals + Hope Counter
 * - Coluna esquerda: Atributos em hexágonos vermelhos
 * - Centro: Habilidades com scroll fixo, Expertises abaixo com scroll
 * - Direita: Rolagem de dados + Menu retrátil (Inventário/Equipamentos)
 */

interface Skill {
  id: string;
  name: string;
  origin: string;
  cost: string;
  effect: string;
  catalogId?: string; // habilidade de perfil do catálogo (data/profiles.ts)
  rank?: AbilityRank;
}

interface Pericia {
  id: string;
  name: string;
  training: number; // faces do dado da perícia (4-12)
  isGeneric?: boolean;
}

interface InventoryItem {
  id: string;
  name: string;
  description: string;
  type: 'common' | 'dead_weight' | 'backpack' | 'quick_draw' | 'weapon' | 'protection';
  shape: boolean[][];
  rotation: 0 | 90 | 180 | 270;
  containerId: string | 'main' | 'pocket' | 'unassigned';
  position: { x: number, y: number } | null;
  panelPosition?: { x: number, y: number };
  gridSize?: { cols: number, rows: number };
  defenseBonus?: number;
  protectionType?: 'light' | 'heavy';
  tags?: WeaponTag[];
  hasExtraEffect?: boolean;
  extraEffect?: string;
}

interface WeaponTag {
  id: string;
  name: string;
  description: string;
}

interface Weapon {
  id: string;
  name: string;
  category: string;
  damageDiceCount: number;
  damageDiceSides: number;
  criticalThreshold: number;
  criticalMultiplier: number;
  skill: string;
  attribute: string;
  hasExtraEffect: boolean;
  extraEffect?: string;
  isActive?: boolean;
  range?: 'melee' | 'ranged';
  tags: WeaponTag[];
}

interface DamageRollRequest {
  id: number;
  weaponName: string;
  diceCount: number;
  diceType: number;
  modifier: number;
}

interface Insanity {
  id: string;
  name: string;
  description: string;
  type: 'fobia' | 'mania' | 'surto';
  compulsoes?: number;
}


// Dado de Pavor: enquanto ativo, rola junto nos testes e anula os dados menores que ele.
// Fobia → sempre d6; ativado manualmente → acompanha o dado de Insanidade atual.
// Cor principal da ficha durante o Pavor (acompanha o tema em index.css)
const PAVOR_THEME_COLOR = '#8d7dca';

interface Pavor {
  active: boolean;
  source: 'fobia' | 'insanidade';
}

type AttributeKey = 'físico' | 'mental' | 'emoção';

interface ParanormalPower {
  id: string;
  name: string;
  description: string;
}

type RitualType = 'dano' | 'aflicao' | 'suporte';

interface RitualVersion {
  name: string;
  circle: string;
  cost: string;
  duration: string;
  resistance: number;
  type: RitualType;
  description: string;
  retained: boolean;
}

interface Ritual {
  id: string;
  versions: RitualVersion[];
  activeVersion: number;
  slotIndex?: number;
}

interface PokerConjureState {
  ritualId: string;
  turn: 1 | 2 | 3;
  phase: 'draw' | 'discard_roll' | 'discard_select' | 'omen_select' | 'decision' | 'showdown' | 'resolved' | 'immediate_showdown';
  deck: Card[];
  hand: Card[];
  discardLimit: number;
  selectedCards: string[]; // card IDs
  handGrade?: HandGrade;
  spellEffect?: SpellEffect;
  targetDT?: number;
}

interface LoadedRitual extends Partial<Omit<Ritual, 'versions'>> {
  name?: string;
  circle?: string;
  cost?: string;
  duration?: string;
  resistance?: number;
  type?: RitualType;
  description?: string;
  retained?: boolean;
  versions?: Array<Partial<RitualVersion>>;
}

interface CharacterData {
  name: string;
  vocation: string;
  attributes: {
    físico: number;
    mental: number;
    emoção: number;
  };
  skills: Skill[];
  pericias: Pericia[];
  hp: { current: number; max: number };
  sanity: { current: number; max: number };
  sanityDie: number; // faces do dado de Sanidade (4-20)
  hope: number;
  evasion: {
    protection: EvasionProtection;
    defensiveCharges: number;
    maxDefensiveCharges: number;
  };
  inventory: InventoryItem[];
  mainContainer?: 'bolsos' | 'mochila_simples' | 'mochila_tatica' | 'mala' | 'mochila_militar';
  weapons: Weapon[];
  insanities: Insanity[];
  paranormalPowers: ParanormalPower[];
  rituals: Ritual[];
  pavor: Pavor;
  wounds: Wounds;
  halfMarker: HalfMarker | null; // Marco de Metade (null = indisponível)
  pendingWoundChoices: number; // Ferimentos aguardando escolha de atributo
  injuryTestPending: boolean;
  terminal: boolean; // quarto Ferimento: fora de combate
  profile: ProfileState; // perfil psicológico e recursos da cena (ímpeto, análise)
}

interface SkillRollRequest {
  id: number;
  periciaName: string;
  attributeLabel: string;
  trainingLabel: string;
  attributeValue: number;
  trainingDie: number;
  weaponName?: string;
  criticalThreshold?: number;
  criticalMultiplier?: number;
  damageDiceCount?: number;
  damageDiceSides?: number;
  modifier?: number;
  pavorDie?: number | null;
  forceInterference?: 20 | 1;
  woundDie?: number | null;
  woundColor?: string;
  bonusDiceSides?: number[];
}

const ATTRIBUTE_KEYS: Array<keyof CharacterData['attributes']> = [
  'físico',
  'mental',
  'emoção',
];

const ATTRIBUTE_LABELS: Record<keyof CharacterData['attributes'], string> = {
  físico: 'Fisico',
  mental: 'Mental',
  emoção: 'Emocao',
};

// Fichas antigas usavam 6 atributos; cada um foi absorvido por um dos 3 atuais.
const LEGACY_ATTRIBUTE_MAP: Record<string, AttributeKey> = {
  força: 'físico',
  agilidade: 'físico',
  vigor: 'físico',
  inteligência: 'mental',
  presença: 'emoção',
  vontade: 'emoção',
};

const normalizeAttributeKey = (key: string | undefined): AttributeKey | undefined => {
  if (!key) return undefined;
  if (key in ATTRIBUTE_LABELS) return key as AttributeKey;
  return LEGACY_ATTRIBUTE_MAP[key];
};

const getTrainingLabelForDie = (trainingDie: number): string => `1d${trainingDie}`;

const SKILL_DICE: Record<string, number> = {
  'Luta': 6,
  'Pontaria': 8,
  'Ocultismo': 10,
};

const GENERIC_PERICIA_ID = '0';
const GENERIC_PERICIA_NAME = 'Teste sem treinamento';

const ensureGenericPericia = (pericias: Pericia[]): Pericia[] => {
  const genericPericia: Pericia = {
    id: GENERIC_PERICIA_ID,
    name: GENERIC_PERICIA_NAME,
    training: 4,
    isGeneric: true,
  };

  const nonGenericPericias = pericias.filter(
    (pericia) => !pericia.isGeneric && pericia.id !== GENERIC_PERICIA_ID
  );

  return [genericPericia, ...nonGenericPericias];
};

const MAIN_CONTAINERS = ['bolsos', 'mochila_simples', 'mochila_tatica', 'mala', 'mochila_militar'] as const;

// Ficha em branco: estado inicial, "Nova ficha" e base para carregar fichas salvas
const createDefaultCharacter = (): CharacterData => ({
  name: 'Novo Personagem',
  vocation: '',
  attributes: { físico: 6, mental: 6, emoção: 6 },
  skills: [],
  pericias: [
    { id: GENERIC_PERICIA_ID, name: GENERIC_PERICIA_NAME, training: 4, isGeneric: true },
    { id: '1', name: 'Luta', training: 6 },
    { id: '2', name: 'Pontaria', training: 8 },
  ],
  hp: { current: 20, max: 20 },
  sanity: { current: 10, max: 10 },
  sanityDie: 6,
  hope: 3,
  evasion: { protection: 'none', defensiveCharges: 3, maxDefensiveCharges: 2 },
  inventory: [],
  weapons: [],
  insanities: [],
  paranormalPowers: [],
  rituals: [],
  pavor: { active: false, source: 'insanidade' },
  wounds: { físico: 0, mental: 0 },
  halfMarker: createHalfMarker(20),
  pendingWoundChoices: 0,
  injuryTestPending: false,
  terminal: false,
  profile: createProfileState(),
});

const CURRENT_CHARACTER_KEY = 'odv_current_character_id';

const readStoredCharacterId = (): string | null => {
  try {
    return localStorage.getItem(CURRENT_CHARACTER_KEY);
  } catch {
    return null;
  }
};

// Estado da sincronização com o servidor:
// loading = buscando a ficha aberta; ready = auto-save liberado;
// load_failed / conflict = auto-save pausado para não sobrescrever a ficha salva.
type CloudSyncState = 'loading' | 'ready' | 'load_failed' | 'conflict';

export default function CharacterSheet() {
  const [pendingRoll, setPendingRoll] = useState<SkillRollRequest | null>(null);
  const [pendingDamageRoll, setPendingDamageRoll] = useState<DamageRollRequest | null>(null);
  const [delayedRoll, setDelayedRoll] = useState<SkillRollRequest | null>(null);
  const [delayedDamageRoll, setDelayedDamageRoll] = useState<DamageRollRequest | null>(null);
  const [openSidebar, setOpenSidebar] = useState<'inventory' | 'insanity' | 'rituals' | null>(null);
  const [pokerConjureState, setPokerConjureState] = useState<PokerConjureState | null>(null);
  const [suspendedConjurations, setSuspendedConjurations] = useState<Record<string, PokerConjureState>>({});
  const [lastConjuredEffect, setLastConjuredEffect] = useState<{ ritualId: string, effect: string, type: string } | null>(null);
  const [isConjurationOverlayOpen, setIsConjurationOverlayOpen] = useState(false);
  const [activeDefenseType, setActiveDefenseType] = useState<DefenseType | null>(null);
  const [ritualResolveState, setRitualResolveState] = useState<
    | {
      ritualId: string;
      selectedAttribute?: keyof CharacterData['attributes'];
      selectedPericiaId?: string | null;
      isRolling?: boolean;
      rolls?: number[];
      total?: number;
      passed?: boolean;
      difficulty?: number;
    }
    | null
  >(null);
  const [showSettings, setShowSettings] = useState(false);
  const [autoSaveEnabled, setAutoSaveEnabled] = useState(() => {
    try {
      return localStorage.getItem('odv_auto_save_enabled') !== 'false';
    } catch {
      return true;
    }
  });

  const toggleAutoSave = () => {
    setAutoSaveEnabled(prev => {
      const next = !prev;
      try {
        localStorage.setItem('odv_auto_save_enabled', String(next));
      } catch { }
      return next;
    });
  };
  const diceRollerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (pendingRoll || pendingDamageRoll) {
      const isMobile = window.innerWidth < 768;
      
      if (isMobile) {
        setTimeout(() => {
          diceRollerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 100);
      }
      
      const delay = isMobile ? 600 : 0;
      const timer = setTimeout(() => {
        if (pendingRoll) setDelayedRoll(pendingRoll);
        if (pendingDamageRoll) setDelayedDamageRoll(pendingDamageRoll);
      }, delay);

      return () => clearTimeout(timer);
    }
  }, [pendingRoll, pendingDamageRoll]);

  const [initialCharacterId] = useState(readStoredCharacterId);
  const [characterId, setCharacterId] = useState<string | null>(initialCharacterId);
  const [cloudSync, setCloudSync] = useState<CloudSyncState>(initialCharacterId ? 'loading' : 'ready');
  const [isCloudSaving, setIsCloudSaving] = useState(false);
  const [lastCloudSave, setLastCloudSave] = useState<string | null>(null);
  const [isManagerOpen, setIsManagerOpen] = useState(false);
  const [character, setCharacter] = useState<CharacterData>(createDefaultCharacter);
  // Revisão da ficha no servidor (o servidor recusa salvar por cima de uma revisão mais nova)
  const revisionRef = useRef<number | null>(null);
  // JSON do último estado salvo: evita salvar de novo o que não mudou
  const lastSavedJsonRef = useRef<string | null>(null);

  const rememberCloud = (id: string, revision: number | null, updatedAt: string, savedJson: string) => {
    setCharacterId(id);
    setLastCloudSave(updatedAt);
    revisionRef.current = revision;
    lastSavedJsonRef.current = savedJson;
    try {
      localStorage.setItem(CURRENT_CHARACTER_KEY, id);
    } catch { /* ignore */ }
  };

  const forgetCloud = () => {
    setCharacterId(null);
    setLastCloudSave(null);
    revisionRef.current = null;
    lastSavedJsonRef.current = null;
    try {
      localStorage.removeItem(CURRENT_CHARACTER_KEY);
    } catch { /* ignore */ }
  };

  const handleConflict = (current: CloudCharacter) => {
    setCloudSync('conflict');
    toast.error('Esta ficha foi alterada em outro lugar (outra aba ou dispositivo).', {
      id: 'cloud-conflict',
      duration: Infinity,
      description: 'O auto-save foi pausado. Escolha qual versão fica.',
      action: {
        label: 'Carregar a salva',
        onClick: () => {
          handleLoadCharacter(current.data as any, current.id, current);
          setCloudSync('ready');
        },
      },
      cancel: {
        label: 'Manter a minha',
        onClick: () => {
          // A versão do servidor continua no histórico de cópias
          revisionRef.current = current.revision;
          setCloudSync('ready');
        },
      },
    });
  };

  /** Envia a ficha ao servidor. Retorna true se salvou. */
  const persistToCloud = async (
    payload: ReturnType<typeof serializeCharacter<CharacterData>>,
    json: string,
    mode: 'auto' | 'manual'
  ): Promise<boolean> => {
    const result = await saveCloudCharacter({
      id: characterId,
      name: payload.name,
      data: payload,
      revision: revisionRef.current,
    });
    switch (result.status) {
      case 'ok':
        rememberCloud(result.character.id, result.character.revision, result.character.updated_at, json);
        return true;
      case 'conflict':
        handleConflict(result.current);
        return false;
      case 'not_found':
        forgetCloud();
        toast.warning('Esta ficha não existe mais no servidor.', {
          description: 'Use "Salvar ficha" para salvá-la de novo.',
        });
        return false;
      case 'error':
        if (mode === 'manual') toast.error(`Erro ao salvar: ${result.message}`);
        else console.warn('[CharacterSheet] Auto-save falhou:', result.message);
        return false;
    }
  };

  // Ao abrir a página com uma ficha da nuvem selecionada, busca a ficha antes de liberar o auto-save
  useEffect(() => {
    if (!initialCharacterId) return;
    let cancelled = false;
    (async () => {
      const result = await fetchCloudCharacter(initialCharacterId);
      if (cancelled) return;
      if (result.status === 'ok') {
        handleLoadCharacter(result.character.data as any, result.character.id, result.character);
        setCloudSync('ready');
      } else if (result.status === 'not_found') {
        forgetCloud();
        setCloudSync('ready');
        toast.warning('A ficha que estava aberta não existe mais no servidor.');
      } else if (result.status === 'error') {
        setCloudSync('load_failed');
        toast.error('Não foi possível carregar a ficha da nuvem.', {
          id: 'cloud-load-failed',
          duration: Infinity,
          description: `${result.message}. O auto-save está pausado para não sobrescrever a ficha salva.`,
          action: { label: 'Tentar de novo', onClick: () => window.location.reload() },
        });
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-save (2 s depois da última mudança), só com a ficha já carregada e se algo mudou
  useEffect(() => {
    if (!characterId || !autoSaveEnabled || cloudSync !== 'ready') return;
    const payload = serializeCharacter(character);
    const json = JSON.stringify(payload);
    if (json === lastSavedJsonRef.current) return;
    const timer = setTimeout(() => {
      void persistToCloud(payload, json, 'auto');
    }, 2000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [character, characterId, autoSaveEnabled, cloudSync]);

  const handleSaveToCloud = async () => {
    if (cloudSync === 'loading') {
      toast.info('Aguarde a ficha terminar de carregar.');
      return;
    }
    if (cloudSync === 'load_failed') {
      toast.error('A ficha da nuvem não carregou; salvar agora apagaria a versão salva. Recarregue a página.');
      return;
    }
    if (cloudSync === 'conflict') {
      toast.error('Resolva o conflito primeiro: carregue a versão salva ou mantenha a sua.');
      return;
    }
    setIsCloudSaving(true);
    try {
      const isNew = !characterId;
      const payload = serializeCharacter(character);
      const saved = await persistToCloud(payload, JSON.stringify(payload), 'manual');
      if (saved) toast.success(isNew ? 'Ficha salva na nuvem.' : 'Ficha atualizada.');
    } finally {
      setIsCloudSaving(false);
    }
  };

  const handleOpenFromCloud = (id: string, data: any, meta?: Pick<CloudCharacter, 'revision' | 'updated_at'>) => {
    handleLoadCharacter(data, id, meta);
    setCloudSync('ready');
    toast.dismiss('cloud-conflict');
    toast.dismiss('cloud-load-failed');
  };

  const handleCreateNew = () => {
    forgetCloud();
    setCharacter(createDefaultCharacter());
    setCloudSync('ready');
    toast.dismiss('cloud-conflict');
    toast.dismiss('cloud-load-failed');
  };

  const cloudStatusMessage =
    cloudSync === 'loading'
      ? 'Carregando ficha da nuvem…'
      : cloudSync === 'load_failed'
        ? 'Falha ao carregar a ficha · auto-save pausado'
        : cloudSync === 'conflict'
          ? 'Conflito com outra versão · auto-save pausado'
          : null;

  // Atributo usado nos testes: valor da ficha + aumentos até o fim da cena (Ímpeto −3)
  const getEffectiveAttributeValue = (attribute: AttributeKey): number =>
    boostedAttributeDie(character.attributes[attribute] ?? 6, character.profile.sceneBoosts[attribute]);

  // ---------- Perfil psicológico ----------
  const coreRank = getCoreRank(character.profile, character.skills);
  const [isAbilityPickerOpen, setIsAbilityPickerOpen] = useState(false);

  const makeProfileSkill = (fields: ReturnType<typeof abilityToSkillFields>): Skill => ({
    id: `${Date.now()}-${fields.catalogId}`,
    ...fields,
  });

  const updateProfile = (update: (profile: ProfileState, prev: CharacterData) => ProfileState) =>
    setCharacter((prev) => ({ ...prev, profile: update(prev.profile, prev) }));

  /** Gasta PD (Determinação) como custo de habilidade. Retorna false se não houver o bastante. */
  const spendPD = (amount: number): boolean => {
    if (character.sanity.current < amount) return false;
    setCharacter((prev) => ({ ...prev, sanity: { ...prev.sanity, current: Math.max(0, prev.sanity.current - amount) } }));
    return true;
  };

  const handleSelectProfile = (id: ProfileId | null) => {
    if (id === character.profile.id) return;
    setCharacter((prev) => ({
      ...prev,
      profile: createProfileState(id),
      skills: swapCoreSkill(prev.skills, prev.profile.id, id, makeProfileSkill),
    }));
    if (id) toast.success(`Perfil ${PROFILES[id].name}: ${PROFILES[id].core.name} adicionada às habilidades.`);
  };

  const handleAddProfileAbility = (ability: ProfileAbility) => {
    setCharacter((prev) =>
      prev.skills.some((s) => s.catalogId === ability.id)
        ? prev
        : { ...prev, skills: [...prev.skills, makeProfileSkill(abilityToSkillFields(ability, 'base'))] }
    );
    toast.success(`${ability.name} adicionada às habilidades.`);
  };

  const handleSetSkillRank = (id: string, rank: AbilityRank) => {
    setCharacter((prev) => {
      const skills = prev.skills.map((skill) => {
        const ability = skill.id === id ? findProfileAbility(skill.catalogId) : undefined;
        return ability ? { ...skill, ...abilityToSkillFields(ability, rank) } : skill;
      });
      // Rebaixar a habilidade de perfil reduz a barra/marcadores ao novo limite
      const nextRank = getCoreRank(prev.profile, skills);
      const profile = {
        ...prev.profile,
        impeto: Math.min(prev.profile.impeto, impetoCapacity(nextRank)),
        analysisMarkers: Math.min(prev.profile.analysisMarkers, analysisMax(nextRank)),
      };
      return { ...prev, skills, profile };
    });
  };

  const handleNewScene = () => {
    const { state, applied } = startNewScene(character.profile, character.skills);
    setCharacter((prev) => ({ ...prev, profile: state }));
    toast.info('Nova cena', { description: applied.length ? applied.join(' · ') : 'Ímpeto, marcadores e aumentos da cena anterior foram zerados.' });
  };

  // Executor com Retaliação: perder PV (e PD, se aprimorada) preenche 1 espaço de ímpeto
  const retaliationRank = (c: CharacterData) =>
    c.profile.id === 'executor' ? getAbilityRank(c.skills, 'executor.retaliacao') : null;

  // Dados comprados com ímpeto entram no próximo teste
  const takePendingBonusDice = (): number[] => {
    const pending = character.profile.pendingBonusDice;
    if (pending.length) updateProfile((p) => ({ ...p, pendingBonusDice: [] }));
    return pending;
  };

  const diceProfileTools: DiceProfileTools | undefined =
    character.profile.id === 'executor'
      ? {
        executor: {
          failAmount: impetoPerFailure(coreRank),
          onFail: () => updateProfile((p, prev) => fillImpeto(p, impetoPerFailure(getCoreRank(p, prev.skills)), getCoreRank(p, prev.skills))),
          impeto: character.profile.impeto,
          postRollDice: getAbilityRank(character.skills, 'executor.impeto-controlado') ? impetoDiceOptions(coreRank) : null,
          onSpendImpeto: (cost) => {
            if (character.profile.impeto < cost) return false;
            updateProfile((p) => spendImpeto(p, cost) ?? p);
            return true;
          },
        },
      }
      : character.profile.id === 'analista'
        ? {
          analista: {
            markers: character.profile.analysisMarkers,
            onSpendMarker: () => {
              if (character.profile.analysisMarkers < 1) return false;
              updateProfile((p) => spendAnalysis(p) ?? p);
              return true;
            },
          },
        }
        : character.profile.id === 'vigilante'
          ? {
            vigilante: {
              rank: coreRank ?? 'base',
              canPay: character.sanity.current >= PRONTIDAO_COST,
              onPay: () => spendPD(PRONTIDAO_COST),
            },
          }
          : undefined;

  // Dado de Pavor ativo (null = sem pavor)
  const pavorDie = character.pavor?.active
    ? character.pavor.source === 'fobia' ? 6 : (character.sanityDie ?? 6)
    : null;

  // Troca do esquema de cores do Pavor em forma de onda que pinta a ficha
  const pavorActive = !!pavorDie;
  const previousPavorRef = useRef<boolean | null>(null);
  useEffect(() => {
    const root = document.documentElement;
    const previous = previousPavorRef.current;
    previousPavorRef.current = pavorActive;
    const apply = () => root.classList.toggle('pavor-mode', pavorActive);
    // Ao abrir a ficha (ou sem mudança real) aplica direto, sem onda
    if (previous === null || previous === pavorActive) {
      apply();
      return;
    }
    runPavorWave(apply, pavorActive ? 'forward' : 'backward');
  }, [pavorActive]);
  useEffect(() => () => document.documentElement.classList.remove('pavor-mode'), []);

  const handleActivatePavor = (source: Pavor['source']) => {
    setCharacter((prev) => ({ ...prev, pavor: { active: true, source } }));
  };

  // Abraçando o Pavor: custa 5 de Determinação
  const PAVOR_EMBRACE_COST = 5;
  const handleEmbracePavor = (): boolean => {
    if (character.sanity.current < PAVOR_EMBRACE_COST) return false;
    setCharacter((prev) => ({
      ...prev,
      sanity: { ...prev.sanity, current: Math.max(0, prev.sanity.current - PAVOR_EMBRACE_COST) },
    }));
    return true;
  };

  const handleEndPavor = () => {
    setCharacter((prev) => ({ ...prev, pavor: { ...prev.pavor, active: false } }));
  };

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCharacter({ ...character, name: e.target.value });
  };

  const handleVocationChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCharacter({ ...character, vocation: e.target.value });
  };

  const handleSanityDieChange = (steps: number) => {
    setCharacter((prev) => ({ ...prev, sanityDie: shiftAttributeDie(prev.sanityDie ?? 6, steps) }));
  };

  const handleAttributeChange = (attr: keyof typeof character.attributes, value: number) => {
    setCharacter({
      ...character,
      attributes: { ...character.attributes, [attr]: value },
    });
  };

  const handleAddSkill = () => {
    const newSkill: Skill = {
      id: Date.now().toString(),
      name: 'Nova Habilidade',
      origin: 'Origem da habilidade',
      cost: '0',
      effect: 'Descricao da habilidade',
    };
    setCharacter((prev) => ({ ...prev, skills: [...prev.skills, newSkill] }));
  };

  const handleUpdateSkill = (id: string, field: keyof Skill, value: string | number | boolean) => {
    setCharacter((prev) => ({
      ...prev,
      skills: prev.skills.map((skill) =>
        skill.id === id ? { ...skill, [field]: value } : skill
      ),
    }));
  };

  const handleDeleteSkill = (id: string) => {
    setCharacter((prev) => ({
      ...prev,
      skills: prev.skills.filter((skill) => skill.id !== id),
    }));
  };

  const handleReorderSkills = (draggedId: string, targetId: string) => {
    if (draggedId === targetId) return;

    setCharacter((prev) => {
      const fromIndex = prev.skills.findIndex((skill) => skill.id === draggedId);
      const toIndex = prev.skills.findIndex((skill) => skill.id === targetId);

      if (fromIndex === -1 || toIndex === -1) return prev;

      const reordered = [...prev.skills];
      const [moved] = reordered.splice(fromIndex, 1);
      reordered.splice(toIndex, 0, moved);

      return {
        ...prev,
        skills: reordered,
      };
    });
  };

  const handleReorderPericias = (draggedId: string, targetId: string) => {
    if (draggedId === targetId) return;

    setCharacter((prev) => {
      const fromIndex = prev.pericias.findIndex((p) => p.id === draggedId);
      const toIndex = prev.pericias.findIndex((p) => p.id === targetId);

      if (fromIndex === -1 || toIndex === -1) return prev;

      const reordered = [...prev.pericias];
      const [moved] = reordered.splice(fromIndex, 1);
      reordered.splice(toIndex, 0, moved);

      return {
        ...prev,
        pericias: reordered,
      };
    });
  };

  const handleAddPericia = () => {
    const newPericia: Pericia = {
      id: Date.now().toString(),
      name: 'Nova Pericia',
      training: 6,
    };
    setCharacter({ ...character, pericias: [...character.pericias, newPericia] });
  };

  const handleUpdatePericia = (id: string, field: keyof Pericia, value: string | number) => {
    let finalValue = value;
    if (field === 'name' && typeof value === 'string') {
      finalValue = value.replace(
        /\w\S*/g,
        text => text.charAt(0).toUpperCase() + text.substring(1).toLowerCase()
      );
    }

    setCharacter({
      ...character,
      pericias: character.pericias.map((pericia) =>
        pericia.id === id
          ? pericia.isGeneric
            ? pericia
            : { ...pericia, [field]: finalValue }
          : pericia
      ),
    });
  };

  const handleDeletePericia = (id: string) => {
    const targetPericia = character.pericias.find((pericia) => pericia.id === id);
    if (!targetPericia || targetPericia.isGeneric || targetPericia.id === GENERIC_PERICIA_ID) {
      return;
    }

    if (!window.confirm(`Tem certeza que deseja excluir a perícia "${targetPericia.name}"?`)) {
      return;
    }

    setCharacter({
      ...character,
      pericias: character.pericias.filter((pericia) => pericia.id !== id),
    });
  };

  // Dado de Ferimento do atributo usado no teste (Físico ← Ferimentos Físicos, Mental ← Mente)
  const getWoundRollInfo = (attribute: AttributeKey) => {
    if (attribute !== 'físico' && attribute !== 'mental') return { woundDie: null };
    return { woundDie: getWoundDie(character.wounds[attribute]), woundColor: WOUND_COLORS[attribute] };
  };

  const handleRollPericia = (
    id: string,
    selectedAttribute: keyof CharacterData['attributes'],
    bonusDiceSides: number[] = [],
  ) => {
    const pericia = character.pericias.find((p) => p.id === id);
    if (!pericia) return;

    const selectedAttributeKey = selectedAttribute as AttributeKey;
    const normalizedAttribute = getEffectiveAttributeValue(selectedAttributeKey);

    const baseTrainingDie = pericia.isGeneric ? 4 : pericia.training;
    const trainingDie = baseTrainingDie;
    const trainingLabel = getTrainingLabelForDie(trainingDie);

    setPendingRoll({
      id: Date.now(),
      periciaName: pericia.name || 'Pericia sem nome',
      attributeLabel: `${ATTRIBUTE_LABELS[selectedAttributeKey]}`,
      trainingLabel,
      attributeValue: normalizedAttribute,
      trainingDie,
      modifier: 0,
      pavorDie,
      ...getWoundRollInfo(selectedAttributeKey),
      bonusDiceSides: [...bonusDiceSides, ...takePendingBonusDice()],
    });
  };

  const handleRollWeaponTest = (weapon: Weapon) => {
    if (!weapon.attribute || !weapon.skill) return;

    const attributeKey = weapon.attribute as AttributeKey;
    const normalizedAttribute = getEffectiveAttributeValue(attributeKey);

    // Find the training die for the weapon skill
    const skillTrainingDie = SKILL_DICE[weapon.skill as keyof typeof SKILL_DICE] || 6;

    setPendingRoll({
      id: Date.now(),
      periciaName: weapon.name || 'Arma sem nome',
      attributeLabel: `${ATTRIBUTE_LABELS[attributeKey] || weapon.attribute}`,
      trainingLabel: `${weapon.skill} (1d${skillTrainingDie})`,
      attributeValue: normalizedAttribute,
      trainingDie: skillTrainingDie,
      weaponName: weapon.name || 'Arma sem nome',
      criticalThreshold: weapon.criticalThreshold,
      criticalMultiplier: weapon.criticalMultiplier,
      damageDiceCount: weapon.damageDiceCount,
      damageDiceSides: weapon.damageDiceSides,
      modifier: 0,
      pavorDie,
      ...getWoundRollInfo(attributeKey),
      bonusDiceSides: takePendingBonusDice(),
    });

    // Analista com Ponto fraco: atacar dá marcadores de análise
    const pontoFraco = character.profile.id === 'analista' ? getAbilityRank(character.skills, 'analista.ponto-fraco') : null;
    if (pontoFraco) {
      const amount = pontoFraco === 'aprimorado' ? 2 : 1;
      updateProfile((p, prev) => gainAnalysis(p, amount, getCoreRank(p, prev.skills)));
      toast.info(`Ponto fraco: +${amount} marcador(es) de análise`);
    }

    // Minimiza/fecha o menu lateral quando fazer um ataque
    setOpenSidebar(null);
  };

  const handleVitalChange = (type: 'sanity', field: 'current' | 'max', value: number): void => {
    setCharacter((prev) => {
      const nextChar = { ...prev };
      nextChar[type] = { ...prev[type], [field]: value };
      if (field === 'current' && value < prev[type].current && retaliationRank(prev) === 'aprimorado') {
        nextChar.profile = fillImpeto(prev.profile, 1, getCoreRank(prev.profile, prev.skills));
      }
      return nextChar;
    });
  };

  // Vitalidade, Marcos e Ferimentos: toda a regra fica em utils/vitality
  const pickVitality = (c: CharacterData): VitalityState => ({
    hp: c.hp,
    halfMarker: c.halfMarker,
    wounds: c.wounds,
    pendingWoundChoices: c.pendingWoundChoices,
    injuryTestPending: c.injuryTestPending,
    terminal: c.terminal,
  });
  const updateVitality = (update: (state: VitalityState) => VitalityState) => {
    setCharacter((prev) => ({ ...prev, ...update(pickVitality(prev)) }));
  };

  const handleDamage = (amount: number) =>
    setCharacter((prev) => {
      const next = { ...prev, ...applyDamage(pickVitality(prev), amount) };
      if (next.hp.current < prev.hp.current && retaliationRank(prev)) {
        next.profile = fillImpeto(prev.profile, 1, getCoreRank(prev.profile, prev.skills));
      }
      return next;
    });

  const vitalityHandlers: VitalityHandlers = {
    onDamage: handleDamage,
    onHeal: (amount) => updateVitality((s) => applyHealing(s, amount)),
    onSetCurrent: (value) => updateVitality((s) => setCurrentHp(s, value)),
    onSetMax: (value) => updateVitality((s) => setMaxHp(s, value)),
    onMoveHalfMarker: (value) => updateVitality((s) => moveHalfMarker(s, value)),
    onReactivateHalfMarker: () => updateVitality(reactivateHalfMarker),
    onResolveInjuryTest: () => updateVitality((s) => ({ ...s, injuryTestPending: false })),
    onSetTerminal: (terminal) => updateVitality((s) => ({ ...s, terminal })),
  };

  const handleChooseWound = (attribute: WoundAttribute) => updateVitality((s) => chooseWound(s, attribute));

  // Ajuste manual pelo quadrado do Ferimento no atributo (não mexe em PV nem nos Marcos)
  const handleWoundChange = (attribute: WoundAttribute, delta: 1 | -1) =>
    updateVitality((s) => (delta > 0 ? addWound(s, attribute) : removeWound(s, attribute)));

  const handleHopeChange = (value: number) => {
    setCharacter({ ...character, hope: value });
  };

  const handleDefensiveChargesChange = (value: number) => {
    setCharacter((prev) => {
      const maxValue = (1 << prev.evasion.maxDefensiveCharges) - 1;
      return {
        ...prev,
        evasion: {
          ...prev.evasion,
          defensiveCharges: Math.max(0, Math.min(maxValue, value)),
        },
      };
    });
  };

  const handleMaxDefensiveChargesChange = (value: number) => {
    setCharacter((prev) => ({
      ...prev,
      evasion: {
        ...prev.evasion,
        maxDefensiveCharges: Math.max(1, Math.min(6, value)),
        defensiveCharges: Math.max(0, Math.min((1 << value) - 1, prev.evasion.defensiveCharges)),
      },
    }));
  };

  const handleOpenActiveDefense = (type: DefenseType) => setActiveDefenseType(type);
  const handleCloseActiveDefense = () => setActiveDefenseType(null);
  const handleSpendDefensiveChargeForDefense = () =>
    handleDefensiveChargesChange(spendDefensiveCharge(character.evasion.defensiveCharges));
  const handleApplyActiveDefenseDamage = (amount: number) => handleDamage(amount);

  const handleAddInventoryItem = (data?: Partial<InventoryItem>, weaponData?: Partial<Weapon>) => {
    const newId = Date.now().toString();
    const newItem: InventoryItem = {
      id: newId,
      name: 'Novo Item',
      description: '',
      type: 'common',
      shape: [[true]],
      rotation: 0,
      containerId: data?.type === 'dead_weight' ? 'dead_weight' : 'main',
      position: { x: 0, y: 0 },
      ...data,
    };

    setCharacter((prev) => {
      const nextState = { ...prev, inventory: [...prev.inventory, newItem] };

      if (newItem.type === 'weapon' && !prev.weapons.some(w => w.id === newItem.id)) {
        nextState.weapons = [...prev.weapons, {
          id: newItem.id,
          name: newItem.name,
          category: '',
          damageDiceCount: 1,
          damageDiceSides: 6,
          criticalThreshold: 18,
          criticalMultiplier: 2,
          skill: '',
          attribute: '',
          hasExtraEffect: false,
          extraEffect: '',
          isActive: false,
          tags: [],
          ...weaponData
        }];
      }
      return nextState;
    });
  };

  const handleUpdateInventoryItem = (id: string, field: keyof InventoryItem, value: any) => {
    setCharacter((prev) => {
      const nextState = { ...prev };
      nextState.inventory = prev.inventory.map((item) =>
        item.id === id ? { ...item, [field]: value } : item
      );

      // Sincronizar nome da arma se mudar no inventário
      if (field === 'name' && prev.weapons.some(w => w.id === id)) {
        nextState.weapons = prev.weapons.map(w => w.id === id ? { ...w, name: value } : w);
      }

      // Se o tipo mudou para 'weapon' e a arma não existia, criá-la
      if (field === 'type' && value === 'weapon' && !prev.weapons.some(w => w.id === id)) {
        const item = nextState.inventory.find(i => i.id === id);
        if (item) {
          nextState.weapons = [...prev.weapons, {
            id: item.id,
            name: item.name,
            category: '',
            damageDiceCount: 1,
            damageDiceSides: 6,
            criticalThreshold: 18,
            criticalMultiplier: 2,
            skill: '',
            attribute: '',
            hasExtraEffect: false,
            extraEffect: '',
            isActive: false,
            tags: [],
          }];
        }
      }

      return nextState;
    });
  };

  const handleDeleteInventoryItem = (id: string) => {
    setCharacter((prev) => {
      const nextState = {
        ...prev,
        inventory: prev.inventory.filter((item) => item.id !== id),
      };
      // If it was a weapon, delete the weapon entry too
      if (prev.weapons.some(w => w.id === id)) {
        nextState.weapons = prev.weapons.filter(w => w.id !== id);
      }
      return nextState;
    });
  };

  const handleUpdateWeapon = (weaponId: string, field: keyof Weapon, value: any) => {
    setCharacter((prev) => {
      const nextState = { ...prev };
      nextState.weapons = prev.weapons.map((w) =>
        w.id === weaponId ? { ...w, [field]: value } : w
      );

      // Se mudou o nome da arma, muda o nome no inventário tbm
      if (field === 'name' && prev.inventory.some(i => i.id === weaponId)) {
        nextState.inventory = prev.inventory.map(i => i.id === weaponId ? { ...i, name: value } : i);
      }

      return nextState;
    });
  };

  const handleAddWeapon = (initialData?: Partial<Weapon>) => {
    const newId = initialData?.id || Date.now().toString();
    const newWeapon: Weapon = {
      id: newId,
      name: 'Nova Arma',
      category: '',
      damageDiceCount: 1,
      damageDiceSides: 6,
      criticalThreshold: 18,
      criticalMultiplier: 2,
      skill: '',
      attribute: '',
      hasExtraEffect: false,
      extraEffect: '',
      isActive: false,
      tags: [],
      ...initialData,
    };

    setCharacter((prev) => {
      const nextState = { ...prev, weapons: [...prev.weapons, newWeapon] };

      // Create an inventory item for the weapon if it doesn't exist
      if (!prev.inventory.some(i => i.id === newId)) {
        nextState.inventory = [...prev.inventory, {
          id: newId,
          name: newWeapon.name,
          description: 'Arma Adicionada pelo Menu',
          type: 'weapon',
          shape: [[true, true]], // 1x2 generic shape
          rotation: 0,
          containerId: 'unassigned', // Put in "unassigned" so the user can find it and drag to grid
          position: { x: 0, y: 0 },
        }];
      }
      return nextState;
    });
  };

  const handleDeleteWeapon = (weaponId: string) => {
    setCharacter((prev) => {
      const nextState = {
        ...prev,
        weapons: prev.weapons.filter((w) => w.id !== weaponId),
      };
      // Delete corresponding inventory item
      if (prev.inventory.some(i => i.id === weaponId)) {
        nextState.inventory = prev.inventory.filter(i => i.id !== weaponId);
      }
      return nextState;
    });
  };

  const handleToggleWeaponActive = (weaponId: string) => {
    setCharacter((prev) => {
      const isCurrentlyActive = prev.weapons.find((w) => w.id === weaponId)?.isActive;

      if (isCurrentlyActive) {
        return {
          ...prev,
          weapons: prev.weapons.map((w) =>
            w.id === weaponId ? { ...w, isActive: false } : w
          ),
        };
      } else {
        const activeCount = prev.weapons.filter((w) => w.isActive).length;

        if (activeCount < 2) {
          return {
            ...prev,
            weapons: prev.weapons.map((w) =>
              w.id === weaponId ? { ...w, isActive: true } : w
            ),
          };
        } else {
          let firstActiveFound = false;
          return {
            ...prev,
            weapons: prev.weapons.map((w) => {
              if (w.id === weaponId) {
                return { ...w, isActive: true };
              }
              if (w.isActive && !firstActiveFound) {
                firstActiveFound = true;
                return { ...w, isActive: false };
              }
              return w;
            }),
          };
        }
      }
    });
  };

  const toggleInventoryPanel = () => {
    setOpenSidebar((prev) => (prev === 'inventory' ? null : 'inventory'));
  };

  const toggleInsanityPanel = () => {
    setOpenSidebar((prev) => (prev === 'insanity' ? null : 'insanity'));
  };

  const toggleRitualsPanel = () => {
    setOpenSidebar((prev) => (prev === 'rituals' ? null : 'rituals'));
  };

  const handleAddRitual = (ritual: Ritual) => {
    setCharacter((prev) => {
      const activeVersion = ritual.versions[ritual.activeVersion] ?? ritual.versions[0];
      const costValue = parseInt(activeVersion?.cost || '0') || 0;

      const newSanity = activeVersion?.retained
        ? {
          current: Math.max(0, prev.sanity.current - costValue),
          max: Math.max(0, prev.sanity.max - costValue),
        }
        : prev.sanity;

      return {
        ...prev,
        sanity: newSanity,
        rituals: [...prev.rituals, ritual],
      };
    });
  };



  const handleSetRitualVersion = (id: string, activeVersion: number) => {
    setCharacter((prev) => ({
      ...prev,
      rituals: prev.rituals.map((ritual) =>
        ritual.id === id
          ? {
            ...ritual,
            activeVersion: Math.max(0, Math.min(activeVersion, ritual.versions.length - 1)),
          }
          : ritual
      ),
    }));
  };

  const handleUpdateRitual = (id: string, ritual: Ritual) => {
    setCharacter((prev) => {
      const oldRitual = prev.rituals.find((r) => r.id === id);
      const oldVersion = oldRitual?.versions[oldRitual.activeVersion] ?? oldRitual?.versions[0];
      const newVersion = ritual.versions[ritual.activeVersion] ?? ritual.versions[0];
      const wasRetained = oldVersion?.retained ?? false;
      const isRetained = newVersion?.retained ?? false;
      const costValue = parseInt(newVersion?.cost || '0') || 0;

      let newSanity = prev.sanity;

      if (!wasRetained && isRetained) {
        // Ritual is being retained - deduct cost from current and max
        newSanity = {
          current: Math.max(0, prev.sanity.current - costValue),
          max: Math.max(0, prev.sanity.max - costValue),
        };
      } else if (wasRetained && !isRetained) {
        // Ritual is no longer retained - restore max sanity
        newSanity = {
          current: prev.sanity.current,
          max: prev.sanity.max + costValue,
        };
      }

      return {
        ...prev,
        sanity: newSanity,
        rituals: prev.rituals.map((item) => (item.id === id ? ritual : item)),
      };
    });
  };

  const handleRemoveRitual = (id: string) => {
    setCharacter((prev) => {
      const ritualToRemove = prev.rituals.find((r) => r.id === id);
      const currentVersion = ritualToRemove?.versions[ritualToRemove.activeVersion] ?? ritualToRemove?.versions[0];
      const costValue = parseInt(currentVersion?.cost || '0') || 0;

      let newSanity = prev.sanity;
      if (currentVersion?.retained) {
        // If removing a retained ritual, restore max sanity
        newSanity = {
          current: prev.sanity.current,
          max: prev.sanity.max + costValue,
        };
      }

      return {
        ...prev,
        sanity: newSanity,
        rituals: prev.rituals.filter((item) => item.id !== id),
      };
    });
  };

  const handleStartConjuration = (_ritual: Ritual) => {
    const ritual = _ritual;
    const activeVersion = ritual.versions[ritual.activeVersion] ?? ritual.versions[0];

    // We removed the block that prevented starting a conjuration for a retained ritual.
    // Retained rituals can now be conjured (and they will be suspended at turn 3).

    const ocultismoPericia = character.pericias.find(p => p.name.toLowerCase() === 'ocultismo');
    // Destreinado falls under this catch if we had 'destreinado', but in this system it's either in the array with a training or not.
    // Generic is id=0.
    if (!ocultismoPericia || ocultismoPericia.isGeneric) {
      alert("Apenas personagens com treinamento em Ocultismo podem iniciar um Transe Ritualístico.");
      return;
    }

    setPokerConjureState({
      ritualId: ritual.id,
      turn: 1,
      phase: 'draw',
      deck: [], // Deck is created in the overlay
      hand: [],
      discardLimit: 0,
      selectedCards: [],
    });

    setLastConjuredEffect(null); // Limpa o efeito anterior ao iniciar novo transe

    setIsConjurationOverlayOpen(true);
    if (!activeVersion?.retained) {
      setOpenSidebar(null); // Fecha a sidebar apenas para rituais não retidos
    }
  };

  const handleResumeConjuration = (ritualId?: string) => {
    if (ritualId && suspendedConjurations[ritualId] && pokerConjureState?.ritualId !== ritualId) {
      if (pokerConjureState) {
        setSuspendedConjurations(prev => ({ ...prev, [pokerConjureState.ritualId]: pokerConjureState }));
      }
      setPokerConjureState(suspendedConjurations[ritualId]);
      setSuspendedConjurations(prev => {
        const next = { ...prev };
        delete next[ritualId];
        return next;
      });
    }
    setIsConjurationOverlayOpen(true);
    setOpenSidebar(null);
  };

  const handleForceShowdown = () => {
    setPokerConjureState(prev => prev ? { ...prev, phase: 'showdown', selectedCards: [] } : prev);
    setIsConjurationOverlayOpen(true);
    setOpenSidebar(null);
  };

  const handleCancelConjuration = (effect?: string) => {
    if (effect && pokerConjureState) {
      const ritualId = pokerConjureState.ritualId;
      const type = character.rituals.find(r => r.id === ritualId)
        ?.versions[character.rituals.find(r => r.id === ritualId)?.activeVersion || 0]?.type || 'suporte';
      setLastConjuredEffect({ ritualId, effect, type });

      // If it was a suspended conjuration that we just concluded, remove it from suspended list
      if (suspendedConjurations[ritualId]) {
        setSuspendedConjurations(prev => {
          const newSuspended = { ...prev };
          delete newSuspended[ritualId];
          return newSuspended;
        });

        // Un-retain it and restore max sanity
        const ritualToUpdate = character.rituals.find(r => r.id === ritualId);
        if (ritualToUpdate) {
          const currentVersion = ritualToUpdate.versions[ritualToUpdate.activeVersion] ?? ritualToUpdate.versions[0];
          const costValue = parseInt(currentVersion?.cost || '0') || 0;

          setCharacter(prev => ({
            ...prev,
            sanity: {
              ...prev.sanity,
              current: prev.sanity.current,
              max: prev.sanity.max + costValue, // restaura max
            },
            rituals: prev.rituals.map(r => r.id === ritualId ? {
              ...r,
              versions: r.versions.map((v, i) => i === r.activeVersion ? { ...v, retained: false } : v)
            } : r)
          }));
        }
      }
    }
    setPokerConjureState(null);
    setIsConjurationOverlayOpen(false);
  };

  const handleSuspendConjuration = (state: PokerConjureState) => {
    setSuspendedConjurations(prev => ({
      ...prev,
      [state.ritualId]: state
    }));
    setPokerConjureState(null);
    setLastConjuredEffect(null); // Limpa o efeito para não mostrar card vazio
    setIsConjurationOverlayOpen(false);
    setOpenSidebar('rituals'); // Volta para a tela de rituais
  };

  const handleReleaseRitual = (ritualId: string) => {
    const suspendedState = suspendedConjurations[ritualId];
    if (suspendedState) {
      // Retoma o transe diretamente na fase de showdown
      setPokerConjureState({ ...suspendedState, phase: 'immediate_showdown' });
      setIsConjurationOverlayOpen(true);
      setOpenSidebar(null);
    }
  };

  const handleResolveRitual = (ritualId: string) => {
    setRitualResolveState({ ritualId });
    setOpenSidebar('rituals');
  };

  const handlePerformResolveRoll = async () => {
    if (!ritualResolveState) return;

    const ritual = character.rituals.find((r) => r.id === ritualResolveState.ritualId);
    if (!ritual) return;

    const version = ritual.versions[ritual.activeVersion] ?? ritual.versions[0];
    const costValue = parseInt(version.cost || '0') || 0;
    const difficulty = 7 + costValue;

    const attributeKey = (ritualResolveState.selectedAttribute ?? 'físico') as AttributeKey;
    const attributeValue = getEffectiveAttributeValue(attributeKey);
    const pericia = character.pericias.find((p) => p.id === ritualResolveState.selectedPericiaId) ?? character.pericias[0];
    const baseTrainingDie = pericia?.isGeneric ? 4 : (pericia?.training ?? 6);
    const trainingDie = baseTrainingDie;

    setRitualResolveState((prev) => (prev ? { ...prev, isRolling: true, difficulty } : prev));

    const animationDuration = 900;
    const start = Date.now();
    let lastUpdate = start;
    let rafId: number | null = null;

    const animate = () => {
      const now = Date.now();
      const elapsed = now - start;
      if (elapsed < animationDuration) {
        if (now - lastUpdate > 40) {
          // show random values
          setRitualResolveState((prev) =>
            prev
              ? { ...prev, rolls: [rollDie(attributeValue), rollDie(trainingDie)] }
              : prev
          );
          lastUpdate = now;
        }
        rafId = requestAnimationFrame(animate);
        return;
      }

      // final rolls
      const attrRoll = rollDie(attributeValue);
      const trainRoll = Math.floor(Math.random() * trainingDie) + 1;
      const total = attrRoll + trainRoll;
      const passed = total >= difficulty;

      setRitualResolveState((prev) =>
        prev
          ? { ...prev, rolls: [attrRoll, trainRoll], total, passed, isRolling: false, difficulty }
          : prev
      );
      if (rafId) cancelAnimationFrame(rafId);
    };

    animate();
  };

  const handleCloseResolve = () => {
    setRitualResolveState(null);
    setPokerConjureState(null);
  };

  const handleAddInsanity = (insanity: Insanity) => {
    setCharacter({ ...character, insanities: [...character.insanities, insanity] });
  };

  const handleUpdateInsanity = (id: string, insanity: Insanity) => {
    setCharacter({
      ...character,
      insanities: character.insanities.map((i) => (i.id === id ? insanity : i)),
    });
  };

  const handleRemoveInsanity = (id: string) => {
    setCharacter({
      ...character,
      insanities: character.insanities.filter((i) => i.id !== id),
    });
  };

  const handleAddPower = (power: ParanormalPower) => {
    setCharacter({ ...character, paranormalPowers: [...character.paranormalPowers, power] });
  };

  const handleUpdatePower = (id: string, power: ParanormalPower) => {
    setCharacter({
      ...character,
      paranormalPowers: character.paranormalPowers.map((p) => (p.id === id ? power : p)),
    });
  };

  const handleRemovePower = (id: string) => {
    setCharacter({
      ...character,
      paranormalPowers: character.paranormalPowers.filter((p) => p.id !== id),
    });
  };

  const handleInvokeInsanity = (insanity: Insanity, action?: 'fobia-mestre' | 'fobia-jogador' | 'mania-complicacao' | 'mania-influencia') => {
    if (action === 'mania-influencia') {
      const currentCompulsoes = insanity.compulsoes || 0;
      if (currentCompulsoes >= 2) {
        // atingiu 3: zera as compulsões e ganha 1 esperança
        setCharacter((prev) => ({
          ...prev,
          hope: Math.min(prev.hope + 1, 3),
          insanities: prev.insanities.map(i => i.id === insanity.id ? { ...i, compulsoes: 0 } : i)
        }));
      } else {
        // apenas adiciona 1 compulsão
        setCharacter((prev) => ({
          ...prev,
          insanities: prev.insanities.map(i => i.id === insanity.id ? { ...i, compulsoes: currentCompulsoes + 1 } : i)
        }));
      }
      return;
    }

    let gain = 0;
    if (action === 'fobia-mestre' || action === 'mania-complicacao') {
      gain = 1;
    } else if (action === 'fobia-jogador') {
      gain = 2;
    } else if (!action) {
      // Fallback genérico
      gain = insanity.type === 'fobia' ? 2 : 1;
    }

    if (gain > 0) {
      setCharacter((prev) => ({ ...prev, hope: Math.min(prev.hope + gain, 3) }));
    }

    // Fobia ativa o Dado de Pavor d6 até o pavor passar
    if (insanity.type === 'fobia') {
      handleActivatePavor('fobia');
      setOpenSidebar(null);
    }
  };

  const handleLoadCharacter = (
    data: Partial<Omit<CharacterData, 'rituals'>> & {
      expertises?: Array<{ id: string; name: string }>;
      skills?: Array<
        Partial<Skill> & {
          id: string;
          name?: string;
          source?: string;
          description?: string;
          damage?: string;
          cost?: string | number;
        }
      >;
      rituals?: LoadedRitual[];
    },
    cloudId?: string | null,
    cloudMeta?: Pick<CloudCharacter, 'revision' | 'updated_at'>
  ) => {
    // Sempre parte da ficha em branco: nada da ficha anterior "vaza" para a carregada
    const base = createDefaultCharacter();
    const loadedSkills: Skill[] = Array.isArray(data.skills)
      ? data.skills.map((skill) => {
        const s = skill as any;
        return {
          id: s.id,
          name: s.name ?? 'Habilidade',
          origin: s.origin ?? s.source ?? '',
          cost: s.cost != null ? String(s.cost) : '',
          effect: s.effect ?? s.description ?? s.damage ?? '',
          catalogId: typeof s.catalogId === 'string' && findProfileAbility(s.catalogId) ? s.catalogId : undefined,
          rank: typeof s.rank === 'string' && s.rank in RANK_LABELS ? (s.rank as AbilityRank) : undefined,
        };
      })
      : [];

    const loadedPericias: Pericia[] = Array.isArray(data.pericias)
      ? data.pericias.map((pericia) => ({
        id: pericia.id,
        name: pericia.name,
        training: normalizePericiaDie(pericia.training),
        isGeneric: pericia.isGeneric ?? false,
      }))
      : (data.expertises || []).map((expertise) => ({
        id: expertise.id,
        name: expertise.name,
        training: 6,
      }));

    const normalizeRitualVersion = (version: Partial<RitualVersion> | undefined): RitualVersion => ({
      name: version?.name ?? '',
      circle: version?.circle ?? '',
      cost: version?.cost ?? '',
      duration: version?.duration ?? '',
      resistance: Number(version?.resistance ?? 0),
      type: version?.type ?? 'suporte',
      description: version?.description ?? '',
      retained: Boolean(version?.retained ?? false),
    });

    const loadedRituals: Ritual[] = Array.isArray(data.rituals)
      ? data.rituals.map((ritual) => {
        const versions = Array.isArray(ritual.versions) && ritual.versions.length > 0
          ? ritual.versions.slice(0, 3).map((version) => normalizeRitualVersion(version))
          : [
            normalizeRitualVersion({
              name: ritual.name,
              circle: ritual.circle,
              cost: ritual.cost,
              duration: ritual.duration,
              resistance: ritual.resistance,
              type: ritual.type,
              description: ritual.description,
              retained: ritual.retained,
            }),
          ];

        return {
          id: ritual.id ?? Date.now().toString(),
          versions,
          activeVersion: Math.max(
            0,
            Math.min(Number(ritual.activeVersion ?? 0), versions.length - 1)
          ),
        };
      })
      : [];



    // Fichas antigas: o novo atributo assume o maior valor entre os antigos que ele absorveu
    const loadedAttributes = (data.attributes ?? {}) as Record<string, number | undefined>;
    const legacyAttributeValue = (attribute: AttributeKey): number | undefined => {
      const values = Object.entries(LEGACY_ATTRIBUTE_MAP)
        .filter(([legacyKey, newKey]) => newKey === attribute && loadedAttributes[legacyKey] != null)
        .map(([legacyKey]) => Number(loadedAttributes[legacyKey]));
      return values.length > 0 ? Math.max(...values) : undefined;
    };
    // Fichas salvas antes da escala de dados guardavam atributos de 0 a 5
    // (JSONs exportados sem attributeScale têm a escala deduzida pelos valores)
    const isDiceScale = detectAttributeScale(data as any) === 'dice';
    const resolveAttributeDie = (attribute: AttributeKey): number | undefined => {
      const raw = loadedAttributes[attribute] ?? legacyAttributeValue(attribute);
      if (raw == null) return undefined;
      return isDiceScale ? Number(raw) : legacyAttributeValueToDie(Number(raw));
    };

    const next: CharacterData = {
      ...base,
      name: typeof data.name === 'string' ? data.name : base.name,
      vocation: typeof data.vocation === 'string' ? data.vocation : '',
      sanityDie: typeof data.sanityDie === 'number' ? data.sanityDie : base.sanityDie,
      sanity: data.sanity ? {
        current: Number(data.sanity.current ?? base.sanity.current),
        max: Number(data.sanity.max ?? base.sanity.max),
      } : base.sanity,
      hope: typeof data.hope === 'number' ? data.hope : base.hope,
      inventory: Array.isArray(data.inventory) ? data.inventory : base.inventory,
      mainContainer: MAIN_CONTAINERS.includes(data.mainContainer as (typeof MAIN_CONTAINERS)[number])
        ? data.mainContainer
        : undefined,
      weapons: Array.isArray(data.weapons)
        ? data.weapons.map((weapon) => ({ ...weapon, attribute: normalizeAttributeKey(weapon.attribute) ?? 'físico' }))
        : base.weapons,
      insanities: Array.isArray(data.insanities) ? data.insanities : base.insanities,
      paranormalPowers: Array.isArray(data.paranormalPowers) ? data.paranormalPowers : base.paranormalPowers,
      attributes: {
        físico: resolveAttributeDie('físico') ?? base.attributes.físico,
        mental: resolveAttributeDie('mental') ?? base.attributes.mental,
        emoção: resolveAttributeDie('emoção') ?? base.attributes.emoção,
      },
      // Lista presente (mesmo vazia) substitui a padrão; ausente usa a padrão
      skills: Array.isArray(data.skills) ? loadedSkills : base.skills,
      pericias: ensureGenericPericia(
        Array.isArray(data.pericias) || Array.isArray(data.expertises) ? loadedPericias : base.pericias
      ),
      rituals: Array.isArray(data.rituals) ? loadedRituals : base.rituals,

      evasion: {
        protection: data.evasion?.protection ?? base.evasion.protection,
        defensiveCharges: Math.max(
          0,
          Math.min((1 << (data.evasion?.maxDefensiveCharges ?? base.evasion.maxDefensiveCharges)) - 1, Number(data.evasion?.defensiveCharges ?? base.evasion.defensiveCharges))
        ),
        maxDefensiveCharges: Math.max(
          1,
          Math.min(6, Number(data.evasion?.maxDefensiveCharges ?? base.evasion.maxDefensiveCharges))
        ),
      },
      pavor: {
        active: Boolean((data as any).pavor?.active),
        source: (data as any).pavor?.source === 'fobia' ? 'fobia' : 'insanidade',
      },
      ...normalizeVitality({ ...(data as any), hp: data.hp ?? base.hp }, base.hp.max),
      profile: normalizeProfile((data as any).profile),
    };

    setCharacter(next);

    // Ficha da nuvem: guarda id/revisão; o estado carregado conta como "já salvo"
    if (cloudId) {
      rememberCloud(
        cloudId,
        cloudMeta?.revision ?? null,
        cloudMeta?.updated_at ?? new Date().toISOString(),
        JSON.stringify(serializeCharacter(next))
      );
    }
  };

  const getContainerRows = (type?: string) => {
    switch (type) {
      case 'bolsos': return 2;
      case 'mochila_simples': return 4;
      case 'mochila_tatica': return 6;
      case 'mala': return 8;
      case 'mochila_militar': return 10;
      default: return 4;
    }
  };

  const getContainerCols = (f: number) => {
    switch (f) {
      case 0: return 4;
      case 1: return 5;
      case 2: return 6;
      case 3: return 7;
      case 4: return 8;
      default: return 8;
    }
  };

  const getRotatedShapeCols = (shape: boolean[][], rotation: number) => {
    const turns = (rotation / 90) % 4;
    return turns % 2 === 0 ? shape[0].length : shape.length;
  };

  const isOverloaded = character.inventory.some(item => {
    if (item.containerId !== 'main' || !item.position || !item.shape) return false;
    const safeCols = getContainerCols(getAttributeStep(character.attributes.físico));
    const itemCols = getRotatedShapeCols(item.shape, item.rotation || 0);
    return item.position.x + itemCols > safeCols;
  });

  const overloadEvasionPenalty = isOverloaded ? 3 : 0;
  const totalEvasionPenalty = overloadEvasionPenalty;
  const totalEvasion =
    7 +
    getAttributeStep(getEffectiveAttributeValue('físico')) +
    (character.inventory.find((i) => i.type === 'protection')?.defenseBonus || 0) -
    totalEvasionPenalty;

  const protectionCategory = getProtectionCategory(character.inventory);
  const equippedMeleeWeapons = character.weapons.filter((w) => w.isActive && w.range !== 'ranged');
  const defenseEligibilityContext = {
    pericias: character.pericias,
    protectionCategory,
    weapons: character.weapons,
    defensiveCharges: character.evasion.defensiveCharges,
    areChargesDisabled: false,
  };
  const defenseEligibility: Record<DefenseType, ReturnType<typeof isDefenseEligible>> = {
    bloqueio: isDefenseEligible('bloqueio', defenseEligibilityContext),
    esquiva: isDefenseEligible('esquiva', defenseEligibilityContext),
    aparar: isDefenseEligible('aparar', defenseEligibilityContext),
  };
  const meleeWeaponOptions: ActiveDefenseWeaponOption[] = equippedMeleeWeapons.map((w) => ({
    id: w.id,
    name: w.name,
    damageDiceCount: w.damageDiceCount,
    damageDiceSides: w.damageDiceSides,
  }));

  return (
    <div className="min-h-screen bg-background text-white font-mono overflow-hidden flex flex-col relative scrollbar-hide">
      {/* Pavor ativo: shader gradient animado por trás da ficha */}
      <PavorGradient active={!!pavorDie} />
      {/* Header */}
      <div className="border-b-2 border-primary bg-background p-2 md:p-4 flex-shrink-0 space-y-2 md:space-y-3 overflow-y-auto max-h-screen md:max-h-none scrollbar-hide">
        <div className="flex justify-between items-center relative">
          <h1 className="font-display text-2xl md:text-4xl text-primary">ORDEM DA VERDADE</h1>
          <button
            onClick={() => setShowSettings(!showSettings)}
            className={`p-2 transition-colors ${showSettings ? 'text-primary' : 'text-primary/50 hover:text-primary'}`}
            title="Configurações"
          >
            <Settings size={24} />
          </button>

          {showSettings && (
            <div className="absolute top-12 right-0 z-50 bg-black border-2 border-primary p-4 shadow-[0_0_15px_rgba(255,23,68,0.3)] w-[340px] max-h-[80vh] overflow-y-auto flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <span className="text-primary font-bold uppercase text-xs">Configurações</span>
                <button onClick={() => setShowSettings(false)} className="text-primary/50 hover:text-primary">
                  <X size={16} />
                </button>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between border border-primary/20 p-2">
                  <span className="text-primary font-bold uppercase text-xs">Auto-Save na Nuvem</span>
                  <button
                    onClick={toggleAutoSave}
                    className={`flex items-center justify-center w-12 h-6 border ${autoSaveEnabled ? 'border-primary bg-primary/20 text-primary' : 'border-primary/50 text-primary/50 hover:border-primary'} transition-all text-xs font-bold`}
                  >
                    {autoSaveEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>
              </div>

              <div className="border-t border-primary/20 pt-4 space-y-2">
                <div className="text-primary font-bold uppercase text-xs mb-2">Simulações</div>
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      setPendingRoll({
                        id: Date.now(),
                        periciaName: 'Teste Aleatório',
                        attributeLabel: 'Atributo',
                        trainingLabel: 'Simulação',
                        attributeValue: 8,
                        trainingDie: 8,
                        forceInterference: 20
                      });
                      setShowSettings(false);
                    }}
                    className="flex-1 py-2 text-[10px] uppercase font-bold border border-yellow-500 text-yellow-500 hover:bg-yellow-500/20 transition-colors"
                  >
                    Simular Crítico
                  </button>
                  <button
                    onClick={() => {
                      setPendingRoll({
                        id: Date.now(),
                        periciaName: 'Teste Aleatório',
                        attributeLabel: 'Atributo',
                        trainingLabel: 'Simulação',
                        attributeValue: 8,
                        trainingDie: 8,
                        forceInterference: 1
                      });
                      setShowSettings(false);
                    }}
                    className="flex-1 py-2 text-[10px] uppercase font-bold border border-red-500 text-red-500 hover:bg-red-500/20 transition-colors"
                  >
                    Simular Desastre
                  </button>
                </div>
              </div>

              <div className="border-t border-primary/20 pt-4 space-y-2">
                <div className="text-primary font-bold uppercase text-xs mb-2">Ações de Ficha</div>
                <SaveLoad
                  characterData={character}
                  getExportData={() => serializeCharacter(character)}
                  onLoadCharacter={handleLoadCharacter}
                  characterId={characterId}
                  onSaveToCloud={handleSaveToCloud}
                  onOpenManager={() => setIsManagerOpen(true)}
                  isCloudSaving={isCloudSaving}
                  lastCloudSave={lastCloudSave}
                  hideCloud={true}
                />
              </div>
            </div>
          )}
        </div>
        <div className="w-full md:pr-4">
          <div className="flex gap-2 mb-2">
            <input
              type="text"
              value={character.name}
              onChange={handleNameChange}
              className="input-occult text-lg md:text-2xl font-display bg-black border-b-2 border-primary focus:border-primary flex-[3] min-w-0 px-3 py-1"
              placeholder="Nome do Personagem"
            />
            <input
              type="text"
              value={character.vocation}
              onChange={handleVocationChange}
              className="input-occult text-lg md:text-2xl font-display bg-black border-b-2 border-primary focus:border-primary flex-[2] min-w-0 px-3 py-1"
              placeholder="Vocação"
            />
          </div>

          {/* Save/Load Buttons (Cloud Only) */}
          <SaveLoad
            characterData={character}
            getExportData={() => serializeCharacter(character)}
            statusMessage={cloudStatusMessage}
            onLoadCharacter={handleLoadCharacter}
            characterId={characterId}
            onSaveToCloud={handleSaveToCloud}
            onOpenManager={() => setIsManagerOpen(true)}
            isCloudSaving={isCloudSaving}
            lastCloudSave={lastCloudSave}
            hideJson={true}
          />
        </div>

        {/* Deslocamento Visual - Alerta de Penalidades */}
        {isOverloaded && (
          <div className="flex flex-col md:flex-row gap-2 md:gap-4 mt-4">
            <div className="flex-1 w-full bg-red-950/40 border border-red-500 p-2 text-center rounded-sm">
              <span className="text-red-400 uppercase font-bold text-sm tracking-widest">
                Sobrecarga de Inventário! -3 Defesa e -3m Deslocamento.
              </span>
            </div>
          </div>
        )}

        {/* Vitals + Hope + Evasion Row - Stack on mobile */}
        <div className="flex flex-col md:flex-row gap-2 md:gap-4 mt-4">
          <div className="flex-1 min-w-0">
            <VitalStats
              vitality={pickVitality(character)}
              vitalityHandlers={vitalityHandlers}
              sanity={character.sanity}
              onSanityChange={(field, value) => handleVitalChange('sanity', field, value)}
            />
            <div className="mt-2">
              <ProfilePanel
                profile={character.profile}
                coreRank={coreRank}
                skills={character.skills}
                pd={character.sanity.current}
                onSelectProfile={handleSelectProfile}
                onChange={(next) => setCharacter((prev) => ({ ...prev, profile: next }))}
                onSpendPD={spendPD}
                onNewScene={handleNewScene}
              />
            </div>

          </div>
          <div className="w-full md:w-56 md:pr-4 flex-shrink-0 flex flex-col">
            <HopeCounter
              current={character.hope}
              onChange={handleHopeChange}
            />
            <div className="mt-2 flex-1 flex flex-col">
              <EvasionPanel
                agility={getAttributeStep(getEffectiveAttributeValue('físico'))}
                protectionBonus={character.inventory.find(i => i.type === 'protection')?.defenseBonus || 0}
                defensiveCharges={character.evasion.defensiveCharges}
                maxDefensiveCharges={character.evasion.maxDefensiveCharges}
                evasionPenalty={totalEvasionPenalty}
                isEvasionAffected={isOverloaded}
                areChargesDisabled={false}
                onDefensiveChargesChange={handleDefensiveChargesChange}
                onMaxDefensiveChargesChange={handleMaxDefensiveChargesChange}
                onOpenActiveDefense={handleOpenActiveDefense}
                defenseEligibility={defenseEligibility}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex flex-col md:flex-row flex-1 gap-2 md:gap-4 p-2 md:p-4 overflow-hidden pr-0">
        {/* Left Column - Attributes */}
        <div className="flex-shrink-0 w-full md:w-40 overflow-y-auto pb-8 relative [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
          <h2 className="font-display text-2xl leading-[0.75] text-primary uppercase text-center mb-6 md:mb-7">Atributos</h2>
          <div className="grid grid-cols-3 md:grid-cols-1 gap-2 md:gap-4">
            {ATTRIBUTE_KEYS.map((attr) => (
              <AttributeHexagon
                key={attr}
                attribute={attr}
                value={character.attributes[attr]}
                dieColor={pavorDie ? PAVOR_THEME_COLOR : '#ff1744'}
                onChange={(val) => handleAttributeChange(attr, val)}
                woundDie={
                  attr === 'físico' ? getWoundDie(character.wounds.físico)
                    : attr === 'mental' ? getWoundDie(character.wounds.mental)
                      : null
                }
                woundColor={attr === 'mental' ? WOUND_COLORS.mental : WOUND_COLORS.físico}
                woundLabel={attr === 'mental' ? WOUND_LABELS.mental : WOUND_LABELS.físico}
                woundCount={attr === 'mental' ? character.wounds.mental : character.wounds.físico}
                canIncreaseWound={totalWounds(character.wounds) < MAX_WOUNDS}
                onWoundChange={(delta) => {
                  if (attr === 'físico' || attr === 'mental') handleWoundChange(attr, delta);
                }}
              />
            ))}
          </div>
        </div>

        {/* Center Column - Skills & Pericias */}
        <div className="flex-1 flex flex-col min-w-0 gap-2 md:gap-4 md:ml-3">
          {/* Pericias Section */}
          <div className="h-80 md:h-[32rem] flex flex-col min-h-0 flex-shrink-0">
            <Pericias
              pericias={character.pericias}
              onAddPericia={handleAddPericia}
              onUpdatePericia={handleUpdatePericia}
              onDeletePericia={handleDeletePericia}
              onRollPericia={handleRollPericia}
              onReorderPericias={handleReorderPericias}
            />
          </div>

          {/* Skills Section - Fixed Height with Scroll */}
          <div className="flex-1 flex flex-col min-h-0">
            <div className="flex items-center justify-between mb-2 flex-shrink-0">
              <h2 className="font-display text-2xl leading-[0.75] text-primary uppercase">HABILIDADES</h2>
              <div className="flex gap-2">
                <button
                  onClick={() => setIsAbilityPickerOpen(true)}
                  className="btn-occult text-xs px-2 py-1"
                  title="Adicionar habilidade do perfil psicológico"
                  style={character.profile.id ? { borderColor: PROFILES[character.profile.id].color, color: PROFILES[character.profile.id].color } : undefined}
                >
                  + PERFIL
                </button>
                <button
                  onClick={handleAddSkill}
                  className="btn-occult text-xs px-2 py-1"
                >
                  + ADD
                </button>
              </div>
            </div>
            <SkillsList
              skills={character.skills}
              onUpdateSkill={handleUpdateSkill}
              onDeleteSkill={handleDeleteSkill}
              onReorderSkills={handleReorderSkills}
              onSetSkillRank={handleSetSkillRank}
            />
            <ProfileAbilityPicker
              open={isAbilityPickerOpen}
              onOpenChange={setIsAbilityPickerOpen}
              profileId={character.profile.id}
              knownAbilityIds={character.skills.map((s) => s.catalogId).filter((id): id is string => !!id)}
              onAdd={handleAddProfileAbility}
            />
          </div>
        </div>

        {/* Right Column - Dice */}
        <div ref={diceRollerRef} className="flex-shrink-0 w-full md:w-56 pr-0 md:pr-4">
          <DiceRoller
            rollRequest={delayedRoll}
            damageRollRequest={delayedDamageRoll}
            onPavorOvercome={handleEndPavor}
            onEmbracePavor={handleEmbracePavor}
            canEmbracePavor={character.sanity.current >= PAVOR_EMBRACE_COST}
            profileTools={diceProfileTools}
          />
        </div>
      </div>

      <ActiveDefenseOverlay
        open={activeDefenseType !== null}
        defenseType={activeDefenseType}
        onClose={handleCloseActiveDefense}
        onSpendCharge={handleSpendDefensiveChargeForDefense}
        onApplyDamage={handleApplyActiveDefenseDamage}
        fortitudeDie={findPericiaTrainingDie(character.pericias, 'Fortitude')}
        reflexosDie={findPericiaTrainingDie(character.pericias, 'Reflexos')}
        lutaDie={findPericiaTrainingDie(character.pericias, 'Luta')}
        protectionCategory={protectionCategory}
        attributeValues={{
          físico: getEffectiveAttributeValue('físico'),
          mental: getEffectiveAttributeValue('mental'),
          emoção: getEffectiveAttributeValue('emoção'),
        }}
        passiveEvasion={totalEvasion}
        meleeWeapons={meleeWeaponOptions}
      />

      {/* Escolha do atributo de cada Ferimento gerado ao atravessar um Marco */}
      {character.pendingWoundChoices > 0 && (
        <WoundChoiceModal
          wounds={character.wounds}
          pendingCount={character.pendingWoundChoices}
          onChoose={handleChooseWound}
        />
      )}

      {/* Character Manager Modal */}
      <CharacterManager
        isOpen={isManagerOpen}
        onClose={() => setIsManagerOpen(false)}
        onOpenCharacter={handleOpenFromCloud}
        onCreateNew={handleCreateNew}
        currentCharacterId={characterId}
      />

      {/* Inventory Panel - Retractable Sidebar */}
      <InventoryPanel
        isOpen={openSidebar === 'inventory'}
        showToggle={openSidebar !== 'insanity' && openSidebar !== 'rituals'}
        onToggle={() => setOpenSidebar(prev => prev === 'inventory' ? null : 'inventory')}
        inventory={character.inventory}
        mainContainer={character.mainContainer || 'mochila_simples'}
        fisico={getAttributeStep(character.attributes.físico)}
        isOverloaded={isOverloaded}
        onAddItem={handleAddInventoryItem}
        onUpdateItem={handleUpdateInventoryItem}
        onUpdateMainContainer={(container) => setCharacter(prev => ({ ...prev, mainContainer: container }))}
        onDeleteItem={handleDeleteInventoryItem}
        weapons={character.weapons}
        onUpdateWeapon={handleUpdateWeapon}
        onAddWeapon={handleAddWeapon}
        onDeleteWeapon={handleDeleteWeapon}
        onToggleWeaponActive={handleToggleWeaponActive}
        onRollWeaponTest={handleRollWeaponTest}
        onCloseMenu={() => setOpenSidebar(null)}
      />

      {/* Insanity Panel - Second Retractable Sidebar */}
      <InsanityPanel
        isOpen={openSidebar === 'insanity'}
        showToggle={openSidebar !== 'inventory' && openSidebar !== 'rituals'}
        onToggle={toggleInsanityPanel}
        insanities={character.insanities}
        onInsanityAdd={handleAddInsanity}
        onInsanityRemove={handleRemoveInsanity}
        onInsanityUpdate={handleUpdateInsanity}
        onInsanityInvoke={handleInvokeInsanity}
        sanityDie={character.sanityDie ?? 6}
        onSanityDieChange={handleSanityDieChange}
        pavorDie={pavorDie}
        onActivatePavor={() => {
          handleActivatePavor('insanidade');
          setOpenSidebar(null);
        }}
        onEndPavor={() => {
          handleEndPavor();
          setOpenSidebar(null);
        }}
        pavorSource={character.pavor?.source ?? 'insanidade'}
      />

      <RitualsPanel
        isOpen={openSidebar === 'rituals'}
        showToggle={openSidebar !== 'inventory' && openSidebar !== 'insanity'}
        onToggle={toggleRitualsPanel}
        rituals={character.rituals}
        onAddRitual={handleAddRitual}
        onUpdateRitual={handleUpdateRitual}
        onSetRitualVersion={handleSetRitualVersion}
        onRemoveRitual={handleRemoveRitual}
        onConjureRitual={handleStartConjuration}
        activeConjuration={pokerConjureState}
        suspendedConjurations={suspendedConjurations}
        onResumeConjuration={handleResumeConjuration}
        onForceShowdown={handleForceShowdown}
        onCancelConjuration={handleCancelConjuration}
        onReleaseRitual={handleReleaseRitual}
        lastConjuredEffect={lastConjuredEffect}
        onClearLastEffect={() => setLastConjuredEffect(null)}
      />

      {isConjurationOverlayOpen && pokerConjureState && (
        <ConjurationOverlay
          state={pokerConjureState as any}
          setState={setPokerConjureState as any}
          ritualName={
            character.rituals.find(r => r.id === pokerConjureState.ritualId)
              ?.versions[character.rituals.find(r => r.id === pokerConjureState.ritualId)?.activeVersion || 0]?.name || 'Ritual'
          }
          ritualCircle={
            character.rituals.find(r => r.id === pokerConjureState.ritualId)
              ?.versions[character.rituals.find(r => r.id === pokerConjureState.ritualId)?.activeVersion || 0]?.circle || '1'
          }
          ritualType={
            (character.rituals.find(r => r.id === pokerConjureState.ritualId)
              ?.versions[character.rituals.find(r => r.id === pokerConjureState.ritualId)?.activeVersion || 0]?.type || 'suporte') as any
          }
          isRetained={
            character.rituals.find(r => r.id === pokerConjureState.ritualId)
              ?.versions[character.rituals.find(r => r.id === pokerConjureState.ritualId)?.activeVersion || 0]?.retained || false
          }
          ocultismoDie={
            character.pericias.find(p => p.name.toLowerCase() === 'ocultismo')?.training || 6
          }
          mental={getAttributeStep(character.attributes.mental)}
          emocao={getAttributeStep(character.attributes.emoção)}
          defensiveCharges={character.evasion.defensiveCharges}
          onConsumeDefensiveCharge={() => {
            setCharacter(prev => ({
              ...prev,
              evasion: {
                ...prev.evasion,
                defensiveCharges: spendDefensiveCharge(prev.evasion.defensiveCharges)
              }
            }));
          }}
          getRollConfig={(attr) => {
            const attributeValue = getEffectiveAttributeValue(attr);
            const pericia = character.pericias.find(p => p.name.toLowerCase() === 'ocultismo');
            const baseTrainingDie = pericia?.isGeneric ? 4 : (pericia?.training ?? 6);
            const trainingDie = baseTrainingDie;
            return {
              attributeValue,
              trainingDie,
              wasSwapped: false,
              realAttribute: attr
            };
          }}
          onClose={() => setIsConjurationOverlayOpen(false)}
          onConclude={handleCancelConjuration}
          onSuspend={handleSuspendConjuration}
        />
      )}
    </div>
  );
}
