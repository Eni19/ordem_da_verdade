// A resposta da Expansão de conhecimento: o olho engole os pares, se abre enorme, encara, e a pupila se
// dilata até caber nela o que o Outro Lado mostra. Um par: uma pupila. Dois pares: a pupila se parte em
// oito, o símbolo de Conhecimento, com uma resposta em cada metade. Sem par, o olho se fecha.

import { useEffect, useState, type CSSProperties } from 'react';
import EfeitoDaArte, { faixa, suave, useDepoisDoGolpe, type Efeito, type Quadro } from '@/components/EfeitoDaArte';
import { sinaisParaLetras, texturaDeSinais } from '@/components/EscritaConhecimento';
import { outroLadoPergunta, respostas } from '@/utils/conhecimento';

const FRAGMENT = /* glsl */ `
  uniform sampler2D uSinais;
  uniform float uDuas;      // a pupila se parte em oito
  uniform float uIra;       // o Outro Lado também pergunta: o olho se injeta
  uniform float uTinta;
  uniform float uSombra;    // o resto da carta escurece
  uniform float uAbre;      // pálpebras
  uniform float uPupila;    // dilatação
  uniform float uOlhar;
  uniform float uGiro;

  float oito(vec2 p, float t) {
    float a = 0.65;
    p = mat2(cos(a), sin(a), -sin(a), cos(a)) * p;
    float d = min(length(p - vec2(0.0, 0.62 * t)), length(p + vec2(0.0, 0.62 * t))) - 0.52 * t;
    return min(d, max(abs(p.x) - 0.2 * t, abs(p.y) - 0.62 * t));
  }
  // a pupila dilatada: um círculo, ou dois lóbulos largos ligados
  float dilatada(vec2 p) {
    if (uDuas < 0.5) return length(p) - 0.285;
    vec2 raio = vec2(0.3, 0.147);
    float a = (length((p - vec2(0.0, 0.15)) / raio) - 1.0) * 0.17;
    float b = (length((p + vec2(0.0, 0.15)) / raio) - 1.0) * 0.17;
    float h = clamp(0.5 + 0.5 * (b - a) / 0.03, 0.0, 1.0);
    return mix(b, a, h) - 0.03 * h * (1.0 - h);
  }

  void main() {
    vec2 p = vec2((vUv.x - uCentro.x) * uAspecto, vUv.y - uCentro.y);
    vec2 e = p + (vec2(ruido(p * 20.0 + uSemente), ruido(p * 20.0 + 9.0 + uSemente)) - 0.5) * 0.008;
    vec3 cor = vec3(0.012, 0.006, 0.004);
    float opaco = uSombra;

    // a abertura entre as pálpebras passa das bordas da carta
    float x = clamp(abs(e.x) / 0.47, 0.0, 1.0);
    float curva = pow(1.0 - x * x, 0.72);
    // ao se fechar, a linha das pálpebras cai em arco
    float y = e.y + 0.05 * curva * (1.0 - uAbre);
    float d = 0.375 * uAbre * curva - abs(y);

    // pálpebras: pele em dobras, riscada a nanquim; fechadas, elas se encontram numa linha
    float pele = mix(y > 0.0 ? 0.25 : 0.17, 0.15, uAbre) * curva * uTinta;
    if (d <= 0.0 && -d < pele) {
      float v = -d / pele;
      // cada dobra é um traço que engrossa e afina, mais aberto quanto mais longe da linha
      float ondas = v * 5.5 + (ruido(vec2(e.x * 4.0, sign(y) * 3.0)) - 0.5) * 0.8;
      float traco = 0.02 + 0.3 * smoothstep(0.25, 0.8, ruido(vec2(e.x * 7.0, floor(ondas) * 5.0 + sign(y))));
      float dobra = smoothstep(traco, traco * 0.4, abs(fract(ondas) - 0.5));
      // hachura fina, em leque, saindo da linha
      float risco = smoothstep(0.55, 0.68, ruido(vec2(e.x * (95.0 - 45.0 * v), v * 3.0 + sign(y) * 7.0)));
      vec3 carne = mix(vec3(0.62, 0.42, 0.17), vec3(0.2, 0.11, 0.035), smoothstep(0.0, 0.75, v));
      carne = mix(carne, vec3(0.04, 0.017, 0.005), max(dobra, risco * 0.7));
      carne *= smoothstep(0.0, 0.012, -d - 0.004 * (1.0 - uAbre));
      float a = smoothstep(1.0, 0.72, v);
      cor = mix(cor, carne, a);
      opaco = max(opaco, a);
    }

    if (d > 0.0) {
      vec2 o = e - vec2(uOlhar * 0.13 * (1.0 - uPupila), 0.0);
      float ro = length(o);
      float iris = mix(0.17, 0.47, uPupila);
      float dp = mix(oito(o, 0.07), dilatada(e), uPupila);

      vec3 globo = mix(vec3(0.97, 0.9, 0.7), vec3(0.4, 0.22, 0.07), smoothstep(0.12, 0.42, length(e)));
      float ang = atan(e.y * 1.3, e.x);
      float torto = (ruido(e * 18.0 + 5.0) - 0.5) * 0.9;
      float veia = smoothstep(0.07 + uIra * 0.06, 0.0, abs(ruido(vec2(ang * 5.0 + torto, length(e) * 4.0)) - 0.5)) + 0.6 * smoothstep(0.05, 0.0, abs(ruido(vec2(ang * 13.0 + torto * 2.0, length(e) * 7.0 + 4.0)) - 0.5));
      globo = mix(globo, vec3(0.55, 0.07, 0.02), clamp(veia, 0.0, 1.0) * smoothstep(0.12, 0.26, length(e)) * 0.9);

      // a íris, em fibras que correm para a pupila
      float raios = ruido(vec2(atan(o.y, o.x) * 26.0, ro * 14.0)) * 0.65 + ruido(vec2(atan(o.y, o.x) * 60.0, ro * 30.0)) * 0.35;
      vec3 claro = mix(vec3(1.0, 0.82, 0.24), vec3(1.0, 0.36, 0.12), uIra);
      vec3 escuro = mix(vec3(0.5, 0.26, 0.0), vec3(0.4, 0.02, 0.01), uIra);
      vec3 fibras = mix(claro, escuro, smoothstep(0.25, 0.75, raios));
      fibras = mix(fibras, vec3(0.06, 0.02, 0.0), smoothstep(0.58, 0.66, raios) * 0.8);
      globo = mix(globo, fibras, smoothstep(iris, iris - 0.006, ro));
      globo = mix(globo, vec3(0.07, 0.025, 0.0), smoothstep(0.013, 0.006, abs(ro - iris)));

      // a escrita dos anéis corre em volta da pupila
      float v = (dp - 0.004) / 0.052;
      if (v > 0.0 && v < 1.0) {
        float n = 30.0;
        float a = fract(atan(e.x, e.y) / 6.28318 + uGiro);
        float casa = floor(a * n);
        float h = hash(vec2(casa, 5.0 + (uGiro > 0.0 ? uSemente : 0.0)));
        float qual = h < 0.13 ? 63.0 : floor(h * 62.0);
        vec2 g = clamp((vec2(fract(a * n), v) - 0.5) * vec2(1.1, 1.35) + 0.5, 0.02, 0.98);
        float sinal = texture2D(uSinais, (vec2(mod(qual, 8.0), floor(qual / 8.0)) + g) / 8.0).r;
        vec3 fita = mix(vec3(0.05, 0.02, 0.0), mix(vec3(1.0, 0.86, 0.45), vec3(1.0, 0.5, 0.3), uIra), sinal);
        globo = mix(globo, fita, uPupila * smoothstep(1.0, 0.94, v));
      }
      globo = mix(globo, vec3(0.012, 0.005, 0.002), smoothstep(0.006, 0.0, dp));

      // sombra da pálpebra de cima
      globo *= mix(0.25, 1.0, smoothstep(0.0, 0.07, d));
      cor = globo * smoothstep(0.0, 0.01, d);
      opaco = 1.0;
    }

    gl_FragColor = vec4(cor * opaco, opaco);
  }
`;

