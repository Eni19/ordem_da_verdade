// Perfis psicológicos e suas habilidades.
// Fonte: "a engenharia reversa definitiva.md" (seção Perfis psicológicos).
//
// Cada perfil tem uma habilidade de perfil (núcleo, com Base/Aprimorado/Máximo)
// e 8 habilidades que podem ser aprendidas com Treinamento (Base/Aprimorado).
// `automation` descreve o que a ficha faz sozinha com a habilidade.

export type ProfileId = 'executor' | 'analista' | 'vigilante';
export type AbilityRank = 'base' | 'aprimorado' | 'maximo';

export interface ProfileAbility {
  id: string;
  profile: ProfileId;
  name: string;
  core?: boolean; // habilidade de perfil (recebida ao escolher o perfil)
  cost: string;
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
    'Você possui uma barra de ímpeto com 3 espaços. Sempre que falha em um teste, preenche 1 espaço. Apague espaços para: −1: +1d4 em um teste. −3: aumenta um atributo em um passo até o fim da cena. −3: em cenas de conflito, recebe uma ação extra. No fim da cena, a barra se esvazia.',
  aprimorado: 'A barra passa a ter 5 espaços. Você pode apagar 2 espaços para adicionar +1d8 em um teste.',
  maximo: 'A barra passa a ter 7 espaços. Você preenche 2 espaços ao falhar em um teste.',
  automation: 'Barra de ímpeto no painel do perfil; botão "Falhou" no resultado dos testes; dados de ímpeto entram no próximo teste.',
};

const analistaCore: ProfileAbility = {
  id: 'analista.analise',
  profile: 'analista',
  name: 'Análise',
  core: true,
  cost: '1 ação',
  base:
    'Gaste uma ação para receber 2 marcadores de análise. Ao fazer um teste, após rolar, gaste quantos marcadores quiser: cada um muda o resultado de um dado em +1 ou −1 (até o máximo do dado). Acumula até 4 marcadores; no fim da cena, perde os não usados.',
  aprimorado: 'Recebe 3 marcadores por ação e o máximo aumenta para 6.',
  maximo: 'Recebe 4 marcadores por ação e o máximo aumenta para 8.',
  automation: 'Marcadores no painel do perfil; botões −1/+1 nos dados do resultado gastam marcadores.',
};

const vigilanteCore: ProfileAbility = {
  id: 'vigilante.prontidao',
  profile: 'vigilante',
  name: 'Prontidão',
  core: true,
  cost: '2 PD',
  base:
    'Uma vez por rodada, quando você ou outro ser em alcance curto faz um teste, gaste 2 PD para rolar novamente (ou fazer o outro rolar novamente) um dos dados do teste cujo resultado não tenha sido 1. Em combates, pode agir na sua fase ou em fases posteriores, após qualquer ação daquela fase já ter sido rolada.',
  aprimorado: 'Você pode escolher um ou mais dados para rolar novamente.',
  maximo: 'Você pode rolar novamente dados com resultado 1.',
  automation: 'Botão "Prontidão" no resultado dos testes: cobra 2 PD e re-rola os dados escolhidos.',
};

