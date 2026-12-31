import { describe, expect, it } from 'vitest';
import {
  createConhecimento, dadoDeAtributo, fimDeCenaConhecimento, normalizeConhecimento, outroLadoPergunta, passarRodadaConhecimento, prever, respostas,
} from './conhecimento';

const visto = { atributo: 'mental' as const, faces: 8, valor: 7 };

describe('precognição', () => {
  it('só o teste com o mesmo atributo usa o valor visto', () => {
    const c = prever(createConhecimento(), visto);
    expect(dadoDeAtributo(c, 'mental', 6)).toEqual({ attributeValue: 8, previsto: 7 });
    expect(dadoDeAtributo(c, 'físico', 10)).toEqual({ attributeValue: 10 });
  });

  it('vale uma vez por rodada, e o que não foi usado se perde', () => {
    const c = prever(createConhecimento(), visto);
    expect(prever({ ...c, visto: null }, visto).visto).toBeNull();
    const depois = passarRodadaConhecimento(c);
    expect(depois).toMatchObject({ visto: null, previu: false });
    expect(prever(depois, visto).visto).toEqual(visto);
  });
});

describe('expansão de conhecimento', () => {
  it('cada número repetido traz um sentido, do mais forte ao mais fraco', () => {
    expect(respostas([2, 5, 2, 5]).map((r) => [r.numero, r.sentido])).toEqual([[5, 'Uma imagem'], [2, 'Um cheiro']]);
    expect(respostas([1, 2, 3, 4])).toEqual([]);
  });

  it('três iguais fazem o Outro Lado perguntar', () => {
    expect(outroLadoPergunta([6, 6, 1, 1])).toBe(false);
    expect(outroLadoPergunta([6, 6, 6, 1])).toBe(true);
    expect(respostas([6, 6, 6, 1])).toEqual([{ numero: 6, vezes: 3, sentido: 'Uma cena inteira ligada à resposta' }]);
  });
});

describe('ficha', () => {
  it('o fim da cena abre os olhos e guarda a resposta', () => {
    const resposta = [1, 1, 2, 3];
    expect(fimDeCenaConhecimento({ visto, previu: true, olhosFechados: true, resposta })).toEqual({ ...createConhecimento(), resposta });
  });

  it('aguenta ficha antiga e valores estranhos', () => {
    expect(normalizeConhecimento(undefined)).toEqual(createConhecimento());
    expect(normalizeConhecimento({ visto: { atributo: 'sorte', faces: 6, valor: 2 }, resposta: [] })).toEqual(createConhecimento());
    expect(normalizeConhecimento({ visto: { ...visto, valor: 99 } }).visto?.valor).toBe(8);
    const cheio = { visto, previu: true, olhosFechados: true, resposta: [6, 6, 1, 2] };
    expect(normalizeConhecimento(JSON.parse(JSON.stringify(cheio)))).toEqual(cheio);
    expect(normalizeConhecimento({ pergunta: { texto: 'x', dados: [5, 5, 1, 2] } }).resposta).toEqual([5, 5, 1, 2]);
  });
});
