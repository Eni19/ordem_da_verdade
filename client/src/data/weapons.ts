/**
 * Tabelas de armas e traços (docs/regras/engenharia-reversa/06 e 07).
 * Só dados; as contas ficam em utils/weapons.ts.
 */

export type WeaponGroup = 'simples' | 'marcial';
export type WeaponRange = 'melee' | 'ranged';
export type WeaponReach = 'curto' | 'medio' | 'longo';

export type WeaponTraitId =
  | 'arremessavel'
  | 'arrombador'
  | 'automatica'
  | 'carregado'
  | 'discreto'
  | 'explosivo'
  | 'grande'
  | 'mira_fatal'
  | 'requer_municao'
  | 'trespassante';

export type WeaponSpecialTraitId =
  | 'afiada'
  | 'cruel'
  | 'certeira'
  | 'precisa'
  | 'ameacadora'
  | 'leve'
  | 'tatica'
  | 'mira_telescopica'
  | 'municao_extra';

export interface TraitInfo {
  name: string;
  description: string;
}

export const WEAPON_REACH_LABELS: Record<WeaponReach, string> = {
  curto: 'Curto',
  medio: 'Médio',
  longo: 'Longo',
};

export const WEAPON_REACH_DESCRIPTIONS: Record<WeaponReach, string> = {
  curto: 'Ataca na mesma zona.',
  medio: 'Ataca com até uma zona de distância.',
  longo: 'Ataca qualquer zona da área de combate.',
};

export const WEAPON_TRAITS: Record<WeaponTraitId, TraitInfo> = {
  arremessavel: { name: 'Arremessável', description: 'Pode ser arremessada em alcance curto.' },
  arrombador: { name: 'Arrombador', description: 'Dois aumentos de passo nos testes de arrombar com a arma.' },
  automatica: {
    name: 'Automática',
    description: 'Ao atirar, pode fazer uma rajada: dois testes de ataque, e o dano soma a RB em vez da RA.',
  },
  carregado: { name: 'Carregado', description: 'Um aumento de passo no primeiro ataque da cena.' },
  discreto: { name: 'Discreto', description: 'Um aumento de passo para esconder a arma e para atacar de forma furtiva.' },
  explosivo: {
    name: 'Explosivo',
    description: 'Cada dado do teste que sair no valor máximo rola mais um dado do mesmo tamanho como dano bônus.',
  },
  grande: {
    name: 'Grande',
    description: 'Usa as duas mãos e conta como dois itens no peso. Dois passos a menos para escondê-la.',
  },
  mira_fatal: { name: 'Mira fatal', description: 'Ao mirar, o dado bônus de mira vira um d12.' },
  requer_municao: { name: 'Requer munição', description: 'Precisa de um pacote de munição (Dado de Munição).' },
  trespassante: {
    name: 'Trespassante',
    description: 'Acerto crítico ou alvo reduzido a 0 PV dá um ataque extra.',
  },
};

export const WEAPON_TRAIT_IDS = Object.keys(WEAPON_TRAITS) as WeaponTraitId[];

export const WEAPON_SPECIAL_TRAITS: Record<WeaponSpecialTraitId, TraitInfo> = {
  afiada: { name: 'Afiada', description: '+1 no bônus de dano.' },
  cruel: { name: 'Cruel', description: 'O bônus de Afiada passa a ser +2. Requer Afiada.' },
  certeira: { name: 'Certeira', description: '+1 na rolagem de ataque.' },
  precisa: { name: 'Precisa', description: 'O bônus de Certeira passa a ser +2. Requer Certeira.' },
  ameacadora: {
    name: 'Ameaçadora',
    description: 'Crítico mais fácil: o Dado de Presságio também crita no 19.',
  },
  leve: { name: 'Leve', description: 'Só em armas Grandes: conta como um único item no peso.' },
  tatica: { name: 'Tática', description: 'Não perde passo de ataque ao sacar e atacar na mesma rodada.' },
  mira_telescopica: { name: 'Mira telescópica', description: 'Só em armas de fogo: o alcance sobe um passo.' },
  municao_extra: {
    name: 'Munição extra',
    description: 'O Dado de Munição começa um passo acima (máximo d12). Fica no pacote: não conta no limite de 3.',
  },
};

export const WEAPON_SPECIAL_TRAIT_IDS = Object.keys(WEAPON_SPECIAL_TRAITS) as WeaponSpecialTraitId[];

export interface WeaponCatalogEntry {
  id: string;
  name: string;
  group: WeaponGroup;
  range: WeaponRange;
  reach?: WeaponReach;
  firearm?: boolean;
  cost: number;
  damageBonus: number;
  traits: WeaponTraitId[];
}

const melee = (
  id: string,
  name: string,
  group: WeaponGroup,
  cost: number,
  damageBonus: number,
  traits: WeaponTraitId[] = [],
): WeaponCatalogEntry => ({ id, name, group, range: 'melee', cost, damageBonus, traits });

const ranged = (
  id: string,
  name: string,
  group: WeaponGroup,
  cost: number,
  damageBonus: number,
  reach: WeaponReach,
  traits: WeaponTraitId[],
  firearm = false,
): WeaponCatalogEntry => ({ id, name, group, range: 'ranged', reach, firearm, cost, damageBonus, traits });

/** As quatro tabelas do livro, na ordem em que aparecem. */
export const WEAPON_CATALOG: WeaponCatalogEntry[] = [
  melee('faca', 'Faca', 'simples', 0, 0, ['discreto']),
  melee('porrete', 'Porrete', 'simples', 1, 1),
  melee('machadinha', 'Machadinha', 'simples', 1, 1, ['arremessavel']),
  melee('lanca', 'Lança', 'simples', 2, 2, ['carregado', 'grande']),
  melee('pe-de-cabra', 'Pé de cabra', 'simples', 1, 1, ['arrombador']),
  melee('martelo', 'Martelo', 'marcial', 2, 3, ['grande']),
  melee('montante', 'Montante', 'marcial', 2, 3, ['grande']),
  melee('machado-de-guerra', 'Machado de guerra', 'marcial', 3, 3, ['grande', 'trespassante']),
  melee('espada-longa', 'Espada longa', 'marcial', 2, 2),
  ranged('besta', 'Besta', 'simples', 0, 0, 'curto', ['discreto', 'requer_municao']),
  ranged('funda', 'Funda', 'simples', 1, 1, 'curto', ['discreto', 'requer_municao']),
  ranged('arco-curto', 'Arco curto', 'simples', 1, 1, 'curto', ['discreto', 'requer_municao']),
  ranged('pistola', 'Pistola', 'simples', 1, 2, 'curto', ['requer_municao'], true),
  ranged('rifle-de-caca', 'Rifle de caça', 'simples', 2, 3, 'medio', ['grande', 'requer_municao'], true),
  ranged('arco-longo', 'Arco longo', 'marcial', 1, 1, 'curto', ['discreto', 'requer_municao']),
  ranged('espingarda', 'Espingarda', 'marcial', 2, 2, 'curto', ['explosivo', 'requer_municao'], true),
  ranged('metralhadora', 'Metralhadora', 'marcial', 3, 3, 'medio', ['automatica', 'requer_municao'], true),
  ranged('sniper', 'Sniper', 'marcial', 3, 3, 'longo', ['mira_fatal', 'requer_municao'], true),
];

export const WEAPON_GROUP_LABELS: Record<WeaponGroup, string> = { simples: 'Simples', marcial: 'Marcial' };
export const WEAPON_RANGE_LABELS: Record<WeaponRange, string> = { melee: 'Corpo a corpo', ranged: 'Distância' };