const nada: Quadro = { tinta: 0, sombra: 0, abre: 0, pupila: 0, olhar: 0, giro: 0 };
const CHOQUE_MS = 2300;
const PASSO_MS = 480;
/** Quando a resposta começa a se escrever: na pupila já dilatada, ou no olho que acabou de se fechar. */
const ESCREVE_MS = 1500;
const CALA_MS = 1950;

function criarEfeito(duas: boolean, ira: boolean, silencio: boolean): Efeito {
  const repouso = (tinta: number): Quadro => (tinta > 0 ? { ...nada, tinta: 1, sombra: 0.72, abre: silencio ? 0 : 1, pupila: silencio ? 0 : 1 } : nada);
  return {
    fragment: FRAGMENT,
    uniforms: () => ({ uSinais: { value: texturaDeSinais() }, uDuas: { value: duas ? 1 : 0 }, uIra: { value: ira ? 1 : 0 } }),
    repouso,
    choque: (ms) => {
      const t = ms / 1000;
      const abre = Math.pow(faixa(t, 0.36, 0.5), 0.6);
      const dilata = faixa(t, 1.12, 1.5);
      return {
        tinta: faixa(t, 0.2, 0.4),
        sombra: 0.72 * suave(faixa(t, 0, 0.4)),
        // sem resposta, a pálpebra desce devagar, em dois tempos
        abre: silencio ? abre * (1 - 0.45 * suave(faixa(t, 1.25, 1.5)) - 0.55 * suave(faixa(t, 1.65, 1.95))) : abre,
        pupila: silencio ? 0 : suave(dilata) + 0.06 * Math.sin(Math.PI * faixa(t, 1.4, 1.7)),
        olhar: t < 0.68 ? -0.9 : t < 0.86 ? 0.8 : 0,
        giro: t < 1.95 ? -0.35 * (1 - Math.pow(1 - faixa(t, 1.1, 1.95), 3)) + 0.3501 : 0,
      };
    },
    choqueMs: CHOQUE_MS,
    // o olho se fecha e a pele volta a ser ilustração
    passo: (ms) => {
      const t = ms / PASSO_MS;
      const aberto = repouso(1);
      const some = 1 - faixa(t, 0.6, 1);
      return { ...aberto, tinta: some, sombra: aberto.sombra * some, abre: aberto.abre * (1 - Math.pow(faixa(t, 0, 0.5), 2)) };
    },
    passoMs: PASSO_MS,
    intervalo: 33,
  };
}
// constantes do módulo: trocar de efeito refaz a cena
const EFEITOS = { uma: criarEfeito(false, false, false), umaIra: criarEfeito(false, true, false), duas: criarEfeito(true, false, false), silencio: criarEfeito(false, false, true) };
/** Altura do olho na carta, sem par, com um e com dois (com três iguais, sobe para caber a cobrança). */
const CENTROS = [0.24, 0.33, 0.305];
/** Quanto o olho leva para se fechar quando a pergunta termina. */
export const OLHO_SE_FECHA_MS = PASSO_MS;

