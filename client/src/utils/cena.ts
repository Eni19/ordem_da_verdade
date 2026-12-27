// Cenas: o botão "Nova cena" da ficha escolhe um dos quatro tipos. Têm mecânica própria a
// furtividade (aqui) e a perseguição (utils/perseguicao); as outras apenas marcam a cena. Regra do autor em
// docs/regras/engenharia-reversa/15-furtividade.md.
//
// Furtividade: o teste de esconderijo não é somado; cada dado rolado vira um dado de esconderijo
// com o seu valor. Quando os perseguidores acertam um valor, o jogador toca nele, confirma, e todos os dados
// iguais saem. Sem dados, o personagem está descoberto. A cena fica na ficha no campo `cena`
// (vai para a coluna `extra` do banco).

import { criarFuga, normalizeFuga, type Fuga } from './perseguicao';

export type CenaTipo = 'investigacao' | 'combate' | 'furtividade' | 'perseguicao';

/** `some`: o que se perde ao encerrar; quando existe, encerrar pede confirmação. */
export const CENAS: Array<{ tipo: CenaTipo; nome: string; legenda: string; some?: string }> = [
  { tipo: 'investigacao', nome: 'Investigação', legenda: 'procurar pistas' },
  { tipo: 'combate', nome: 'Combate', legenda: 'enfrentar a ameaça' },
  { tipo: 'furtividade', nome: 'Furtividade', legenda: 'passar sem ser visto', some: 'os dados de esconderijo somem' },
  { tipo: 'perseguicao', nome: 'Perseguição', legenda: 'fugir ou alcançar', some: 'o fôlego e os pontos de avanço somem' },
];

export const cenaNome = (tipo: CenaTipo): string => CENAS.find((c) => c.tipo === tipo)!.nome;

export interface DadoRolado {
  valor: number;
  faces: number;
}

export interface DadoEsconderijo extends DadoRolado {
  id: string;
}

/** Resultado de um teste da ficha (DiceRoller). Chega de novo, com o mesmo id, se um dado for rerrolado. */
export interface ResultadoTeste {
  id: number;
  /** Teste de arma: não serve de esconderijo. */
  arma: boolean;
  /** Dados do teste; os anulados pelo Pavor vêm com valor 0. */
  dados: DadoRolado[];
  total: number;
  /** Valor do Dado de Pavor, se foi abraçado (soma ao teste e conta na RA). */
  pavorAbracado?: number;
  /** Dados que somam só na RA (Ímpeto controlado aprimorado): ficam fora de `dados` e do total. */
  bonusRa?: number;
  critico: boolean;
}

export interface Cena {
  /** Momento em que começou: só testes rolados depois valem para ela. */
  id: number;
  tipo: CenaTipo;
  dados: DadoEsconderijo[];
  /** Teste de esconderijo: ausente = falta rolar; 0 = valendo, não muda mais com rerrolagens. */
  testeId?: number;
  /** Só na perseguição. */
  fuga?: Fuga;
}

/** Ações com teste. A dificuldade é da mesa: a ficha rola e o jogador diz se deu certo. */
export type AcaoTestada = 'esconder' | 'distrair';

export const DADOS_ESCONDERIJO_MAX = 12;
const FACES = [4, 6, 8, 10, 12, 20];

/** `fisico`: dado do atributo Físico, que dá o fôlego da perseguição. */
export const criarCena = (tipo: CenaTipo, id: number, fisico = 4): Cena => ({
  id,
  tipo,
  dados: [],
  ...(tipo === 'perseguicao' ? { fuga: criarFuga(fisico) } : {}),
});

export const faltaTeste = (cena: Cena): boolean => cena.testeId === undefined;
export const descoberto = (cena: Cena): boolean => !faltaTeste(cena) && cena.dados.length === 0;

/** Dados que podem virar esconderijo: os anulados pelo Pavor não contam. */
export const dadosValidos = (resultado: ResultadoTeste): DadoRolado[] => resultado.dados.filter((d) => d.valor > 0);

/** Crítico no teste inicial: um dado a mais, do mesmo tipo do maior dado do teste. */
export const facesDoCritico = (resultado: ResultadoTeste): number => Math.max(...resultado.dados.map((d) => d.faces));

/**
 * O teste de esconderijo vira dados separados. Se o mesmo teste mudar (um dado rerrolado) antes
 * de o esconderijo ser usado, os dados acompanham. `extra` é o valor do dado do crítico.
 */
export function receberTesteInicial(cena: Cena, resultado: ResultadoTeste, extra: number): Cena {
  if (cena.tipo !== 'furtividade' || resultado.arma || resultado.id <= cena.id) return cena;
  if (!faltaTeste(cena) && cena.testeId !== resultado.id) return cena;
  const dados: DadoEsconderijo[] = dadosValidos(resultado).map((d, i) => ({ ...d, id: `${resultado.id}-${i}` }));
  if (resultado.critico) {
    const id = `${resultado.id}-critico`;
    dados.push(cena.dados.find((d) => d.id === id) ?? { id, valor: extra, faces: facesDoCritico(resultado) });
  }
  return { ...cena, testeId: resultado.id, dados: dados.slice(0, DADOS_ESCONDERIJO_MAX) };
}

/** Os perseguidores acertaram este valor: saem todos os dados iguais. */
export const limparValor = (cena: Cena, valor: number): Cena => ({
  ...cena,
  testeId: 0,
  dados: cena.dados.filter((d) => d.valor !== valor),
});

/** Perde um dado escolhido (ação chamativa, chamar atenção). */
export const descartarDado = (cena: Cena, id: string): Cena => ({
  ...cena,
  testeId: 0,
  dados: cena.dados.filter((d) => d.id !== id),
});

export const ganharDado = (cena: Cena, dado: DadoRolado, id: string): Cena =>
  cena.dados.length >= DADOS_ESCONDERIJO_MAX
    ? cena
    : { ...cena, testeId: 0, dados: [...cena.dados, { id, valor: dado.valor, faces: dado.faces }] };

/** Chamar atenção custa dois dados: um vai para o aliado, outro é descartado. */
export const podeChamarAtencao = (cena: Cena): boolean => cena.dados.length >= 2;

/** Lê a cena salva na ficha; qualquer coisa estranha vira "sem cena". */
export function normalizeCena(raw: unknown): Cena | null {
  const c = raw as Partial<Cena> | null | undefined;
  if (!c || typeof c !== 'object' || !CENAS.some((x) => x.tipo === c.tipo)) return null;
  const inteiro = (v: unknown) => Math.max(0, Math.floor(Number(v)) || 0);
  const dados = (Array.isArray(c.dados) ? c.dados : [])
    .filter((d) => d && FACES.includes(Number(d.faces)) && Number(d.valor) >= 1 && Number(d.valor) <= Number(d.faces))
    .slice(0, DADOS_ESCONDERIJO_MAX)
    .map((d, i) => ({ id: String(d.id ?? `dado-${i}`), valor: Math.floor(Number(d.valor)), faces: Number(d.faces) }));
  return {
    id: inteiro(c.id),
    tipo: c.tipo!,
    dados,
    ...(c.testeId === undefined || c.testeId === null ? {} : { testeId: 0 }),
    ...(c.tipo === 'perseguicao' ? { fuga: normalizeFuga(c.fuga) } : {}),
  };
}
