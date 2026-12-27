// Condutor da criação e do level up: as escolhas acontecem na própria ficha, uma seção por vez.
// `previa` é a ficha com as escolhas feitas até agora; a ficha de verdade só muda em `confirmar`.

import { useState } from 'react';
import { NIVEL_MAX } from '@/data/patamares';
import type { ProfileId } from '@/data/profiles';
import type { VocacaoId } from '@/data/vocacoes';
import {
  AUMENTOS_INICIAIS,
  CRIACAO_VAZIA,
  DISTRIBUICOES,
  ESCOLHAS_VAZIAS,
  atributosAumentaveis,
  comIdentidade,
  criarPersonagem,
  desfazerNivel,
  ganhosDoNivel,
  opcoesTreinamento,
  passosLivres,
  periciasIniciais,
  pontosDisponiveis,
  previaCriacao,
  previaNivel,
  subirNivel,
  treinar,
  type Atributo,
  type DistribuicaoId,
  type EscolhasCriacao,
  type EscolhasNivel,
  type FichaNivel,
  type Identidade,
} from '@/utils/levelUp';
import { patamarDoNivel } from '@/utils/nivel';
import { efeitoPerito, findVocacao, opcoesDeEscolha } from '@/utils/vocacoes';

export type Modo = 'criar' | 'subir' | 'mestre' | 'desfazer';
export type Etapa =
  | 'perfil'
  | 'vocacao'
  | 'escolhaVocacao'
  | 'vida'
  | 'atributo'
  | 'pericias'
  | 'treinamento'
  | 'resumo';
export type Secao = 'topo' | 'vida' | 'cerebro' | 'atributos' | 'pericias' | 'habilidades' | 'dados';

/** Como uma perícia aparece enquanto se distribuem pontos. */
export interface PericiaNoLevel {
  antes: number;
  pontos: number;
  /** Dá para pôr mais um ponto aqui. */
  cabe: boolean;
}

export interface AtributoNoLevel {
  antes: number;
  escolhido: boolean;
  pode: boolean;
  /** Só na criação: tirar um aumento já dado. */
  podeTirar: boolean;
}

export interface VidaNoLevel {
  /** Máximos antes dos ganhos deste nível. */
  antes: { pv: number; pd: number };
  /** Largura da barra, em pontos: cabe a maior escolha possível. */
  escala: { pv: number; pd: number };
  /** null = os botões de distribuição não aparecem nesta etapa. */
  escolher: ((id: DistribuicaoId) => void) | null;
  distribuicao: DistribuicaoId | null;
}

const MAIOR_GANHO = Math.max(...DISTRIBUICOES.map((d) => d.pv));

interface SkillComId {
  id: string;
  catalogId?: string;
}

