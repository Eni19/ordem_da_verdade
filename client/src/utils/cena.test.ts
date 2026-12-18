import { describe, expect, it } from 'vitest';
import {
  criarCena,
  descartarDado,
  descoberto,
  faltaTeste,
  ganharDado,
  limparValor,
  normalizeCena,
  podeChamarAtencao,
  receberTesteInicial,
  type ResultadoTeste,
} from './cena';

const teste = (p: Partial<ResultadoTeste> = {}): ResultadoTeste => ({
  id: 200,
  arma: false,
  dados: [{ valor: 5, faces: 6 }, { valor: 3, faces: 8 }],
  total: 8,
  critico: false,
  ...p,
});
const nova = () => criarCena('furtividade', 100);
const valores = (c: { dados: { valor: number }[] }) => c.dados.map((d) => d.valor);

describe('teste de esconderijo', () => {
  it('cada dado vira um dado de esconderijo, sem somar', () => {
    const c = receberTesteInicial(nova(), teste(), 1);
    expect(valores(c)).toEqual([5, 3]);
    expect(faltaTeste(nova())).toBe(true);
    expect(descoberto(nova())).toBe(false);
  });

  it('crítico dá um dado a mais, do maior tipo, e ele não muda na rerrolagem', () => {
    const c = receberTesteInicial(nova(), teste({ critico: true }), 7);
    expect(c.dados[2]).toMatchObject({ valor: 7, faces: 8 });
    const depois = receberTesteInicial(c, teste({ critico: true, dados: [{ valor: 6, faces: 6 }, { valor: 3, faces: 8 }] }), 2);
    expect(valores(depois)).toEqual([6, 3, 7]);
  });

  it('ignora arma, teste anterior à cena, outro teste e cena de outro tipo', () => {
    const c = nova();
    expect(receberTesteInicial(c, teste({ arma: true }), 1)).toBe(c);
    expect(receberTesteInicial(c, teste({ id: 50 }), 1)).toBe(c);
    const rolada = receberTesteInicial(c, teste(), 1);
    expect(receberTesteInicial(rolada, teste({ id: 300 }), 1)).toBe(rolada);
    const combate = criarCena('combate', 100);
    expect(receberTesteInicial(combate, teste(), 1)).toBe(combate);
  });

  it('depois de usar o esconderijo, a rerrolagem não mexe mais nele', () => {
    const c = limparValor(receberTesteInicial(nova(), teste(), 1), 5);
    expect(receberTesteInicial(c, teste(), 1)).toBe(c);
  });

  it('dado anulado pelo Pavor não vira esconderijo', () => {
    expect(valores(receberTesteInicial(nova(), teste({ dados: [{ valor: 0, faces: 6 }, { valor: 3, faces: 8 }] }), 1))).toEqual([3]);
  });
});

describe('dados de esconderijo', () => {
  it('limpar um valor tira todos os iguais; descartar tira só um', () => {
    let c = receberTesteInicial(nova(), teste(), 1);
    c = ganharDado(c, { valor: 5, faces: 10 }, 'x');
    expect(valores(limparValor(c, 5))).toEqual([3]);
    expect(valores(descartarDado(c, 'x'))).toEqual([5, 3]);
  });

  it('sem dados fica descoberto e um dado novo esconde de novo', () => {
    const c = limparValor(limparValor(receberTesteInicial(nova(), teste(), 1), 5), 3);
    expect(descoberto(c)).toBe(true);
    expect(descoberto(ganharDado(c, { valor: 2, faces: 6 }, 'y'))).toBe(false);
  });

  it('chamar atenção precisa de dois dados', () => {
    const c = receberTesteInicial(nova(), teste(), 1);
    expect(podeChamarAtencao(c)).toBe(true);
    expect(podeChamarAtencao(limparValor(c, 5))).toBe(false);
  });
});

describe('normalizeCena', () => {
  it('vai e volta, congelando o teste inicial', () => {
    const c = limparValor(receberTesteInicial(nova(), teste(), 1), 5);
    expect(normalizeCena(JSON.parse(JSON.stringify(c)))).toEqual(c);
    expect(normalizeCena(JSON.parse(JSON.stringify(nova())))).toEqual(nova());
  });

  it('cena salva com a contagem antiga de usos abre sem ela', () => {
    expect(normalizeCena({ ...nova(), usosEsconder: 2, usosDistrair: 1 })).toEqual(nova());
  });

  it('descarta lixo', () => {
    expect(normalizeCena(undefined)).toBeNull();
    expect(normalizeCena({ tipo: 'baile' })).toBeNull();
    expect(normalizeCena({ tipo: 'furtividade', dados: [{ valor: 9, faces: 6 }, null] })?.dados).toEqual([]);
  });
});
