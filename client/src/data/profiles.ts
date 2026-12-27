// Perfis psicológicos e suas habilidades.
// Fonte: "a engenharia reversa definitiva.md" (seção Perfis psicológicos), com o texto simplificado.
//
// Cada perfil tem uma habilidade de perfil (núcleo, com Base/Aprimorado/Máximo)
// e 8 habilidades que podem ser aprendidas com Treinamento (Base/Aprimorado).
//
// Cada nível traz o texto COMPLETO da habilidade naquele nível, nunca só o que ele acrescenta.
// Entre *asteriscos* fica o que mudou em relação ao nível anterior: a interface pinta esses
// trechos (components/TextoHabilidade) e `describeAbility` devolve o texto sem as marcas.
// `automation` descreve o que a ficha faz sozinha com a habilidade.

export type ProfileId = 'executor' | 'analista' | 'vigilante';
export type AbilityRank = 'base' | 'aprimorado' | 'maximo';

export interface ProfileAbility {
  id: string;
  profile: ProfileId;
  name: string;
  core?: boolean; // habilidade de perfil (recebida ao escolher o perfil)
  cost: string;
  /** Custo nos níveis em que ele muda. */
  custos?: Partial<Record<AbilityRank, string>>;
  base: string;
  aprimorado: string;
  maximo?: string; // só a habilidade de perfil tem Máximo
  automation?: string; // o que a ficha automatiza
}

export interface ProfileDefinition {
  id: ProfileId;
  name: string;
  motto: string;
  description: string;
  color: string;
  core: ProfileAbility;
  abilities: ProfileAbility[];
}

const executorCore: ProfileAbility = {
  id: 'executor.impeto',
  profile: 'executor',
  name: 'Ímpeto',
  core: true,
  cost: 'Espaços de ímpeto',
  base:
    'Você tem uma barra de ímpeto com 3 espaços. Sempre que falha em um teste, preenche 1 espaço. No fim da cena, a barra se esvazia.\n\nApague espaços para receber:\n−1: +1d4 em um teste.\n−3: +1 passo em um atributo até o fim da cena.\n−3: uma ação extra, em cenas de conflito.',
  aprimorado:
    'Você tem uma barra de ímpeto com *5 espaços*. Sempre que falha em um teste, preenche 1 espaço. No fim da cena, a barra se esvazia.\n\nApague espaços para receber:\n−1: +1d4 em um teste.\n*−2: +1d8 em um teste.*\n−3: +1 passo em um atributo até o fim da cena.\n−3: uma ação extra, em cenas de conflito.',
  maximo:
    'Você tem uma barra de ímpeto com *7 espaços*. Sempre que falha em um teste, preenche *2 espaços*. No fim da cena, a barra se esvazia.\n\nApague espaços para receber:\n−1: +1d4 em um teste.\n−2: +1d8 em um teste.\n−3: +1 passo em um atributo até o fim da cena.\n−3: uma ação extra, em cenas de conflito.',
  automation: 'Os gastos ficam no cérebro; depois de um teste, toque em "Falhou" para preencher.',
};

const analistaCore: ProfileAbility = {
  id: 'analista.analise',
  profile: 'analista',
  name: 'Análise',
  core: true,
  cost: '1 ação',
  base:
    'Gaste uma ação para receber 2 marcadores de análise. Você pode acumular até 4 e, no fim da cena, perde os que sobrarem.\n\nDepois de rolar um teste, gaste quantos marcadores quiser: cada um muda um dado em +1 ou −1, até o máximo do dado.',
  aprimorado:
    'Gaste uma ação para receber *3 marcadores* de análise. Você pode acumular até *6* e, no fim da cena, perde os que sobrarem.\n\nDepois de rolar um teste, gaste quantos marcadores quiser: cada um muda um dado em +1 ou −1, até o máximo do dado.',
  maximo:
    'Gaste uma ação para receber *4 marcadores* de análise. Você pode acumular até *8* e, no fim da cena, perde os que sobrarem.\n\nDepois de rolar um teste, gaste quantos marcadores quiser: cada um muda um dado em +1 ou −1, até o máximo do dado.',
  automation: 'Receba marcadores no cérebro e gaste nos botões −1/+1 embaixo de cada dado do teste.',
};

