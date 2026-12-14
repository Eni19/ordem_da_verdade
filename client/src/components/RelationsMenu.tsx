import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { INSANITY_DIE_FONT } from '@/utils/dice';
import { RELACAO_GRAUS, type RelacaoEfeito } from '@/data/relacoes';
import { efeitosDoGrau, grauInfo, resumoDoGrau, type Relacao } from '@/utils/relacoes';
import { MaosEFio } from './RelationsArt';

// Menu de um laço ("usar"): abre no lugar do quadro de relações, no molde do menu do coração da
// insanidade (HeartMenu): a arte no meio (as mãos chegando uma à outra e o fio acendendo), o laço
// no alto e os efeitos embaixo, em Bebas, entrando em mola. Tocar fora dos textos fecha. A regra
// fica em utils/relacoes; aqui é só apresentação.

export interface CarimboRelacao {
  key: number;
  titulo: string;
  sub: string;
}

interface RelationsMenuProps {
  r: Relacao;
  carimbo: CarimboRelacao | null;
  apagando: boolean;
  onFechar: () => void;
  onUsar: (efeito: RelacaoEfeito) => void;
  onDesistir: () => void;
  onApagar: () => void;
}

const dieFont = { fontFamily: INSANITY_DIE_FONT };
const TILTS = [-2, 1.5, -1, 2];

/** Título, dado e legenda de cada efeito. */
function rotuloEfeito(efeito: RelacaoEfeito, r: Relacao): { titulo: string; dado: string; legenda: string } {
  const info = grauInfo(r.grau);
  const nome = r.nome.trim() || 'a pessoa';
  switch (efeito) {
    case 'teste':
      return { titulo: 'Meu teste', dado: `+d${info.dado}`, legenda: `soma 1d${info.dado} no seu próximo teste` };
    case 'ajudar':
      return { titulo: `Ajudar ${nome}`, dado: `+d${info.dado}`, legenda: `soma 1d${info.dado} no seu teste de ajuda` };
    case 'motivar':
      return {
        titulo: `Motivar ${nome}`,
        dado: (info.motivar ?? []).map((d) => `d${d}`).join('+'),
        legenda: `${nome} recupera determinação · gasta sua ação`,
      };
    case 'acao-extra':
      return { titulo: 'Ação extra', dado: '', legenda: `ganha uma ação extra para ajudar ${nome}` };
  }
}

