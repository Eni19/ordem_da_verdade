import { describe, expect, it } from 'vitest';
import {
  RELACAO_LIMITE,
  RELACAO_NOME_MAX,
  adicionarRelacao,
  criarRelacao,
  efeitosDoGrau,
  grauInfo,
  definirGrau,
  desistirDoDado,
  invocarRelacao,
  normalizeRelacoes,
  removerRelacao,
  renomearRelacao,
  resumoDoGrau,
  rolarMotivar,
  tomarDadosPendentes,
  type Relacao,
} from './relacoes';

const ana = (extra: Partial<Relacao> = {}): Relacao => ({ id: 'a', nome: 'Ana', grau: 1, ...extra });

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

describe('resumo do grau', () => {
  it('diz em uma linha o que cada grau dá', () => {
    expect(resumoDoGrau(1)).toBe('+d6');
    expect(resumoDoGrau(2)).toBe('+d8 · motivar d4+d4');
    expect(resumoDoGrau(3)).toBe('+d10 · motivar d4+d6');
    expect(resumoDoGrau(4)).toBe('+d12 · motivar d6+d6 · ação extra');
  });
});

describe('lista de relações', () => {
  it('cria no primeiro grau, com o nome limpo; nome vazio não cria', () => {
    expect(criarRelacao('  Ana  ', 'a')).toEqual(ana());
    expect(criarRelacao('   ', 'a')).toBeNull();
    expect(criarRelacao('x'.repeat(RELACAO_NOME_MAX + 10), 'a')?.nome).toHaveLength(RELACAO_NOME_MAX);
  });

  it(`acrescenta no fim, até ${RELACAO_LIMITE} laços`, () => {
    expect(adicionarRelacao([ana()], ' Bia ', 'b')).toEqual([ana(), { id: 'b', nome: 'Bia', grau: 1 }]);
    expect(adicionarRelacao([ana()], '  ', 'b')).toBeNull();
    const cheia = Array.from({ length: RELACAO_LIMITE }, (_, i) => ana({ id: `r${i}` }));
    expect(adicionarRelacao(cheia, 'Bia', 'b')).toBeNull();
    expect(adicionarRelacao(cheia.slice(1), 'Bia', 'b')).toHaveLength(RELACAO_LIMITE);
  });

  it('o slot tocado vira o grau, só entre Afinidade e Devoção', () => {
    expect(definirGrau([ana()], 'a', 3)[0].grau).toBe(3);
    expect(definirGrau([ana({ grau: 4 })], 'a', 2)[0].grau).toBe(2);
    expect(definirGrau([ana()], 'a', 0)[0].grau).toBe(1);
    expect(definirGrau([ana()], 'a', 7)[0].grau).toBe(4);
  });

  it('renomeia e remove só a relação certa', () => {
    const lista = [ana(), { ...ana(), id: 'b', nome: 'Bruno' }];
    expect(renomearRelacao(lista, 'b', 'Beto').map((r) => r.nome)).toEqual(['Ana', 'Beto']);
    expect(removerRelacao(lista, 'a').map((r) => r.id)).toEqual(['b']);
  });
});

describe('invocar', () => {
  it('teste: deixa o dado do grau para o próximo teste; invocar de novo troca o dado', () => {
    const lista = invocarRelacao([ana({ grau: 3 })], 'a', 'teste');
    expect(lista).toEqual([ana({ grau: 3, dadoPendente: 10 })]);
    expect(invocarRelacao(definirGrau(lista!, 'a', 4), 'a', 'teste')).toEqual([ana({ grau: 4, dadoPendente: 12 })]);
  });

  it('sem limite na ficha: ajudar e motivar não mudam nada (são anunciados na mesa)', () => {
    const lista = [ana({ grau: 2 })];
    expect(invocarRelacao(lista, 'a', 'ajudar')).toBe(lista);
    expect(invocarRelacao(invocarRelacao(lista, 'a', 'motivar')!, 'a', 'motivar')).toBe(lista);
  });

  it('só benefícios do grau', () => {
    expect(invocarRelacao([ana()], 'a', 'motivar')).toBeNull();
    expect(invocarRelacao([ana({ grau: 3 })], 'a', 'acao-extra')).toBeNull();
    expect(invocarRelacao([ana()], 'x', 'teste')).toBeNull();
  });

  it('o dado pendente entra no teste uma vez só', () => {
    const lista = [ana({ dadoPendente: 8 }), { ...ana(), id: 'b', nome: 'Bruno' }];
    const { dados, relacoes } = tomarDadosPendentes(lista);
    expect(dados).toEqual([8]);
    expect(relacoes[0]).toEqual(ana());
    expect(tomarDadosPendentes(relacoes).dados).toEqual([]);
  });

  it('desistir tira o dado pendente', () => {
    expect(desistirDoDado([ana({ dadoPendente: 6 })], 'a')).toEqual([ana()]);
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
        { id: 'c', nome: 'Caio', grau: 2, dadoPendente: 'x' },
        { id: 'd', grau: 2 },
        null,
      ]),
    ).toEqual([
      { id: 'a', nome: 'Ana', grau: 4, dadoPendente: 12 },
      { id: 'relacao-1', nome: 'Sem id', grau: 1 },
      { id: 'c', nome: 'Caio', grau: 2 },
    ]);
  });
});