const ability = (
  profile: ProfileId,
  slug: string,
  name: string,
  cost: string,
  base: string,
  aprimorado: string,
  automation?: string,
): ProfileAbility => ({ id: `${profile}.${slug}`, profile, name, cost, base, aprimorado, automation });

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
      ability('executor', 'carregar-impeto', 'Carregar ímpeto', '2 PD',
        'Uma vez por rodada, gaste 2 PD para preencher um espaço de ímpeto.',
        'Também pode gastar 5 PD para preencher dois espaços de uma vez.',
        'Botões "Carregar" no painel do perfil (descontam PD).'),
      ability('executor', 'estoico', 'Estóico', '—',
        'Recebe +1d4 em testes de trauma e, na primeira vez em cada cena que fizer um teste de trauma, recupera 6 PD.',
        'O bônus aumenta para +1d6 e a recuperação para 9 PD.'),
      ability('executor', 'forca-bruta', 'Força-bruta', '—',
        'Quando falha num teste de examinar, você não perde PD.',
        'Além do normal, em um desafio de acesso pode gastar 3 PD para tentar novamente na mesma ação.'),
      ability('executor', 'impeto-controlado', 'Ímpeto controlado', 'Espaços de ímpeto',
        'Pode apagar espaços de ímpeto para adicionar dados bônus depois de já ter rolado os dados de um teste.',
        'Se fizer isso, pode somar o bônus na RA do teste em vez do total.',
        'Botões de ímpeto aparecem também no resultado do teste, depois da rolagem.'),
      ability('executor', 'impeto-fervilhante', 'Ímpeto fervilhante', '—',
        'No início de cada cena, preenche um espaço da barra de ímpeto.',
        'Preenche dois espaços no início da cena.',
        'Aplicado sozinho no botão "Nova cena".'),
      ability('executor', 'incansavel', 'Incansável', '5 PV',
        'Uma vez por cena de conflito, gaste 5 PV para receber uma ação extra.',
        'Pode usar uma vez por rodada.'),
      ability('executor', 'retaliacao', 'Retaliação', '—',
        'Uma vez por rodada, quando perder PV, preenche um espaço de ímpeto.',
        'Também preenche um espaço quando perde PD.',
        'Preenche o ímpeto sozinho ao receber dano (e ao perder PD, se aprimorada). O limite de uma vez por rodada fica com você.'),
      ability('executor', 'tenacidade', 'Tenacidade', '—',
        'Recebe +1d4 em testes de lesão e não fica inconsciente enquanto estiver morrendo.',
        'O bônus aumenta para +1d6 e também vale ao rolar na tabela de lesões.'),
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
        'Quando examina um ponto de interesse e recebe uma nova informação, recupera 1 PD.',
        'Recupera 2 PD por informação.'),
      ability('analista', 'analise-instintiva', 'Análise instintiva', '—',
        'No início de cada cena, recebe 2 marcadores de análise.',
        'Na primeira vez em cada cena em que gastar marcadores, cada marcador muda o dado em até 2 pontos.',
        'Os 2 marcadores entram sozinhos no botão "Nova cena".'),
      ability('analista', 'analise-rapida', 'Análise rápida', '1 PD',
        'Uma vez por rodada, gaste 1 PD para receber um marcador de análise como ação livre.',
        'Também pode gastar 3 PD para receber dois marcadores de uma vez.',
        'Botões no painel do perfil (descontam PD).'),
      ability('analista', 'leitura-de-combate', 'Leitura de combate', '—',
        'Em combate, sempre que gastar uma ação para se defender, recebe um marcador de análise.',
        'Recebe dois marcadores ao usar a ação defender-se.'),
      ability('analista', 'olhar-infalivel', 'Olhar infalível', '2 PD',
        'Quando faz um teste para examinar, pode gastar 2 PD para rolar novamente um dos dados do teste.',
        'Pode rolar novamente um dado sem custo, mas apenas uma vez por teste.'),
      ability('analista', 'ponto-fraco', 'Ponto fraco', '—',
        'Quando faz um ataque, recebe um marcador de análise.',
        'Recebe 2 marcadores quando faz um ataque.',
        'Marcadores entram sozinhos ao rolar um ataque com arma.'),
      ability('analista', 'prever-ataque', 'Prever ataque', 'Marcadores',
        'Sempre que sofrer um ataque, pode gastar marcadores para reduzir o valor dos dados do atacante. Pode diminuir a RA e cancelar acertos críticos.',
        'Cada marcador gasto assim reduz o dado de ataque em até 2 pontos.'),
      ability('analista', 'racionalidade-inflexivel', 'Racionalidade inflexível', '—',
        'Pode usar Mente em vez de Emoção para calcular seus PD e como atributo base de Disciplina.',
        'Sempre que fizer um teste, pode gastar 2 PD para substituir o atributo usado por Mente.'),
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
      ability('vigilante', 'antecipacao-tatica', 'Antecipação tática', '2 PD',
        'No início de qualquer combate, pode gastar 2 PD para ganhar uma rodada em que age antes dos demais personagens e NPCs.',
        'Recebe a rodada extra automaticamente, sem gastar PD.'),
      ability('vigilante', 'aproveitar-brecha', 'Aproveitar brecha', '—',
        'Quando um ser errar um ataque contra você, ou se você vencer um teste oposto de ataque, recebe +1d6 em qualquer teste contra esse ser na próxima rodada.',
        'O dado de bônus se torna um d10.'),
      ability('vigilante', 'ecletico', 'Eclético', '1 PD',
        'Ao fazer um teste de perícia, pode gastar 1 PD para aumentar um passo do dado, sem superar o limite do seu patamar.',
        'Pode aprimorar uma perícia múltiplas vezes de uma vez só.'),
      ability('vigilante', 'esquiva', 'Esquiva', 'Ação livre',
        'Uma vez por rodada, quando sofre um ataque, pode fazer um teste de Acrobacia oposto ao ataque como ação livre. Se vencer, evita o ataque.',
        'Recebe +1d6 nesse teste, como se tivesse usado uma ação para defender-se.'),
      ability('vigilante', 'guardiao', 'Guardião', '2 PD',
        'Recebe +1 PV por patamar e, uma vez por rodada, quando um aliado em alcance curto sofre um ataque, pode gastar 2 PD para se tornar o alvo.',
        'O bônus de PV aumenta para 3 por patamar.'),
      ability('vigilante', 'interrupcao-estrategica', 'Interrupção estratégica', '2 PD',
        'Uma vez por cena, gaste 2 PD para agir durante a ação de um inimigo, antes dela ser efetuada. Se a interrupção impedir a ação, o alvo perde a ação na rodada.',
        'Pode usar uma vez por rodada.'),
      ability('vigilante', 'planejamento-defensivo', 'Planejamento defensivo', '—',
        'Você e seus aliados recebem +1d6 no primeiro teste de Vigor e de Disciplina de qualquer cena de conflito.',
        'Além disso, recebem +1d6 no primeiro teste de qualquer cena de conflito.'),
      ability('vigilante', 'varredura-ampla', 'Varredura ampla', '—',
        'Quando investiga um ponto de interesse, escolha duas perícias e receba as informações de ambas.',
        'Escolha 3 perícias e receba as informações das 3.'),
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

/** Texto do efeito acumulado até o rank atual (Base + Aprimorado + Máximo). */
export function describeAbility(ability: ProfileAbility, rank: AbilityRank): string {
  const parts = [ability.base];
  if (rank !== 'base') parts.push(`Aprimorado: ${ability.aprimorado}`);
  if (rank === 'maximo' && ability.maximo) parts.push(`Máximo: ${ability.maximo}`);
  return parts.join('\n\n');
}
