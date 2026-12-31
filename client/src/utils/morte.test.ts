import { describe, expect, it } from 'vitest';
import { adiar, createMorte, fimDeCenaMorte, guardarDado, menoresDados, normalizeMorte, passarRodadaMorte, podeUsarGuardado, surtar, usarGuardado } from './morte';

describe('escapar da morte', () => {
  it('começa no 4 e chega a zero em quatro rodadas', () => {
    let m = adiar(createMorte(), ' O teto desaba ');
    expect(m.adiado).toEqual({ nome: 'O teto desaba', conta: 4 });
    for (const conta of [3, 2, 1, 0, 0]) {
      m = passarRodadaMorte(m);
      expect(m.adiado!.conta).toBe(conta);
    }
  });

  it('vale uma vez por cena, e o que foi adiado atravessa a cena', () => {
    const m = adiar(createMorte(), 'a');
    expect(adiar({ ...m, adiado: null }, 'b').adiado).toBeNull();
    const depois = fimDeCenaMorte(m);
    expect(depois.adiado).toEqual({ nome: 'a', conta: 4 });
    expect(depois.escapou).toBe(false);
    expect(adiar(depois, 'b')).toBe(depois);
  });
});

describe('potencial aprimorado', () => {
  const m = { ...createMorte(), guardado: { faces: 6, valor: 4, teste: 10 } };

  it('cresce 1 por rodada até o máximo do dado', () => {
    expect(passarRodadaMorte(m).guardado!.valor).toBe(5);
    expect(passarRodadaMorte(passarRodadaMorte(passarRodadaMorte(m))).guardado!.valor).toBe(6);
  });

  it('só entra em outro teste da mesma cena', () => {
    expect(podeUsarGuardado(m, 10)).toBe(false);
    expect(podeUsarGuardado(m, 11)).toBe(true);
    expect(podeUsarGuardado(m, null)).toBe(false);
    expect(fimDeCenaMorte(m).guardado).toBeNull();
  });
});

describe('potencial aprimorado: guardar e trocar', () => {
  it('só oferece o menor dado, e os dois quando empatam', () => {
    const dados = [{ faces: 8, valor: 5 }, { faces: 4, valor: 2 }, { faces: 6, valor: 2 }];
    expect(menoresDados(dados)).toEqual([dados[1], dados[2]]);
    expect(menoresDados(dados.slice(0, 2))).toEqual([dados[1]]);
  });

  it('depois da troca, só guarda outro dado na próxima rodada ou cena', () => {
    const usado = usarGuardado(guardarDado(createMorte(), { faces: 8, valor: 2 }, 1));
    expect(usado).toMatchObject({ guardado: null, trocou: true });
    expect(guardarDado(usado, { faces: 6, valor: 1 }, 2)).toBe(usado);
    expect(guardarDado(passarRodadaMorte(usado), { faces: 6, valor: 1 }, 2).guardado).toEqual({ faces: 6, valor: 1, teste: 2 });
    expect(fimDeCenaMorte(usado).trocou).toBe(false);
  });
});

describe('surto e dilatação', () => {
  it('o surto fica em dívida depois da cena, e Exercitar deixa um dado', () => {
    const m = surtar(createMorte(), 'exercitar');
    expect(m.dadoDoSurto).toBe('Físico');
    expect(fimDeCenaMorte(m)).toMatchObject({ surto: 'exercitar', dadoDoSurto: 'Físico' });
    expect(surtar(createMorte(), 'descansar').dadoDoSurto).toBeNull();
  });

  it('a tentativa a mais volta a cada rodada', () => {
    expect(passarRodadaMorte({ ...createMorte(), tentou: true }).tentou).toBe(false);
  });
});

describe('leitura da ficha salva', () => {
  it('aguenta ficha antiga e valores estranhos', () => {
    expect(normalizeMorte(undefined)).toEqual(createMorte());
    expect(normalizeMorte({ adiado: { conta: 99 }, guardado: { faces: 7, valor: 3 }, surto: 'x' })).toMatchObject({
      adiado: { nome: '', conta: 4 }, guardado: null, surto: null,
    });
    const m = surtar(adiar({ ...createMorte(), guardado: { faces: 8, valor: 3, teste: 5 } }, 'x'), 'ler');
    expect(normalizeMorte(JSON.parse(JSON.stringify(m)))).toEqual(m);
  });
});