/** Como cada resposta chega a quem perguntou. */
const VERBOS: Record<number, string> = { 6: 'Você vê', 5: 'Você vê', 4: 'Você ouve', 3: 'Você sente', 2: 'Você sente', 1: 'Você sente' };

/** `aberto`: a resposta está na carta. `golpe` sobe a cada revelação (0 = já estava lá ao abrir a ficha). */
export default function OlhoResponde({ arte, dados, aberto, golpe }: { arte: string; dados: number[]; aberto: boolean; golpe: number }) {
  const lista = respostas(dados);
  const efeito = !lista.length ? EFEITOS.silencio : lista.length > 1 ? EFEITOS.duas : outroLadoPergunta(dados) ? EFEITOS.umaIra : EFEITOS.uma;
  return <EfeitoDaArte arte={arte} tinta={aberto ? 1 : 0} golpe={golpe} centro={[0.5, efeito === EFEITOS.umaIra ? 0.29 : CENTROS[Math.min(2, lista.length)]]} efeito={efeito} />;
}

/** O texto que se escreve dentro da pupila; fica por cima dos rótulos da carta. */
export function RespostaNaPupila({ dados, aberto, golpe }: { dados: number[]; aberto: boolean; golpe: number }) {
  const lista = respostas(dados);
  // aberta já respondida, a carta não escreve de novo
  const chegou = golpe > 0;
  const escreve = useDepoisDoGolpe(golpe, lista.length ? ESCREVE_MS : CALA_MS) && aberto;
  return (
    <div className="olho-resposta" data-quantas={lista.length} data-ira={outroLadoPergunta(dados) || undefined} aria-live="assertive">
      {escreve && (lista.length ? lista : [null]).map((r, i) => {
        const sentido = r ? r.sentido.replace(' ligada à resposta', '') : 'Silêncio';
        return (
          <p key={r?.numero ?? 0} data-longo={sentido.length > 12 || undefined}>
            {r && <small style={{ animationDelay: `${i * 700}ms` } as CSSProperties}>{VERBOS[r.numero]}</small>}
            <Escrito texto={sentido} atraso={chegou ? i * 700 : null} />
          </p>
        );
      })}
    </div>
  );
}

const TIQUE_MS = 75;

/** As palavras chegam na escrita dos anéis e cada sinal vira letra. `atraso` null: já escrito. */
function Escrito({ texto, atraso }: { texto: string; atraso: number | null }) {
  const fim = 7 + texto.length;
  const [tique, setTique] = useState(() => (atraso === null || window.matchMedia('(prefers-reduced-motion: reduce)').matches ? fim : -atraso / TIQUE_MS));
  const acabou = tique >= fim;
  useEffect(() => {
    if (acabou) return;
    const t = window.setInterval(() => setTique((n) => n + 1), TIQUE_MS);
    return () => window.clearInterval(t);
  }, [acabou]);
  let n = 0;
  return (
    <strong aria-label={texto} style={{ '--sinais': acabou ? undefined : `url(${sinaisParaLetras()})` } as CSSProperties}>
      {texto.split(' ').map((palavra, p) => (
        <span key={p} aria-hidden>
          {palavra.split('').map((letra, l) => {
            const i = n++;
            const virou = tique >= 6 + ((i * 5) % texto.length);
            const sinal = Math.abs(Math.floor(tique / 2) * 7 + i * 13) % 63;
            return (
              <i key={l} data-sinal={(!virou && tique >= i * 0.35) || undefined} data-vazio={!virou || undefined} style={virou ? undefined : { '--x': sinal % 8, '--y': Math.floor(sinal / 8) } as CSSProperties}>
                {letra}
              </i>
            );
          })}
        </span>
      ))}
    </strong>
  );
}
