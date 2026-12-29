// Catálogo de itens da ficha: o que aparece no "Catálogo" do inventário, por categoria.
// Cada item tem uma arte de recorte de papel em public/itens/<categoria>/<id>.webp, gerada
// por `pnpm itens:arte` a partir de assets/itens/<categoria>/<id>.png (ver docs/itens.md).
//
// Por enquanto os itens só têm nome, arte, descrição e tamanho no grid. Armas e proteções
// trazem os valores da regra (armas e pontos de armadura); os demais efeitos ainda não existem.
import type { ArmorStats } from '@/utils/armor';
import type { WeaponGroup, WeaponRange, WeaponReach, WeaponTraitId } from './weapons';

export type ItemCategory =
  | 'armas'
  | 'protecao'
  | 'vestimentas'
  | 'ferramentas'
  | 'medicina'
  | 'ocultismo'
  | 'comunicacao'
  | 'arremessaveis'
  | 'itens-chave'
  | 'extras'
  | 'diversos'
  | 'mochilas';

/** Ordem das abas do catálogo. */
export const ITEM_CATEGORIES: Array<{ id: ItemCategory; label: string }> = [
  { id: 'armas', label: 'Armas' },
  { id: 'protecao', label: 'Proteção' },
  { id: 'vestimentas', label: 'Vestimentas' },
  { id: 'ferramentas', label: 'Ferramentas' },
  { id: 'medicina', label: 'Medicina' },
  { id: 'ocultismo', label: 'Ocultismo' },
  { id: 'comunicacao', label: 'Comunicação' },
  { id: 'arremessaveis', label: 'Arremessáveis' },
  { id: 'itens-chave', label: 'Itens-chave' },
  { id: 'diversos', label: 'Diversos' },
  { id: 'extras', label: 'Extras' },
  { id: 'mochilas', label: 'Mochilas' },
];

export interface CatalogWeaponStats {
  group: WeaponGroup;
  range: WeaponRange;
  reach?: WeaponReach;
  firearm?: boolean;
  baseCost: number;
  damageBonus: number;
  traits: WeaponTraitId[];
}

export interface CatalogItem {
  /** Igual ao nome do arquivo da arte (sem extensão). Único dentro do catálogo. */
  id: string;
  name: string;
  category: ItemCategory;
  description: string;
  /** Forma no grid: uma linha por string, '#' ocupa a célula, '.' fica vazia. */
  shape: string[];
  /** Arma: vira uma arma da ficha (com traços) ao entrar no inventário. */
  weapon?: CatalogWeaponStats;
  /** Munição: representa o Dado de Munição na mochila (utils/ammo). */
  ammo?: boolean;
  /** Proteção: pontos de armadura quando equipada no slot da sua parte (utils/armor). */
  armor?: ArmorStats;
  /** Só visual: o recorte aparece maior no catálogo (armas compridas). */
  large?: boolean;
  /** Só visual: tamanho da arte na mochila livre em relação ao padrão 2×2 (armas compridas, galão…). */
  freeScale?: number;
  /** Fora do catálogo por enquanto (a arte e os dados ficam; fichas que já têm o item continuam iguais). */
  hidden?: boolean;
  /** Só visual: o recorte aparece menor no catálogo e encaixa ao lado das armas compridas (munição). */
  small?: boolean;
  /** Mochila: troca a mochila principal em vez de entrar no grid. */
  container?: 'mochila_simples' | 'mochila_tatica' | 'mala';
}

const item = (
  category: ItemCategory,
  id: string,
  name: string,
  shape: string[],
  description: string,
  extra: Partial<CatalogItem> = {},
): CatalogItem => ({ id, name, category, description, shape, ...extra });

const melee = (group: WeaponGroup, baseCost: number, damageBonus: number, traits: WeaponTraitId[] = []): CatalogWeaponStats => ({
  group,
  range: 'melee',
  baseCost,
  damageBonus,
  traits,
});
const firearm = (group: WeaponGroup, baseCost: number, damageBonus: number, reach: WeaponReach, traits: WeaponTraitId[]): CatalogWeaponStats => ({
  group,
  range: 'ranged',
  reach,
  firearm: true,
  baseCost,
  damageBonus,
  traits: [...traits, 'requer_municao'],
});
/** À distância sem ser de fogo (arco, besta): requer munição, mas não aceita mira telescópica. */
const ranged = (group: WeaponGroup, baseCost: number, damageBonus: number, reach: WeaponReach, traits: WeaponTraitId[]): CatalogWeaponStats => ({
  group,
  range: 'ranged',
  reach,
  baseCost,
  damageBonus,
  traits: [...traits, 'requer_municao'],
});

/** Por enquanto todo item ocupa 2×2 no grid (pedido do autor, 2026-12-12). */
const SIZE = ['##', '##'];

