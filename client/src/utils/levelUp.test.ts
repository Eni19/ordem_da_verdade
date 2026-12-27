import { describe, expect, it } from 'vitest';
import { createDefaultPericias } from './pericias';
import { createProfileState } from './profiles';
import {
  CRIACAO_VAZIA, ESCOLHAS_VAZIAS, comIdentidade, createProgressao, previaCriacao, previaNivel, criarPersonagem, desfazerNivel, ganhosDoNivel, normalizeProgressao, opcoesTreinamento,
  passoDesfazivel, passosLivres, periciasIniciais, pontosDisponiveis, sincronizarBonusVocacao, subirNivel, treinar,
  type EscolhasNivel, type FichaNivel,
} from './levelUp';

const make = (f: any) => ({ ...f });
const nova = (extra: Partial<FichaNivel> = {}): FichaNivel => ({
  nivel: 1,
  vocation: '',
  vocacaoEscolha: '',
  attributes: { físico: 6, mental: 6, emoção: 6 },
  pericias: createDefaultPericias(),
  skills: [],
  hp: { current: 20, max: 20 },
  sanity: { current: 10, max: 10 },
  profile: createProfileState('executor'),
  progressao: createProgressao(),
  ...extra,
});
const escolha = (extra: Partial<EscolhasNivel> = {}): EscolhasNivel => ({
  distribuicao: 'equilibrado', pericias: ['luta', 'crime'], treinamento: null, atributo: null, ...extra,
});
const treino = (f: FichaNivel, id: string) => f.pericias.find((p) => p.id === id)!.training;

describe('criação', () => {
  it('PV = Físico + distribuição; PD = Emoção + distribuição; Mente define as perícias', () => {
    const aumentos = { físico: 1, mental: 1, emoção: 0 };
    expect(periciasIniciais(aumentos)).toBe(10);
    const f = criarPersonagem(nova(), { ...CRIACAO_VAZIA, aumentos, pericias: ['luta'], distribuicao: 'forte' });
    expect(f.attributes).toEqual({ físico: 8, mental: 8, emoção: 6 });
    expect(f.hp).toEqual({ current: 12, max: 12 });
    expect(f.sanity).toEqual({ current: 8, max: 8 });
    expect([treino(f, 'luta'), treino(f, 'crime')]).toEqual([6, 4]);
    expect(f.progressao.criada).toBe(true);
  });

  it('Robusto soma +3 uma vez só, mesmo escolhido antes', () => {
    const f = sincronizarBonusVocacao(nova({ vocation: 'robusto' }));
    expect(f.hp.max).toBe(23);
    expect(sincronizarBonusVocacao(f)).toBe(f);
    expect(criarPersonagem(f, { ...CRIACAO_VAZIA, distribuicao: 'forte' }).hp.max).toBe(6 + 4 + 3);
  });
});

describe('prévia', () => {
  it('mostra o efeito parcial sem exigir todas as escolhas, e subir exige', () => {
    const f = nova({ nivel: 3 });
    const p = previaNivel(f, { ...ESCOLHAS_VAZIAS, atributo: 'físico' }, make);
    expect([p.nivel, p.hp.max, p.sanity.max, p.attributes.físico]).toEqual([4, 22, 10, 8]);
    expect(subirNivel(f, { ...ESCOLHAS_VAZIAS, atributo: 'físico' }, make)).toBe(f);
    expect(previaCriacao(nova(), CRIACAO_VAZIA).hp.max).toBe(6);
  });

  it('identidade troca as cartas de perfil e vocação sem duplicar', () => {
    const id = { profileId: 'analista', vocation: 'mentor', vocacaoEscolha: '' } as const;
    const a = comIdentidade(nova({ profile: createProfileState() }) as any, id, make as any);
    expect(a.skills.map((s: any) => s.catalogId)).toEqual(['vocacao.mentor', 'analista.analise']);
    const b = comIdentidade(a as any, { ...id, profileId: 'executor', vocation: 'robusto' }, make as any);
    expect(b.skills.map((s: any) => s.catalogId).sort()).toEqual(['executor.impeto', 'vocacao.robusto']);
  });
});

