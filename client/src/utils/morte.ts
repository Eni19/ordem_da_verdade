// Mecânica das habilidades de Morte (texto em data/elementos/morte.ts; regra do autor em
// docs/regras/engenharia-reversa/10-habilidades-de-elemento.md). A Afinidade ainda não existe na ficha.
//
// Na ficha: campo `morte` (vai para `extra`). Guarda o que está em jogo; ter ou não cada poder vem
// de `nex.poderes`. A ficha não sabe quando a rodada vira: o jogador avisa, e tudo anda junto
// (passarRodadaMorte).

export const ADIAR_FACES = 4;

export interface Adiado {
  nome: string;
  /** Rodadas que faltam; no 0, acontece. */
  conta: number;
}

export interface Guardado {
  faces: number;
  valor: number;
  /** O teste de onde o dado saiu: nele o dado não volta. */
  teste: number;
}

export type AcaoSurto = 'descansar' | 'relaxar' | 'consertar' | 'exercitar' | 'ler' | 'outra';
export const ACOES_SURTO: Array<{ id: AcaoSurto; nome: string; texto: string; oculta?: boolean }> = [
  // `oculta`: fora da carta por enquanto (pedido do autor); o id continua valendo em ficha salva
  { id: 'descansar', nome: 'Descansar', texto: 'recupera PV igual ao seu nível' },
  { id: 'relaxar', nome: 'Relaxar', texto: 'recupera PD igual ao seu nível' },
  { id: 'consertar', nome: 'Consertar', texto: 'um item, ou 1 ponto de armadura' },
  { id: 'exercitar', nome: 'Exercitar', texto: '1d6 para um teste de Físico nesta missão' },
  { id: 'ler', nome: 'Ler', texto: '1d6 para um teste de Mental nesta missão', oculta: true },
  { id: 'outra', nome: 'Outra', texto: 'outra ação de interlúdio', oculta: true },
];

/** Dado que Exercitar e Ler deixam para um teste da missão. */
export const DADO_DO_SURTO = 6;

export interface MorteState {
  /** Escapar da morte: o que foi adiado. */
  adiado: Adiado | null;
  /** Escapar da morte: o uso desta cena já foi. */
  escapou: boolean;
  /** Potencial aprimorado. */
  guardado: Guardado | null;
  /** Potencial aprimorado: já trocou um dado nesta rodada; só guarda outro na próxima. */
  trocou: boolean;
  /** Surto temporal: a ação antecipada; o próximo interlúdio tem uma a menos. */
  surto: AcaoSurto | null;
  /** O d6 de Exercitar ou Ler, ainda por usar. */
  dadoDoSurto: 'Físico' | 'Mental' | null;
  /** Dilatação temporal: a tentativa a mais desta rodada já foi. */
  tentou: boolean;
}

export const createMorte = (): MorteState => ({
  adiado: null, escapou: false, guardado: null, trocou: false, surto: null, dadoDoSurto: null, tentou: false,
});

const inteiro = (v: unknown, min: number, max: number) => Math.max(min, Math.min(max, Math.floor(Number(v) || 0)));

export function normalizeMorte(raw: unknown): MorteState {
  if (typeof raw !== 'object' || raw === null) return createMorte();
  const r = raw as Record<string, any>;
  const faces = Number(r.guardado?.faces);
  return {
    adiado: r.adiado && typeof r.adiado === 'object'
      ? { nome: String(r.adiado.nome ?? ''), conta: inteiro(r.adiado.conta, 0, ADIAR_FACES) }
      : null,
    escapou: Boolean(r.escapou),
    guardado: [4, 6, 8, 10, 12, 20].includes(faces)
      ? { faces, valor: inteiro(r.guardado.valor, 1, faces), teste: Number(r.guardado.teste) || 0 }
      : null,
    trocou: Boolean(r.trocou),
    surto: ACOES_SURTO.find((a) => a.id === r.surto)?.id ?? null,
    dadoDoSurto: r.dadoDoSurto === 'Físico' || r.dadoDoSurto === 'Mental' ? r.dadoDoSurto : null,
    tentou: Boolean(r.tentou),
  };
}

/** Passou uma rodada: o adiado se aproxima, o dado guardado cresce, e o Potencial e a tentativa a mais voltam. */
export const passarRodadaMorte = (m: MorteState): MorteState => ({
  ...m,
  adiado: m.adiado && { ...m.adiado, conta: Math.max(0, m.adiado.conta - 1) },
  guardado: m.guardado && { ...m.guardado, valor: Math.min(m.guardado.faces, m.guardado.valor + 1) },
  trocou: false,
  tentou: false,
});

/**
 * A cena acabou: o dado guardado se perde e o uso de Escapar da morte volta. O que foi adiado
 * continua vindo, e o surto só se paga no interlúdio.
 */
export const fimDeCenaMorte = (m: MorteState): MorteState => ({
  ...createMorte(),
  adiado: m.adiado,
  surto: m.surto,
  dadoDoSurto: m.dadoDoSurto,
});

// ---------- Escapar da morte ----------

export const adiar = (m: MorteState, nome: string): MorteState =>
  m.escapou || m.adiado ? m : { ...m, escapou: true, adiado: { nome: nome.trim(), conta: ADIAR_FACES } };

// ---------- Potencial aprimorado ----------

/** Só o menor dado do teste pode ser guardado; no empate, o jogador escolhe entre os menores. */
export const menoresDados = <T extends { valor: number }>(dados: T[]): T[] => {
  const menor = Math.min(...dados.map((d) => d.valor));
  return dados.filter((d) => d.valor === menor);
};

export const guardarDado = (m: MorteState, dado: { faces: number; valor: number }, teste: number): MorteState =>
  m.guardado || m.trocou ? m : { ...m, guardado: { faces: dado.faces, valor: dado.valor, teste } };

/** O dado entrou num teste: gasta-se, e outro só na próxima rodada. */
export const usarGuardado = (m: MorteState): MorteState => (m.guardado ? { ...m, guardado: null, trocou: true } : m);

/** O dado guardado entra neste teste? Só em outro, e nunca no que o gerou. */
export const podeUsarGuardado = (m: MorteState, testeId: number | null): boolean =>
  !!m.guardado && testeId !== null && m.guardado.teste !== testeId;

// ---------- Surto temporal ----------

export const surtar = (m: MorteState, acao: AcaoSurto): MorteState => ({
  ...m,
  surto: acao,
  dadoDoSurto: acao === 'exercitar' ? 'Físico' : acao === 'ler' ? 'Mental' : m.dadoDoSurto,
});