export const ITEM_CATALOG: CatalogItem[] = [
  // armas
  item('armas', 'machado', 'Machado', SIZE, 'Cabo curto enrolado em fita. Corta lenha e o que mais precisar.', { weapon: melee('simples', 1, 1, ['arremessavel']), freeScale: 1.3 }),
  item('armas', 'sabre', 'Sabre', SIZE, 'Lâmina longa e curva, de outro século.', { weapon: melee('marcial', 2, 2) }),
  item('armas', 'pistola', 'Pistola', SIZE, 'Pistola compacta de serviço.', { weapon: firearm('simples', 1, 2, 'curto', []) }),
  item('armas', 'pistola-automatica', 'Pistola automática', SIZE, 'Pistola pesada com cano longo.', { weapon: firearm('simples', 1, 2, 'curto', []) }),
  item('armas', 'rifle-antigo', 'Rifle antigo', SIZE, 'Rifle de ferrolho, pesado e confiável.', { weapon: firearm('simples', 2, 3, 'medio', ['grande']) }),
  // valores da tabela do livro (06-equipamento): Faca, Sniper, Metralhadora, Espingarda, Arco longo
  item('armas', 'faca-tatica', 'Faca tática', SIZE, 'Lâmina serrilhada de sobrevivência, cabo amarelo.', { weapon: melee('simples', 0, 0, ['discreto']) }),
  item('armas', 'rifle-de-precisao', 'Rifle de precisão', SIZE, 'Rifle com luneta e coronha enfaixada.', { weapon: firearm('marcial', 3, 3, 'longo', ['mira_fatal']), large: true, freeScale: 1.7 }),
  item('armas', 'fuzil-de-assalto', 'Fuzil de assalto', SIZE, 'Fuzil automático com carregador curvo.', { weapon: firearm('marcial', 3, 3, 'medio', ['automatica']), large: true, freeScale: 1.6 }),
  item('armas', 'espingarda', 'Espingarda', SIZE, 'Espingarda de bomba, cano serrado.', { weapon: firearm('marcial', 2, 2, 'curto', ['explosivo']), large: true, hidden: true }),
  item('armas', 'arco', 'Arco', SIZE, 'Arco de madeira amarrado com corda e uma pena.', { weapon: ranged('marcial', 1, 1, 'curto', ['discreto']), freeScale: 1.55 }),
  item('armas', 'caixa-de-municao', 'Caixa de munição', SIZE, 'Um pacote de munição.', { small: true, ammo: true }),
  item('armas', 'projetil', 'Projétil', SIZE, 'Uma bala solta.', { small: true, ammo: true }),

  // proteção: a aba fica vazia (e some); colete e roupas resistentes ficam em vestimentas, com `armor`

  // vestimentas
  item('vestimentas', 'colete-balistico', 'Colete balístico', SIZE, 'Colete de placas por baixo da roupa.', { armor: { part: 'corpo', points: 2, traits: ['barulhenta'] } }),
  item('vestimentas', 'jaqueta-de-couro', 'Jaqueta de couro', SIZE, 'Couro gasto, zíper pesado.', { armor: { part: 'corpo', points: 1, traits: [] } }),
  item('vestimentas', 'casaco-de-couro', 'Casaco de couro', SIZE, 'Casaco comprido para o frio.', { armor: { part: 'corpo', points: 1, traits: [] } }),
  item('vestimentas', 'jaqueta-surrada', 'Jaqueta surrada', SIZE, 'Já viu dias melhores.'),
  item('vestimentas', 'gorro-de-pele', 'Gorro de pele', SIZE, 'Abas para as orelhas.'),
  item('vestimentas', 'tenis', 'Tênis', SIZE, 'Par de tênis de cano alto.'),

  // ferramentas
  item('ferramentas', 'lanterna', 'Lanterna', SIZE, 'Lanterna de mão com alça.'),
  item('ferramentas', 'pe-de-cabra', 'Pé de cabra', SIZE, 'Abre portas, caixas e cabeças.', { freeScale: 1.3 }),
  item('ferramentas', 'corta-correntes', 'Corta-correntes', SIZE, 'Alicate de corte para correntes e cadeados.'),
  item('ferramentas', 'kit-de-ferramentas', 'Kit de ferramentas', SIZE, 'Chaves, alicates e chaves de fenda num estojo.'),
  item('ferramentas', 'camera-fotografica', 'Câmera fotográfica', SIZE, 'Câmera de filme com alça.'),
  item('ferramentas', 'galao-de-combustivel', 'Galão de combustível', SIZE, 'Galão de metal, cheio.', { freeScale: 1.25 }),
  item('ferramentas', 'gazua', 'Gazua', SIZE, 'Gancho fino para abrir fechaduras sem a chave.'),
  item('ferramentas', 'cracha', 'Crachá', SIZE, 'Identificação com foto.'),

  // medicina
  item('medicina', 'kit-medico', 'Kit médico', SIZE, 'Bandagens, antisséptico e o básico para estancar.'),
  item('medicina', 'seringa', 'Seringa', SIZE, 'Seringa com um líquido azul.'),
  item('medicina', 'caixa-de-capsulas', 'Caixa de cápsulas', SIZE, 'Cápsulas azuis numa caixa amassada.'),
  item('medicina', 'cartela-de-comprimidos', 'Cartela de comprimidos', SIZE, 'Cartela meio vazia.'),
  item('medicina', 'frasco-de-comprimidos', 'Frasco de comprimidos', SIZE, 'Frasco laranja com tampa de pressão.'),
  item('medicina', 'pomada', 'Pomada', SIZE, 'Pote de pomada.'),
  item('medicina', 'tubo-de-vitaminas', 'Tubo de vitaminas', SIZE, 'Tubo de pastilhas efervescentes.'),

  // ocultismo
  item('ocultismo', 'apito-de-caveira', 'Apito de caveira', SIZE, 'Apito em forma de crânio. O som não é deste mundo.'),
  item('ocultismo', 'esfera-escura', 'Esfera escura', SIZE, 'Uma esfera que parece se mexer por dentro.'),
  item('ocultismo', 'medalha-solar', 'Medalha solar', SIZE, 'Medalha dourada em forma de sol.'),
  item('ocultismo', 'pingente-de-bico', 'Pingente de bico', SIZE, 'Um bico de metal furado num cordão.'),

  // comunicação
  item('comunicacao', 'radio-transmissor', 'Rádio transmissor', SIZE, 'Caixa de rádio para longas distâncias.'),
  item('comunicacao', 'radio-de-campanha', 'Rádio de campanha', SIZE, 'Rádio portátil com antena.'),
  item('comunicacao', 'transceptor-de-manivela', 'Transceptor de manivela', SIZE, 'Funciona sem bateria, na manivela.'),
  item('comunicacao', 'headset', 'Headset', SIZE, 'Fone com microfone.'),
  item('comunicacao', 'fones-de-ouvido', 'Fones de ouvido', SIZE, 'Fones grandes com fio enrolado.'),

  // arremessáveis
  item('arremessaveis', 'bomba-improvisada', 'Bomba improvisada', SIZE, 'Fios, um visor e muita fita.'),
  item('arremessaveis', 'garrafa-de-bebida', 'Granada de fumaça', SIZE, 'Garrafa que solta fumaça densa ao quebrar.'),
  item('arremessaveis', 'frasco-ambar', 'Incendiária', SIZE, 'Frasco âmbar com líquido inflamável e pavio.'),
  item('arremessaveis', 'lata-de-aerossol', 'Lata de aerossol', SIZE, 'Lata pressurizada com bico.'),

  // itens-chave
  item('itens-chave', 'chave', 'Chave', SIZE, 'Uma chave sem identificação.'),
  item('itens-chave', 'mapa', 'Mapa', SIZE, 'Mapa dobrado da cidade.'),
  item('itens-chave', 'bilhete', 'Bilhete', SIZE, 'Um bilhete escrito à mão.'),
  item('itens-chave', 'cartao-de-acesso', 'Cartão de acesso', SIZE, 'Cartão magnético com foto. Abre a porta certa.'),

  // diversos
  item('diversos', 'prancheta', 'Prancheta', SIZE, 'Papéis presos e uma caneta.'),
  item('extras', 'disco', 'Disco', SIZE, 'Um disco numa caixa de plástico.'),
  item('extras', 'maco-de-cigarros', 'Maço de cigarros', SIZE, 'Ainda tem alguns.'),
  item('extras', 'sanduiche', 'Sanduíche', SIZE, 'Presunto e queijo.'),

  // mochilas
  item('mochilas', 'mochila-simples', 'Mochila simples', SIZE, 'Mochila de lona. Inventário com 4 linhas.', { container: 'mochila_simples' }),
  item('mochilas', 'mochila-tatica', 'Mochila tática', SIZE, 'Cheia de alças e bolsos. Inventário com 6 linhas.', { container: 'mochila_tatica' }),
  item('mochilas', 'mala-cargueira', 'Mala cargueira', SIZE, 'Bolsa grande de viagem. Inventário com 8 linhas.', { container: 'mala' }),
];

/** Caminho servido da arte do item. */
export const itemArt = (item: Pick<CatalogItem, 'category' | 'id'>) => `/itens/${item.category}/${item.id}.webp`;

/** '#'/'.' → matriz de células do grid. */
export const parseItemShape = (shape: string[]): boolean[][] => shape.map((row) => row.split('').map((c) => c === '#'));

export const findCatalogItem = (id?: string) => ITEM_CATALOG.find((i) => i.id === id);