const vigilanteCore: ProfileAbility = {
  id: 'vigilante.prontidao',
  profile: 'vigilante',
  name: 'Prontidão',
  core: true,
  cost: '2 PD',
  base:
    'Uma vez por rodada, quando você ou outro ser em alcance curto faz um teste, gaste 2 PD para que um dos dados seja rolado de novo. Não vale para dados que deram 1.\n\nEm combate, você pode agir na sua fase ou em uma fase posterior, mesmo depois de as ações daquela fase já terem sido roladas.',
  aprimorado:
    'Uma vez por rodada, quando você ou outro ser em alcance curto faz um teste, gaste 2 PD para que *um ou mais dados, à sua escolha,* sejam rolados de novo. Não vale para dados que deram 1.\n\nEm combate, você pode agir na sua fase ou em uma fase posterior, mesmo depois de as ações daquela fase já terem sido roladas.',
  maximo:
    'Uma vez por rodada, quando você ou outro ser em alcance curto faz um teste, gaste 2 PD para que um ou mais dados, à sua escolha, sejam rolados de novo, *até os que deram 1*.\n\nEm combate, você pode agir na sua fase ou em uma fase posterior, mesmo depois de as ações daquela fase já terem sido roladas.',
  automation: 'No seu teste, use o botão "Prontidão" do resultado; no teste de outro, o do cérebro.',
};

const ability = (
  profile: ProfileId,
  slug: string,
  name: string,
  cost: string | { base: string; aprimorado: string },
  base: string,
  aprimorado: string,
  automation?: string,
): ProfileAbility => ({
  id: `${profile}.${slug}`,
  profile,
  name,
  ...(typeof cost === 'string' ? { cost } : { cost: cost.base, custos: { aprimorado: cost.aprimorado } }),
  base,
  aprimorado,
  automation,
});