describe('level up', () => {
  it('treinamento nos ímpares a partir do 3; atributo no 4 e no 8', () => {
    const niveis = [2, 3, 4, 5, 6, 7, 8, 9, 10];
    expect(niveis.filter((n) => ganhosDoNivel(n).treinamento)).toEqual([3, 5, 7, 9]);
    expect(niveis.filter((n) => ganhosDoNivel(n).atributo)).toEqual([4, 8]);
  });

  it('sobe até o 10 e volta ao começo ao desfazer tudo', () => {
    const inicio = nova({ vocation: 'resoluto', progressao: { ...createProgressao(), criada: true } });
    const base = sincronizarBonusVocacao(inicio);
    let f = base;
    for (let n = 2; n <= 10; n++) {
      const abertas = f.pericias.filter((p) => passosLivres(f, p, n) > 0);
      f = subirNivel(f, escolha({
        pericias: [abertas[0].id, abertas[1].id],
        atributo: n === 4 ? 'físico' : 'emoção',
        treinamento: opcoesTreinamento(f.profile, f.skills)[n % 3].ability.id,
      }), make);
    }
    expect(f.nivel).toBe(10);
    expect(f.attributes).toEqual({ físico: 8, mental: 6, emoção: 8 });
    expect(f.hp.max).toBe(20 + 9 * 3 + 2);
    expect(f.sanity.max).toBe(10 + 9 * 3 + 2 + 12);
    expect(subirNivel(f, escolha(), make)).toBe(f);
    while (passoDesfazivel(f)) f = desfazerNivel(f);
    // a carta da habilidade principal, criada ao aprimorar, fica (no Base)
    expect({ ...f, skills: f.skills.filter((s) => s.rank !== 'base') }).toEqual(base);
  });

  it('PV atual sobe junto, sem curar o resto', () => {
    const f = subirNivel(nova({ hp: { current: 5, max: 20 } }), escolha({ distribuicao: 'forte' }), make);
    expect(f.hp).toEqual({ current: 9, max: 24 });
  });

  it('perícias respeitam o patamar do novo nível e pulam a do Perito', () => {
    const luta = { id: 'luta', training: 6 };
    expect(passosLivres({ vocation: '', vocacaoEscolha: '' }, luta, 2)).toBe(0);
    expect(passosLivres({ vocation: '', vocacaoEscolha: '' }, luta, 3)).toBe(1);
    expect(passosLivres({ vocation: 'perito', vocacaoEscolha: 'luta' }, luta, 3)).toBe(0);
    const cheias = nova({ pericias: createDefaultPericias().map((p) => ({ ...p, training: 12 })) });
    expect(pontosDisponiveis(cheias, 5)).toBe(0);
    expect(treino(subirNivel(nova({ nivel: 2 }), escolha({ pericias: ['luta', 'luta'] }), make), 'luta')).toBe(8);
  });

  it('treinamento aprende, aprimora e chega ao Máximo só na principal', () => {
    const profile = createProfileState('executor');
    let skills = treinar(profile, [] as any[], 'executor.impeto', make);
    expect(skills[0].rank).toBe('aprimorado');
    skills = treinar(profile, skills, 'executor.impeto', make);
    expect(skills[0].rank).toBe('maximo');
    expect(treinar(profile, skills, 'executor.impeto', make)).toBe(skills);
    skills = treinar(profile, skills, 'executor.estoico', make);
    expect(skills[1].rank).toBe('base');
    expect(treinar(profile, skills, 'analista.analise', make)).toBe(skills);
  });

  it('nível corrigido à mão não tem o que desfazer', () => {
    const f = subirNivel(nova(), escolha(), make);
    expect(passoDesfazivel({ ...f, nivel: 5 })).toBeNull();
  });

  it('salvamento: ida e volta; ficha antiga conta como criada e não muda de PV', () => {
    const f = subirNivel(nova({ nivel: 2 }), escolha({ treinamento: 'executor.estoico' }), make);
    expect(normalizeProgressao(JSON.parse(JSON.stringify(f.progressao)), '', 3)).toEqual(f.progressao);
    const antiga = nova({ vocation: 'robusto', nivel: 4, progressao: normalizeProgressao(undefined, 'robusto', 4) });
    expect(antiga.progressao.criada).toBe(true);
    expect(sincronizarBonusVocacao(antiga)).toBe(antiga);
  });
});
