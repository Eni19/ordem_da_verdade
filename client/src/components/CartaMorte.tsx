// Frente das cartas de Morte: o poder é jogado na própria carta, como nas de Sangue.
// Regra em utils/morte; o texto completo continua no verso.

import { useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import FrenteCarta from '@/components/FrenteCarta';
import DadoCarta from '@/components/DadoCarta';
import EspiralMorte from '@/components/EspiralMorte';
import { Botao, DadosDoTeste, useTique, type DadoAlvo, type Frente, type TesteNaMesa } from '@/components/PecasPoder';
import {
  ACOES_SURTO, ADIAR_FACES, DADO_DO_SURTO, adiar, guardarDado, menoresDados, podeUsarGuardado, type AcaoSurto, type MorteState,
} from '@/utils/morte';
import './poderes.css';

/** Osso: a cor dos dados de Morte. */
export const COR_MORTE = '#c3d8de';

export interface MorteNaFicha {
  estado: MorteState;
  nivel: number;
  /** O teste que ainda aceita troca de dado (null = nenhum). */
  teste: TesteNaMesa | null;
  onChange: (update: (m: MorteState) => MorteState) => void;
  /** A rodada virou: vale para todas as cartas e para o perfil. */
  onPassarRodada: () => void;
  /** Troca um dado do teste pelo guardado, que se gasta. */
  onUsarGuardado: (alvo: DadoAlvo) => void;
  onSurtar: (acao: AcaoSurto) => void;
  /** Põe o d6 de Exercitar ou Ler no próximo teste. */
  onUsarDadoDoSurto: () => void;
}

type Props = Frente & { morte: MorteNaFicha };

export default function CartaMorte({ poder, ...props }: Props & { poder: string }) {
  switch (poder) {
    case 'morte.escapar':
      return <Escapar {...props} />;
    case 'morte.potencial':
      return <Potencial {...props} />;
    case 'morte.surto':
      return <Surto {...props} />;
    default:
      return <Dilatacao {...props} />;
  }
}

function PassarRodada({ morte }: { morte: MorteNaFicha }) {
  return (
    <Botao onClick={morte.onPassarRodada} title="A rodada virou: vale para todas as cartas">
      Passar rodada
    </Botao>
  );
}

// ---------- Escapar da morte ----------

function Escapar({ morte, ...frente }: Props) {
  const { adiado, escapou } = morte.estado;
  const [nome, setNome] = useState('');
  const { mostrado, fase } = useTique(adiado?.conta);
  // a espiral aperta a cada rodada e toma a carta quando acontece
  const tinta = (
    <EspiralMorte
      arte={frente.arte}
      tinta={adiado ? 0.42 + (0.58 * (ADIAR_FACES - adiado.conta)) / ADIAR_FACES : 0}
      golpe={adiado ? (adiado.conta === 0 ? 2 : 1) : 0}
    />
  );

  if (!adiado) {
    return (
      <FrenteCarta
        {...frente}
        elemento="morte"
        tinta={tinta}
        dormente
        etiqueta={escapou ? 'Usado nesta cena' : 'Uma vez por cena'}
        acao={
          escapou ? (
            <p className="font-mono text-[11px] leading-snug text-white/80">Volta na próxima cena.</p>
          ) : (
            <form
              className="flex gap-1.5"
              onSubmit={(e) => {
                e.preventDefault();
                morte.onChange((m) => adiar(m, nome));
                setNome('');
              }}
            >
              <input className="carta-campo" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Adiar o quê?" aria-label="O que você adia (opcional)" maxLength={60} />
              <button type="submit" className="carta-botao !flex-none">Adiar</button>
            </form>
          )
        }
      />
    );
  }

  const { conta } = adiado;
  const agora = conta === 0;
  return (
    <FrenteCarta
      {...frente}
      elemento="morte"
      tinta={tinta}
      etiqueta={agora ? 'Acontece agora' : conta === 1 ? 'Falta 1 rodada' : `Faltam ${conta} rodadas`}
      acao={
        <>
          {adiado.nome && <div className="carta-nome" title={adiado.nome}>{adiado.nome}</div>}
          <div className="flex">
            {agora ? <Botao cheio onClick={() => morte.onChange((m) => ({ ...m, adiado: null }))}>Aconteceu</Botao> : <PassarRodada morte={morte} />}
          </div>
        </>
      }
    >
      <div className="carta-dado no-alto" data-quente={agora || undefined} data-fase={fase} role="img" aria-label={`Contagem: ${conta}`}>
        <DadoCarta faces={ADIAR_FACES} valor={mostrado ?? conta} cor={COR_MORTE} />
      </div>
      {!agora && (
        <button
          type="button"
          className="carta-fechar"
          onClick={() => morte.onChange((m) => ({ ...m, adiado: null, escapou: false }))}
          aria-label="Desfazer: devolve o uso da cena"
          title="Desfazer: devolve o uso da cena"
        >
          <X size={15} />
        </button>
      )}
    </FrenteCarta>
  );
}

// ---------- Potencial aprimorado ----------

function Potencial({ morte, ...frente }: Props) {
  const { guardado, trocou } = morte.estado;
  const { teste } = morte;
  // para qual teste o jogador abriu a troca
  const [trocando, setTrocando] = useState<number | null>(null);
  const { mostrado, fase } = useTique(guardado?.valor);
  // quanto mais o dado cresce, mais a espiral se fecha em volta dele
  const tinta = (
    <EspiralMorte arte={frente.arte} tinta={guardado ? 0.35 + (0.55 * guardado.valor) / guardado.faces : 0} golpe={guardado ? 1 : 0} />
  );

  if (!guardado) {
    return (
      <FrenteCarta
        {...frente}
        elemento="morte"
        tinta={tinta}
        dormente={!teste || trocou}
        etiqueta={trocou ? 'Usado nesta rodada' : teste ? 'Falhou? Guarde o menor' : 'Nada guardado'}
        acao={
          trocou ? (
            <div className="flex"><PassarRodada morte={morte} /></div>
          ) : teste ? (
            <div className="flex flex-wrap gap-1.5">
              <DadosDoTeste
                teste={{ ...teste, dados: menoresDados(teste.dados) }}
                cor={COR_MORTE}
                rotulo={(d) => `Guardar o ${d.valor} do d${d.faces}`}
                onEscolher={(d) => morte.onChange((m) => guardarDado(m, d, teste.id))}
              />
            </div>
          ) : (
            <p className="font-mono text-[11px] leading-snug text-white/80">Quando um teste falhar, guarde aqui o menor dado.</p>
          )
        }
      />
    );
  }

  const { faces, valor } = guardado;
  const podeUsar = podeUsarGuardado(morte.estado, teste?.id ?? null);
  const escolhendo = podeUsar && trocando === teste!.id;
  const cheio = valor === faces;
  return (
    <FrenteCarta
      {...frente}
      elemento="morte"
      tinta={tinta}
      etiqueta={escolhendo ? 'Trocar por qual?' : podeUsar ? 'Toque no dado para usar' : cheio ? 'No máximo' : `Cresce até ${faces}`}
      acao={
        escolhendo ? (
          <div className="flex flex-wrap gap-1.5">
            <DadosDoTeste
              teste={teste!}
              cor={COR_MORTE}
              rotulo={(d) => `Trocar o ${d.valor} do d${d.faces} pelo ${valor} guardado`}
              onEscolher={(d) => {
                morte.onUsarGuardado(d.alvo);
                setTrocando(null);
              }}
            />
            <Botao onClick={() => setTrocando(null)}>Deixar</Botao>
          </div>
        ) : (
          <div className="flex"><PassarRodada morte={morte} /></div>
        )
      }
    >
      <button
        type="button"
        className="carta-dado no-alto"
        data-quente={(podeUsar && !escolhendo) || undefined}
        data-fase={fase}
        disabled={!podeUsar}
        onClick={() => setTrocando(escolhendo ? null : teste!.id)}
        aria-label={`Dado guardado: ${valor} no d${faces}`}
        title={podeUsar ? 'Usar no lugar de um dado deste teste' : 'Serve em outro teste desta cena'}
      >
        <DadoCarta faces={faces} valor={mostrado ?? valor} cor={COR_MORTE} />
      </button>
      {!escolhendo && (
        <button type="button" className="carta-fechar" onClick={() => morte.onChange((m) => ({ ...m, guardado: null }))} aria-label="Soltar o dado" title="Soltar o dado">
          <X size={15} />
        </button>
      )}
    </FrenteCarta>
  );
}

// ---------- Surto temporal ----------

function Surto({ morte, ...frente }: Props) {
  const { surto, dadoDoSurto } = morte.estado;
  const [escolha, setEscolha] = useState<AcaoSurto | null>(null);
  const [surtouAgora, setSurtouAgora] = useState(false);
  const efeito = (id: AcaoSurto) =>
    id === 'descansar' ? `+${morte.nivel} PV` : id === 'relaxar' ? `+${morte.nivel} PD` : ACOES_SURTO.find((a) => a.id === id)!.nome;

  let etiqueta: string;
  let acao: ReactNode;
  if (surto) {
    etiqueta = 'Interlúdio: −1 ação';
    acao = (
      <>
        <div className="carta-cura" data-espera={surtouAgora || undefined}><b>{efeito(surto)}</b></div>
        <div className="flex">
          <Botao onClick={() => { setSurtouAgora(false); morte.onChange((m) => ({ ...m, surto: null })); }} title="O interlúdio chegou, com uma ação a menos: o surto volta">
            Interlúdio feito
          </Botao>
        </div>
      </>
    );
  } else {
    etiqueta = 'Uma vez entre interlúdios';
    acao = (
      <>
        <div className="grid grid-cols-2 gap-1 mb-1.5" role="radiogroup" aria-label="Ação de interlúdio">
          {ACOES_SURTO.filter((a) => !a.oculta).map(({ id, nome, texto }) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={escolha === id}
              className="carta-opcao"
              title={`${nome}: ${texto}`}
              aria-label={`${nome}: ${texto}`}
              onClick={() => setEscolha(escolha === id ? null : id)}
            >
              {nome}
            </button>
          ))}
        </div>
        <div className="flex">
          <Botao
            cheio={!!escolha}
            disabled={!escolha}
            onClick={() => {
              morte.onSurtar(escolha!);
              setSurtouAgora(true);
              setEscolha(null);
            }}
          >
            {escolha === 'descansar' || escolha === 'relaxar' ? `Agora: ${efeito(escolha)}` : 'Fazer agora'}
          </Botao>
        </div>
      </>
    );
  }

  return (
    <FrenteCarta
      {...frente}
      elemento="morte"
      dormente={!surto && !escolha && !dadoDoSurto}
      etiqueta={etiqueta}
      acao={acao}
      // a tinta que fica é a dívida com o próximo interlúdio
      tinta={<EspiralMorte arte={frente.arte} tinta={surto ? 0.5 : 0} golpe={surto ? 1 : 0} piscar />}
    >
      {dadoDoSurto && (
        <button
          type="button"
          className="carta-dado no-alto"
          onClick={morte.onUsarDadoDoSurto}
          aria-label={`Pôr o d${DADO_DO_SURTO} no próximo teste de ${dadoDoSurto}`}
          title={`Toque antes de um teste de ${dadoDoSurto}: o d${DADO_DO_SURTO} entra nele`}
        >
          <DadoCarta faces={DADO_DO_SURTO} valor={DADO_DO_SURTO} cor={COR_MORTE} />
        </button>
      )}
    </FrenteCarta>
  );
}

// ---------- Dilatação temporal ----------

// Sempre ativa: a ilustração respira devagar, e só a tentativa a mais pede um toque.
function Dilatacao({ morte, ...frente }: Props) {
  const { tentou } = morte.estado;
  return (
    <FrenteCarta
      {...frente}
      elemento="morte"
      lenta
      etiqueta="+1 tentativa de defesa"
      acao={
        <div className="flex">
          {tentou ? (
            <PassarRodada morte={morte} />
          ) : (
            <Botao onClick={() => morte.onChange((m) => ({ ...m, tentou: true }))} title="Quando o tempo for curto, uma vez por rodada: outra tentativa no que estiver fazendo. Não vale para ataques.">
              +1 tentativa
            </Botao>
          )}
        </div>
      }
      tinta={<EspiralMorte arte={frente.arte} tinta={tentou ? 0.6 : 0} golpe={tentou ? 1 : 0} centro={[0.56, 0.36]} />}
    />
  );
}