export const PROFILES: Record<ProfileId, ProfileDefinition> = {
  executor: {
    id: 'executor',
    name: 'Executor',
    motto: 'Age primeiro, pensa depois',
    description:
      'Impulsivo, mas perseverante: tira força dos próprios fracassos e tenta de novo até conseguir.',
    color: '#f97316',
    core: executorCore,
    abilities: [
      ability('executor', 'carregar-impeto', 'Carregar ímpeto', { base: '2 PD', aprimorado: '2 ou 5 PD' },
        'Uma vez por rodada, gaste 2 PD para preencher 1 espaço de ímpeto.',
        'Uma vez por rodada, gaste 2 PD para preencher 1 espaço de ímpeto *ou 5 PD para preencher 2*.',
        'Botões "Carregar" no cérebro.'),
      ability('executor', 'estoico', 'Estóico', '—',
        'Você recebe +1d4 em testes de trauma. No primeiro teste de trauma de cada cena, recupera 6 PD.',
        'Você recebe *+1d6* em testes de trauma. No primeiro teste de trauma de cada cena, recupera *9 PD*.',
        'Antes do teste de trauma, toque em "Estóico" no cérebro: soma o dado e recupera os PD.'),
      ability('executor', 'forca-bruta', 'Força-bruta', { base: '—', aprimorado: '3 PD' },
        'Quando falha em um teste de examinar, você não perde PD.',
        'Quando falha em um teste de examinar, você não perde PD. *Em um desafio de acesso, pode gastar 3 PD para tentar de novo na mesma ação.*'),
      ability('executor', 'impeto-controlado', 'Ímpeto controlado', 'Espaços de ímpeto',
        'Você pode apagar espaços de ímpeto para somar dados bônus a um teste mesmo depois de rolar.',
        'Você pode apagar espaços de ímpeto para somar dados bônus a um teste mesmo depois de rolar. *Ao fazer isso, escolha se o bônus soma no total ou na RA do teste.*',
        'Os dados de ímpeto aparecem também no resultado do teste.'),
      ability('executor', 'impeto-fervilhante', 'Ímpeto fervilhante', '—',
        'No início de cada cena, você preenche 1 espaço de ímpeto.',
        'No início de cada cena, você preenche *2 espaços* de ímpeto.',
        'Aplicado sozinho ao começar uma nova cena.'),
      ability('executor', 'incansavel', 'Incansável', '5 PV',
        'Uma vez por cena de conflito, gaste 5 PV para receber uma ação extra.',
        '*Uma vez por rodada*, em cenas de conflito, gaste 5 PV para receber uma ação extra.',
        'Botão "Incansável" no cérebro.'),
      ability('executor', 'retaliacao', 'Retaliação', '—',
        'Uma vez por rodada, quando perde PV, você preenche 1 espaço de ímpeto.',
        'Uma vez por rodada, quando perde PV *ou PD*, você preenche 1 espaço de ímpeto.',
        'Preenche sozinho na primeira perda da rodada. Toque em "Nova rodada" para valer de novo.'),
      ability('executor', 'tenacidade', 'Tenacidade', '—',
        'Você recebe +1d4 em testes de lesão. Enquanto estiver morrendo, não fica inconsciente.',
        'Você recebe *+1d6* em testes de lesão *e ao rolar na tabela de lesões*. Enquanto estiver morrendo, não fica inconsciente.',
        'Antes do teste de lesão, toque em "Tenacidade" no cérebro para somar o dado.'),
    ],
  },
  analista: {
    id: 'analista',
    name: 'Analista',
    motto: 'Pensa antes de agir',
    description: 'Calmo e ponderado: pode demorar para agir, mas quando age é com precisão incrível.',
    color: '#38bdf8',
    core: analistaCore,
    abilities: [
      ability('analista', 'amor-pela-descoberta', 'Amor pela descoberta', '—',
        'Quando examina um ponto de interesse e recebe uma informação nova, você recupera 1 PD.',
        'Quando examina um ponto de interesse e recebe informações novas, você recupera *2 PD por informação*.',
        'Botão "Descoberta" no cérebro: um toque por informação.'),
      ability('analista', 'analise-instintiva', 'Análise instintiva', '—',
        'No início de cada cena, você recebe 2 marcadores de análise.',
        'No início de cada cena, você recebe 2 marcadores de análise. *Na primeira vez em cada cena que gastar marcadores, cada um muda o dado em até 2 pontos.*',
        'Os marcadores entram sozinhos ao começar uma nova cena.'),
      ability('analista', 'analise-rapida', 'Análise rápida', { base: '1 PD', aprimorado: '1 ou 3 PD' },
        'Uma vez por rodada, como ação livre, gaste 1 PD para receber 1 marcador de análise.',
        'Uma vez por rodada, como ação livre, gaste 1 PD para receber 1 marcador de análise *ou 3 PD para receber 2*.',
        'Botões "Rápida" no cérebro.'),
      ability('analista', 'leitura-de-combate', 'Leitura de combate', '—',
        'Em combate, sempre que gasta uma ação para se defender, você recebe 1 marcador de análise.',
        'Em combate, sempre que gasta uma ação para se defender, você recebe *2 marcadores* de análise.',
        'Botão "Defender-se" no cérebro.'),
      ability('analista', 'olhar-infalivel', 'Olhar infalível', { base: '2 PD', aprimorado: '—' },
        'Quando faz um teste para examinar, você pode gastar 2 PD para rolar de novo um dos dados.',
        'Quando faz um teste para examinar, você pode rolar de novo um dos dados *sem custo, uma vez por teste*.',
        'Depois do teste, toque no dado para rolar de novo. O custo do nível Base está no cérebro.'),
      ability('analista', 'ponto-fraco', 'Ponto fraco', '—',
        'Quando faz um ataque, você recebe 1 marcador de análise.',
        'Quando faz um ataque, você recebe *2 marcadores* de análise.',
        'Os marcadores entram sozinhos ao rolar o ataque de uma arma.'),
      ability('analista', 'prever-ataque', 'Prever ataque', 'Marcadores',
        'Quando sofre um ataque, você pode gastar marcadores de análise: cada um diminui um dado do atacante em 1 ponto. Isso pode baixar a RA e cancelar um acerto crítico.',
        'Quando sofre um ataque, você pode gastar marcadores de análise: cada um diminui um dado do atacante em *até 2 pontos*. Isso pode baixar a RA e cancelar um acerto crítico.'),
      ability('analista', 'racionalidade-inflexivel', 'Racionalidade inflexível', { base: '—', aprimorado: '2 PD' },
        'Você pode usar Mente no lugar de Emoção para calcular seus PD e como atributo base de Disciplina.',
        'Você pode usar Mente no lugar de Emoção para calcular seus PD e como atributo base de Disciplina. *Em qualquer teste, pode gastar 2 PD para trocar o atributo usado por Mente.*'),
    ],
  },
  vigilante: {
    id: 'vigilante',
    name: 'Vigilante',
    motto: 'Pronto pra agir, a qualquer momento',
    description: 'Atento e esperto: dificilmente é pego desprevenido e reage por instinto.',
    color: '#a3e635',
    core: vigilanteCore,
    abilities: [
      ability('vigilante', 'antecipacao-tatica', 'Antecipação tática', { base: '2 PD', aprimorado: '—' },
        'No início de um combate, gaste 2 PD para ganhar uma rodada em que age antes de todos os outros.',
        'No início de um combate, você ganha, *sem gastar PD*, uma rodada em que age antes de todos os outros.',
        'O custo do nível Base está no cérebro.'),
      ability('vigilante', 'aproveitar-brecha', 'Aproveitar brecha', '—',
        'Quando um ser erra um ataque contra você, ou quando você vence um teste oposto de ataque, recebe +1d6 nos testes contra esse ser na próxima rodada.',
        'Quando um ser erra um ataque contra você, ou quando você vence um teste oposto de ataque, recebe *+1d10* nos testes contra esse ser na próxima rodada.',
        'Botão "Brecha" no cérebro: soma o dado ao próximo teste.'),
      ability('vigilante', 'ecletico', 'Eclético', { base: '1 PD', aprimorado: '1 PD cada' },
        'Ao fazer um teste de perícia, gaste 1 PD para aumentar o dado da perícia em 1 passo, até o limite do seu patamar.',
        'Ao fazer um teste de perícia, gaste *quantos PD quiser: cada um aumenta* o dado da perícia em 1 passo, até o limite do seu patamar.',
        'Toque em "Eclético" no cérebro antes de rolar. PD que passar do limite volta.'),
      ability('vigilante', 'esquiva', 'Esquiva', 'Ação livre',
        'Uma vez por rodada, quando sofre um ataque, você pode fazer um teste de Acrobacia oposto ao ataque como ação livre. Se vencer, evita o ataque.',
        'Uma vez por rodada, quando sofre um ataque, você pode fazer um teste de Acrobacia oposto ao ataque como ação livre. *Nesse teste, recebe +1d6, como se tivesse gastado uma ação para se defender.* Se vencer, evita o ataque.',
        'O +1d6 do Aprimorado está no botão "Esquiva" do cérebro.'),
      ability('vigilante', 'guardiao', 'Guardião', '2 PD',
        'Você recebe +1 PV por patamar.\n\nUma vez por rodada, quando um aliado em alcance curto sofre um ataque, gaste 2 PD para se tornar o alvo.',
        'Você recebe *+3 PV* por patamar.\n\nUma vez por rodada, quando um aliado em alcance curto sofre um ataque, gaste 2 PD para se tornar o alvo.',
        'Botão "Guardião" no cérebro. Some os PV ao máximo à mão.'),
      ability('vigilante', 'interrupcao-estrategica', 'Interrupção estratégica', '2 PD',
        'Uma vez por cena, gaste 2 PD para agir durante a ação de um inimigo, antes que ela aconteça. Se você tornar a ação impossível, o inimigo a perde nesta rodada.',
        '*Uma vez por rodada*, gaste 2 PD para agir durante a ação de um inimigo, antes que ela aconteça. Se você tornar a ação impossível, o inimigo a perde nesta rodada.',
        'Botão "Interrupção" no cérebro.'),
      ability('vigilante', 'planejamento-defensivo', 'Planejamento defensivo', '—',
        'Em cada cena de conflito, você e seus aliados recebem +1d6 no primeiro teste de Vigor e no primeiro teste de Disciplina.',
        'Em cada cena de conflito, você e seus aliados recebem +1d6 no primeiro teste de Vigor, no primeiro teste de Disciplina *e no primeiro teste que fizerem, seja qual for*.',
        'Botão "Planejamento" no cérebro: soma o dado ao seu próximo teste.'),
      ability('vigilante', 'varredura-ampla', 'Varredura ampla', '—',
        'Quando investiga um ponto de interesse, escolha 2 perícias e receba as informações de todas elas.',
        'Quando investiga um ponto de interesse, escolha *3 perícias* e receba as informações de todas elas.'),
    ],
  },
};