export default function RelationsMenu({ r, carimbo, apagando, onFechar, onUsar, onDesistir, onApagar }: RelationsMenuProps) {
  const info = grauInfo(r.grau);
  const nome = r.nome.trim() || 'sem nome';
  const parar = (e: React.MouseEvent) => e.stopPropagation();

  return (
    <motion.div
      className="absolute inset-0 overflow-hidden flex flex-col justify-between select-none"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.25 } }}
      onClick={onFechar}
    >
      {/* A arte, no meio: na horizontal no quadro largo, na diagonal (como foi desenhada) no quadro alto */}
      <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
        <div className="hidden lg:flex w-full h-full items-center justify-center">
          <MaosEFio posicao="horizontal" toque={carimbo?.key ?? 0} />
        </div>
        <div className="flex lg:hidden w-full h-full items-center justify-center">
          <MaosEFio posicao="diagonal" toque={carimbo?.key ?? 0} />
        </div>
      </div>

      {/* O laço, no alto */}
      <motion.div
        className="relative text-center pt-1 px-16"
        onClick={parar}
        initial={{ y: -18, opacity: 0, filter: 'blur(6px)' }}
        animate={{ y: 0, opacity: 1, filter: 'blur(0px)' }}
        transition={{ delay: 0.3, duration: 0.45 }}
      >
        <div className="font-mono text-[9px] uppercase tracking-[0.3em] text-white/55">
          {info.nome} · grau {r.grau} de {RELACAO_GRAUS.length}
        </div>
        <div className="heart-glitch heart-option font-display text-3xl sm:text-4xl uppercase leading-none text-white mt-1 truncate" data-text={nome}>
          {nome}
        </div>
        <div className="mt-1 flex items-center justify-center gap-2 font-mono text-[10px] uppercase tracking-[0.12em] text-white/70 heart-option">
          <span style={dieFont} className="text-base leading-none normal-case text-(--rel-accent)">
            d{info.dado}
          </span>
          <span>{resumoDoGrau(r.grau)}</span>
        </div>
        {r.dadoPendente && !carimbo && (
          <div className="mt-1.5 flex items-center justify-center gap-2 font-mono text-[9px] uppercase tracking-[0.18em] text-(--rel-accent) heart-option">
            <span>
              <span style={dieFont} className="text-sm normal-case">
                +d{r.dadoPendente}
              </span>{' '}
              no próximo teste
            </span>
            <button type="button" onClick={onDesistir} className="uppercase tracking-[0.18em] text-white/60 hover:text-white underline underline-offset-2">
              desistir
            </button>
          </div>
        )}
      </motion.div>

      {/* Os efeitos, embaixo; ao escolher, o carimbo toma o lugar deles */}
      <div className="relative pb-1" onClick={parar}>
        <AnimatePresence mode="wait">
          {carimbo ? (
            <motion.button
              type="button"
              key={carimbo.key}
              onClick={onFechar}
              className="block w-full text-center"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              aria-label="Fechar"
            >
              <motion.div
                className="heart-glitch heart-option font-display text-5xl sm:text-6xl uppercase leading-none text-white"
                data-text={carimbo.titulo}
                initial={{ scale: 1.35, filter: 'blur(10px)' }}
                animate={{ scale: 1, filter: 'blur(0px)' }}
                transition={{ duration: 0.5, ease: [0.2, 0.8, 0.2, 1] }}
              >
                {carimbo.titulo}
              </motion.div>
              {carimbo.sub && (
                <motion.div
                  className="inline-block font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-black bg-(--rel-accent) px-2 py-0.5 mt-2"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.25 }}
                >
                  {carimbo.sub}
                </motion.div>
              )}
            </motion.button>
          ) : (
            <motion.div
              key="efeitos"
              className="flex flex-col items-center gap-0.5 sm:gap-1.5 lg:grid lg:grid-cols-2 lg:gap-x-10 lg:gap-y-1 lg:justify-items-center"
              exit={{ opacity: 0, transition: { duration: 0.15 } }}
            >
              {efeitosDoGrau(r.grau).map((efeito, i) => {
                const { titulo, dado, legenda } = rotuloEfeito(efeito, r);
                return (
                  <motion.button
                    key={efeito}
                    type="button"
                    onClick={() => onUsar(efeito)}
                    className="heart-option group relative max-w-full px-3 py-0.5 text-center"
                    style={{ rotate: `${TILTS[i % TILTS.length]}deg` }}
                    initial={{ y: 24, opacity: 0, scale: 0.9 }}
                    animate={{ y: 0, opacity: 1, scale: 1 }}
                    transition={{ delay: 0.45 + i * 0.09, type: 'spring', stiffness: 260, damping: 18 }}
                  >
                    <span className="flex items-baseline justify-center gap-2 min-w-0">
                      <span className="font-display text-xl sm:text-2xl uppercase leading-none text-white group-hover:text-(--rel-accent) transition-colors truncate">
                        {titulo}
                      </span>
                      {dado && (
                        <span className="shrink-0 text-base leading-none text-(--rel-accent)" style={dieFont}>
                          {dado}
                        </span>
                      )}
                    </span>
                    <span className="block font-mono text-[9px] uppercase tracking-widest text-(--rel-accent) truncate">{legenda}</span>
                  </motion.button>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Cantos: apagar o laço (dois toques) e fechar */}
      <motion.button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onApagar();
        }}
        className={`absolute top-1 left-0 font-mono text-[9px] uppercase tracking-[0.18em] ${
          apagando ? 'text-black bg-(--rel-accent) px-1.5 py-0.5' : 'text-white/40 hover:text-(--rel-accent)'
        }`}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5 }}
      >
        {apagando ? 'tocar de novo: apagar' : 'apagar laço'}
      </motion.button>
      <motion.button
        type="button"
        onClick={onFechar}
        className="absolute top-0 right-0 p-1 text-white/70 hover:text-(--rel-accent)"
        title="Voltar ao quadro"
        aria-label="Fechar"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5 }}
      >
        <X size={18} />
      </motion.button>
    </motion.div>
  );
}