export function useLevelUp<F extends FichaNivel<any>>(ficha: F, aplicar: (mudar: (ficha: F) => F, modo: Modo) => void) {
  const [modo, setModo] = useState<Modo | null>(null);
  const [indice, setIndice] = useState(0);
  const [escolhas, setEscolhas] = useState<EscolhasNivel>(ESCOLHAS_VAZIAS);
  const [criacao, setCriacao] = useState<EscolhasCriacao>(CRIACAO_VAZIA);
  const [identidade, setIdentidade] = useState<Identidade>({
    profileId: null,
    vocation: '',
    vocacaoEscolha: '',
  });
  const [treinoMestre, setTreinoMestre] = useState<string | null>(null);

  const iniciar = (novo: Modo) => {
    setModo(novo);
    setIndice(0);
    setEscolhas(ESCOLHAS_VAZIAS);
    setCriacao(CRIACAO_VAZIA);
    setTreinoMestre(null);
    setIdentidade({
      profileId: ficha.profile.id,
      vocation: ficha.vocation,
      vocacaoEscolha: ficha.vocacaoEscolha,
    });
  };

  const criando = modo === 'criar';
  const nivel = criando ? 1 : modo === 'subir' ? Math.min(NIVEL_MAX, ficha.nivel + 1) : ficha.nivel;
  const patamar = patamarDoNivel(nivel);
  const ganhos = ganhosDoNivel(nivel);
  const vocacao = findVocacao(criando ? identidade.vocation : ficha.vocation);

  const etapas: Etapa[] =
    modo === 'criar'
      ? [
          'perfil',
          'vocacao',
          ...(opcoesDeEscolha(vocacao).length ? (['escolhaVocacao'] as const) : []),
          'atributo',
          'pericias',
          'vida',
          'resumo',
        ]
      : modo === 'subir'
        ? [
            'vida',
            ...(ganhos.atributo ? (['atributo'] as const) : []),
            'pericias',
            ...(ganhos.treinamento ? (['treinamento'] as const) : []),
            'resumo',
          ]
        : modo === 'mestre'
          ? ['treinamento']
          : ['resumo'];
  const etapa = etapas[Math.min(indice, etapas.length - 1)];

  // ---------- prévia ----------
  // ids fixos: a carta da prévia não remonta a cada toque
  const cartaPrevia = <T extends { catalogId: string }>(fields: T) => ({
    id: `previa-${fields.catalogId}`,
    ...fields,
  });
  const base = criando ? comIdentidade<SkillComId, F>(ficha, identidade, cartaPrevia) : ficha;

  const perito = efeitoPerito(base.vocation, base.vocacaoEscolha, patamar.id)?.periciaId;
  // a perícia do Perito já vem da vocação e não gasta escolha
  const totalPericias = criando ? periciasIniciais(criacao.aumentos) : pontosDisponiveis(ficha, nivel);
  const periciasEscolhidas = criando
    ? criacao.pericias.filter((id) => id !== perito).slice(0, totalPericias)
    : escolhas.pericias;
  const criacaoValida = { ...criacao, pericias: periciasEscolhidas };

  const calcular = (f: F, carta: (fields: any) => any): F => {
    if (modo === 'criar') return previaCriacao(comIdentidade<SkillComId, F>(f, identidade, carta), criacaoValida);
    if (modo === 'subir') return previaNivel<any, F>(f, escolhas, carta);
    if (modo === 'mestre')
      return treinoMestre ? { ...f, skills: treinar(f.profile, f.skills, treinoMestre, carta) } : f;
    if (modo === 'desfazer') return desfazerNivel<any, F>(f);
    return f;
  };
  const previa = modo ? calcular(ficha, cartaPrevia) : null;

  // ---------- o que falta em cada etapa ----------
  const aumentosUsados = Object.values(criacao.aumentos).reduce((a, b) => a + b, 0);
  const aumentaveis = atributosAumentaveis(ficha.attributes, nivel);
  const treinos = opcoesTreinamento(ficha.profile, ficha.skills);
  const faltamPericias = totalPericias - periciasEscolhidas.length;
  const treinoEscolhido = modo === 'mestre' ? treinoMestre : escolhas.treinamento;
  const distribuicao = criando ? criacao.distribuicao : escolhas.distribuicao;

  const pronta: Record<Etapa, boolean> = {
    perfil: !!identidade.profileId,
    vocacao: !!identidade.vocation,
    escolhaVocacao: !!identidade.vocacaoEscolha,
    vida: !!distribuicao,
    atributo: criando ? aumentosUsados === AUMENTOS_INICIAIS : !!escolhas.atributo || !aumentaveis.length,
    pericias: faltamPericias <= 0,
    // sem perfil não há o que treinar: o condutor avisa e não deixa passar
    treinamento: !!treinoEscolhido || (modo === 'subir' && !!ficha.profile.id && !treinos.length),
    resumo: true,
  };

  const confirmar = (makeSkill: (fields: any) => any) => {
    if (!modo || !etapas.every((e) => pronta[e])) return;
    aplicar((f) => {
      if (modo === 'criar')
        return criarPersonagem(comIdentidade<SkillComId, F>(f, identidade, makeSkill), criacaoValida);
      if (modo === 'subir') return subirNivel<any, F>(f, escolhas, makeSkill);
      return calcular(f, makeSkill);
    }, modo);
    setModo(null);
  };

  // ---------- controles de cada seção ----------
  const vida: VidaNoLevel | null =
    previa && modo !== 'mestre' && modo !== 'desfazer'
      ? (() => {
          const d = DISTRIBUICOES.find((x) => x.id === distribuicao);
          const teto = (max: number, dado: number) => max - dado + MAIOR_GANHO;
          return {
            antes: criando
              ? {
                  pv: previa.hp.max - (d?.pv ?? 0),
                  pd: previa.sanity.max - (d?.pd ?? 0),
                }
              : { pv: ficha.hp.max, pd: ficha.sanity.max },
            escala: {
              pv: teto(previa.hp.max, d?.pv ?? 0),
              pd: teto(previa.sanity.max, d?.pd ?? 0),
            },
            escolher:
              etapa === 'vida'
                ? (id) =>
                    criando
                      ? setCriacao((c) => ({ ...c, distribuicao: id }))
                      : setEscolhas((e) => ({ ...e, distribuicao: id }))
                : null,
            distribuicao,
          };
        })()
      : null;

  const escolheAtributoDoFocado = etapa === 'escolhaVocacao' && vocacao?.escolha === 'atributo';
  const escolhePericiaDoPerito = etapa === 'escolhaVocacao' && vocacao?.escolha === 'pericia';

  const atributo = (id: Atributo): AtributoNoLevel | null => {
    if (!modo) return null;
    if (escolheAtributoDoFocado)
      return {
        antes: base.attributes[id],
        escolhido: identidade.vocacaoEscolha === id,
        pode: true,
        podeTirar: false,
      };
    if (etapa !== 'atributo') return null;
    return criando
      ? {
          antes: 6,
          escolhido: criacao.aumentos[id] > 0,
          pode: aumentosUsados < AUMENTOS_INICIAIS,
          podeTirar: criacao.aumentos[id] > 0,
        }
      : {
          antes: ficha.attributes[id],
          escolhido: escolhas.atributo === id,
          pode: aumentaveis.includes(id),
          podeTirar: false,
        };
  };

  const tocarAtributo = (id: Atributo, sentido: 1 | -1 = 1) => {
    if (escolheAtributoDoFocado) setIdentidade((i) => ({ ...i, vocacaoEscolha: id }));
    else if (criando)
      setCriacao((c) => ({
        ...c,
        aumentos: { ...c.aumentos, [id]: c.aumentos[id] + sentido },
      }));
    else setEscolhas((e) => ({ ...e, atributo: e.atributo === id ? null : id }));
  };

  const pericia = (id: string): PericiaNoLevel | null => {
    if (!modo) return null;
    const atual = base.pericias.find((p) => p.id === id);
    if (!atual) return null;
    if (escolhePericiaDoPerito)
      return {
        antes: 4,
        pontos: identidade.vocacaoEscolha === id ? 1 : 0,
        cabe: identidade.vocacaoEscolha !== id,
      };
    if (etapa !== 'pericias') return null;
    const pontos = periciasEscolhidas.filter((p) => p === id).length;
    const livre = perito === id ? 0 : criando ? 1 : passosLivres(ficha, atual, nivel);
    return {
      antes: criando ? 4 : atual.training,
      pontos,
      cabe: faltamPericias > 0 && pontos < livre,
    };
  };

  const tocarPericia = (id: string, sentido: 1 | -1) => {
    if (escolhePericiaDoPerito) {
      setIdentidade((i) => ({ ...i, vocacaoEscolha: sentido === 1 ? id : '' }));
      return;
    }
    const lista = [...periciasEscolhidas];
    if (sentido === 1) lista.push(id);
    else lista.splice(lista.lastIndexOf(id), 1);
    if (criando) setCriacao((c) => ({ ...c, pericias: lista }));
    else setEscolhas((e) => ({ ...e, pericias: lista }));
  };

  const escolherCarta = (id: string) => {
    if (etapa === 'perfil') setIdentidade((i) => ({ ...i, profileId: id as ProfileId }));
    else if (etapa === 'vocacao')
      setIdentidade((i) => (i.vocation === id ? i : { ...i, vocation: id as VocacaoId, vocacaoEscolha: '' }));
    else if (modo === 'mestre') setTreinoMestre(id);
    else setEscolhas((e) => ({ ...e, treinamento: id }));
  };

  /** Seções acesas na etapa; a primeira é a que a tela procura. */
  const FOCO: Record<Etapa, Secao[]> = {
    perfil: ['habilidades', 'cerebro'],
    vocacao: ['habilidades'],
    escolhaVocacao: [escolheAtributoDoFocado ? 'atributos' : 'pericias'],
    vida: ['vida'],
    atributo: criando ? ['atributos'] : ['atributos', 'vida'],
    pericias: ['pericias'],
    treinamento: ['habilidades'],
    resumo: ['topo', 'vida', 'cerebro', 'atributos', 'pericias', 'habilidades'],
  };

  return {
    ativo: !!modo,
    modo,
    etapa,
    etapas,
    indice: Math.min(indice, etapas.length - 1),
    foco: modo ? FOCO[etapa] : null,
    previa,
    nivel,
    patamar,
    patamarNovo: modo === 'subir' && patamar.id !== patamarDoNivel(ficha.nivel).id,
    pronta: pronta[etapa],
    faltamPericias,
    totalPericias,
    faltamAumentos: AUMENTOS_INICIAIS - aumentosUsados,
    aumentaveis,
    vocacao,
    identidade,
    treinos,
    cartaEscolhida:
      etapa === 'perfil' ? identidade.profileId : etapa === 'vocacao' ? identidade.vocation || null : treinoEscolhido,
    vida,
    atributo,
    pericia,
    iniciar,
    cancelar: () => setModo(null),
    avancar: () => setIndice((i) => i + 1),
    voltar: () => setIndice((i) => Math.max(0, i - 1)),
    confirmar,
    tocarAtributo,
    tocarPericia,
    escolherCarta,
  };
}

export type LevelUp = ReturnType<typeof useLevelUp<FichaNivel<any>>>;
