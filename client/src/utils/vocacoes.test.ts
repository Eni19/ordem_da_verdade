import { describe, expect, it } from 'vitest';
import { comPerito, efeitoPerito, normalizeVocacao, syncCartaVocacao, vocacaoDaCarta } from './vocacoes';

describe('vocação na ficha', () => {
  it('texto antigo: nome de vocação vira vocação, o resto vira ocupação', () => {
    expect(normalizeVocacao({ vocation: 'Robusto ' })).toEqual({ vocation: 'robusto', vocacaoEscolha: '', ocupacao: '' });
    expect(normalizeVocacao({ vocation: 'Detetive' })).toEqual({ vocation: '', vocacaoEscolha: '', ocupacao: 'Detetive' });
    expect(normalizeVocacao({})).toEqual({ vocation: '', vocacaoEscolha: '', ocupacao: '' });
  });

  it('formato novo volta igual; escolha inválida é descartada', () => {
    const salva = { vocation: 'perito', vocacaoEscolha: 'luta', ocupacao: 'Médica' } as const;
    expect(normalizeVocacao(salva)).toEqual(salva);
    expect(normalizeVocacao({ vocation: 'focado', vocacaoEscolha: 'luta' }).vocacaoEscolha).toBe('');
    expect(normalizeVocacao({ vocation: 'robusto', vocacaoEscolha: 'luta' }).vocacaoEscolha).toBe('');
  });

  it('a carta troca no mesmo lugar, não duplica e sai sem vocação', () => {
    const make = (f: { catalogId: string }) => ({ catalogId: f.catalogId });
    const um = syncCartaVocacao<{ catalogId?: string }>([{ catalogId: 'executor.impeto' }, {}], 'mentor', make);
    expect(um.map((s) => s.catalogId)).toEqual(['vocacao.mentor', 'executor.impeto', undefined]);
    const movida = [um[1], um[0], um[2]];
    expect(syncCartaVocacao(movida, 'mentor', make)).toEqual(movida);
    expect(syncCartaVocacao(movida, 'robusto', make).map((s) => s.catalogId)).toEqual([
      'executor.impeto', 'vocacao.robusto', undefined,
    ]);
    expect(syncCartaVocacao(movida, '', make)).toHaveLength(2);
    expect(vocacaoDaCarta('executor.impeto')).toBeUndefined();
  });

  it('Perito: d8, d10, d12 e +1 na lenda, só na perícia escolhida', () => {
    const dados = (['iniciante', 'veterano', 'elite', 'lenda'] as const).map((p) => efeitoPerito('perito', 'luta', p));
    expect(dados.map((d) => [d?.dado, d?.bonus])).toEqual([[8, 0], [10, 0], [12, 0], [12, 1]]);
    const pericias = [{ id: 'luta', training: 4 }, { id: 'crime', training: 6 }];
    expect(comPerito(pericias, dados[0]).map((p) => p.training)).toEqual([8, 6]);
    expect(pericias[0].training).toBe(4);
    expect(comPerito([{ id: 'luta', training: 12 }], dados[0])[0].training).toBe(12);
    expect(efeitoPerito('robusto', 'luta', 'lenda')).toBeNull();
  });
});
