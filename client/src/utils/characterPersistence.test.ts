import { describe, expect, it } from 'vitest';
import { detectAttributeScale, serializeCharacter, CHARACTER_SCHEMA_VERSION } from './characterPersistence';

describe('serializeCharacter', () => {
  it('salva todos os campos da ficha, inclusive os que não estavam em listas antigas', () => {
    const ficha = { name: 'A', mainContainer: 'mala', wounds: { físico: 1, mental: 0 }, campoNovo: 1 };
    expect(serializeCharacter(ficha)).toEqual({
      ...ficha,
      attributeScale: 'dice',
      schemaVersion: CHARACTER_SCHEMA_VERSION,
    });
  });
});

describe('detectAttributeScale', () => {
  it('respeita attributeScale quando existe', () => {
    expect(detectAttributeScale({ attributeScale: 'dice', attributes: { físico: 2 } })).toBe('dice');
  });

  it('JSON exportado sem attributeScale, com dados (d6, d8...) → dice', () => {
    expect(detectAttributeScale({ attributes: { físico: 6, mental: 8, emoção: 4 } })).toBe('dice');
  });

  it('fichas antigas 0–5 → legacy', () => {
    expect(detectAttributeScale({ attributes: { força: 2, agilidade: 5, vigor: 0 } })).toBe('legacy');
    expect(detectAttributeScale({ attributes: { físico: 3, mental: 4, emoção: 1 } })).toBe('legacy');
  });

  it('só valores 4 é ambíguo e fica como escala antiga', () => {
    expect(detectAttributeScale({ attributes: { físico: 4, mental: 4, emoção: 4 } })).toBe('legacy');
  });

  it('valores fora da escala de dados → legacy', () => {
    expect(detectAttributeScale({ attributes: { físico: 7 } })).toBe('legacy');
  });
});