export const PROFILE_IDS = Object.keys(PROFILES) as ProfileId[];

export const RANK_LABELS: Record<AbilityRank, string> = {
  base: 'Base',
  aprimorado: 'Aprimorado',
  maximo: 'Máximo',
};

const ALL_ABILITIES: ProfileAbility[] = PROFILE_IDS.flatMap((id) => [PROFILES[id].core, ...PROFILES[id].abilities]);

export function findProfileAbility(abilityId: string | undefined): ProfileAbility | undefined {
  return abilityId ? ALL_ABILITIES.find((a) => a.id === abilityId) : undefined;
}

export function isProfileId(value: unknown): value is ProfileId {
  return typeof value === 'string' && value in PROFILES;
}

/** Ranks disponíveis: a habilidade de perfil vai até Máximo; as demais até Aprimorado. */
export function availableRanks(ability: ProfileAbility): AbilityRank[] {
  return ability.maximo ? ['base', 'aprimorado', 'maximo'] : ['base', 'aprimorado'];
}

/** Custo da habilidade no nível. */
export const abilityCost = (ability: ProfileAbility, rank: AbilityRank): string => ability.custos?.[rank] ?? ability.cost;

export interface TrechoHabilidade {
  texto: string;
  /** Mudou em relação ao nível anterior. */
  novo: boolean;
}

/** Texto completo da habilidade no nível, em trechos, com o que mudou marcado. */
export function trechosHabilidade(ability: ProfileAbility, rank: AbilityRank): TrechoHabilidade[] {
  return (ability[rank] ?? ability.aprimorado)
    .split('*')
    .map((texto, i) => ({ texto, novo: i % 2 === 1 }))
    .filter((t) => t.texto);
}

/** Texto completo da habilidade no nível, sem marcas. */
export const describeAbility = (ability: ProfileAbility, rank: AbilityRank): string =>
  trechosHabilidade(ability, rank)
    .map((t) => t.texto)
    .join('');
