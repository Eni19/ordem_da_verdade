import { describe, expect, it } from 'vitest';
import {
  RELACAO_NOME_MAX,
  criarRelacao,
  efeitosDoGrau,
  grauInfo,
  invocarRelacao,
  liberarRelacao,
  mudarGrau,
  normalizeRelacoes,
  novaMissao,
  removerRelacao,
  renomearRelacao,
  rolarMotivar,
  tomarDadosPendentes,
  type Relacao,
} from './relacoes';

const ana = (extra: Partial<Relacao> = {}): Relacao => ({ id: 'a', nome: 'Ana', grau: 1, usada: false, ...extra });

describe('graus de relação', () => {
  it('cada grau tem o seu dado, um passo acima do anterior', () => {
    expect([1, 2, 3, 4].map((g) => grauInfo(g).dado)).toEqual([6, 8, 10, 12]);
    expect([1, 2, 3, 4].map((g) => grauInfo(g).nome)).toEqual(['Afinidade', 'Vínculo', 'Conexão', 'Devoção']);
  });

  it('os benefícios acumulam: motivar a partir do Vínculo, ação extra só na Devoção', () => {
    expect(efeitosDoGrau(1)).toEqual(['teste', 'ajudar']);
    expect(efeitosDoGrau(2)).toEqual(['teste', 'ajudar', 'motivar']);
    expect(efeitosDoGrau(3)).toEqual(['teste', 'ajudar', 'motivar']);
    expect(efeitosDoGrau(4)).toEqual(['teste', 'ajudar', 'motivar', 'acao-extra']);
  });

  it('motivar: 2d4 no Vínculo, 1d4 + 1d6 na Conexão, 2d6 na Devoção', () => {
    expect(grauInfo(2).motivar).toEqual([4, 4]);
    expect(grauInfo(3).motivar).toEqual([4, 6]);
    expect(grauInfo(4).motivar).toEqual([6, 6]);
    expect(rolarMotivar(1)).toBeNull();
    // random 0.999 → valor máximo de cada dado
    expect(rolarMotivar(3, () => 0.999)).toEqual({ dados: [{ sides: 4, value: 4 }, { sides: 6, value: 6 }], total: 10 });
    expect(rolarMotivar(2, () => 0)?.total).toBe(2);
  });
});

describe('lista de relações', () => {
  it('cria no primeiro grau, livre, com o nome limpo; nome vazio não cria', () => {
    expect(criarRelacao('  Ana  ', 'a')).toEqual(ana());
    expect(criarRelacao('   ', 'a')).toBeNull();
    expect(criarRelacao('x'.repeat(RELACAO_NOME_MAX + 10), 'a')?.nome).toHaveLength(RELACAO_NOME_MAX);
  });

  it('o grau sobe e desce só entre Afinidade e Devoção', () => {
    let lista = [ana()];
    lista = mudarGrau(lista, 'a', -1);
    expect(lista[0].grau).toBe(1);
    lista = mudarGrau(mudarGrau(mudarGrau(mudarGrau(lista, 'a', 1), 'a', 1), 'a', 1), 'a', 1);
    expect(lista[0].grau).toBe(4);
  });

  it('renomeia e remove só a relação certa', () => {
    const lista = [ana(), { ...ana(), id: 'b', nome: 'Bruno' }];
    expect(renomearRelacao(lista, 'b', 'Beto').map((r) => r.nome)).toEqual(['Ana', 'Beto']);
    expect(removerRelacao(lista, 'a').map((r) => r.id)).toEqual(['b']);
  });
});

describe('invocar', () => {
  it('teste: gasta o uso e deixa o dado do grau para o próximo teste', () => {
    const lista = invocarRelacao([ana({ grau: 3 })], 'a', 'teste');
    expect(lista).toEqual([ana({ grau: 3, usada: true, dadoPendente: 10 })]);
  });

  it('ajudar e motivar só gastam o uso (são anunciados na mesa)', () => {
    expect(invocarRelacao([ana()], 'a', 'ajudar')).toEqual([ana({ usada: true })]);
    expect(invocarRelacao([ana({ grau: 2 })], 'a', 'motivar')).toEqual([ana({ grau: 2, usada: true })]);
  });

  it('uma vez por missão, e só benefícios do grau', () => {
    expect(invocarRelacao([ana({ usada: true })], 'a', 'teste')).toBeNull();
    expect(invocarRelacao([ana()], 'a', 'motivar')).toBeNull();
    expect(invocarRelacao([ana({ grau: 3 })], 'a', 'acao-extra')).toBeNull();
    expect(invocarRelacao([ana()], 'x', 'teste')).toBeNull();
  });

  it('o dado pendente entra no teste uma vez só; a relação continua usada', () => {
    const lista = [ana({ usada: true, dadoPendente: 8 }), { ...ana(), id: 'b', nome: 'Bruno' }];
    const { dados, relacoes } = tomarDadosPendentes(lista);
    expect(dados).toEqual([8]);
    expect(relacoes[0]).toEqual(ana({ usada: true }));
    expect(tomarDadosPendentes(relacoes).dados).toEqual([]);
  });

  it('liberar devolve o uso (e desiste do dado pendente); nova missão libera todas', () => {
    expect(liberarRelacao([ana({ usada: true, dadoPendente: 6 })], 'a')).toEqual([ana()]);
    const lista = [ana({ usada: true, dadoPendente: 6 }), { ...ana(), id: 'b', usada: true }];
    expect(novaMissao(lista).every((r) => !r.usada && r.dadoPendente === undefined)).toBe(true);
  });
});

describe('carregar', () => {
  it('sem lista: vazio; corrige grau, campos e descarta o que não é relação', () => {
    expect(normalizeRelacoes(undefined)).toEqual([]);
    expect(normalizeRelacoes('x')).toEqual([]);
    expect(
      normalizeRelacoes([
        { id: 'a', nome: 'Ana', grau: 9, usada: true, dadoPendente: 12 },
        { nome: 'Sem id', grau: 0 },
        { id: 'c', nome: 'Caio', grau: 2, usada: false, dadoPendente: 8 },
        { id: 'd', grau: 2 },
        null,
      ]),
    ).toEqual([
      { id: 'a', nome: 'Ana', grau: 4, usada: true, dadoPendente: 12 },
      { id: 'relacao-1', nome: 'Sem id', grau: 1, usada: false },
      { id: 'c', nome: 'Caio', grau: 2, usada: false },
    ]);
  });
});
