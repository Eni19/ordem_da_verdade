// O que está tapado por um painel não precisa se mexer: dados, cérebro e gradiente perguntam aqui antes
// de desenhar o repouso. Ao tirar a tampa, tudo volta na hora.

const tampas = new Set<HTMLElement>();
const RECONFERE_MS = 400;

/** Use como `ref` de um painel quase opaco: enquanto ele existir, o que está atrás fica parado. */
export function cobrirFundo(el: HTMLElement | null) {
  if (!el) return;
  tampas.add(el);
  return () => {
    tampas.delete(el);
  };
}

/** Pergunta barata, para chamar a cada quadro: `el` está inteiro atrás de um painel? */
export function vigiarFundo(el: HTMLElement) {
  let conferir = 0;
  let tapado = false;
  return (agora: number) => {
    if (!tampas.size) {
      conferir = 0;
      return (tapado = false);
    }
    if (agora < conferir) return tapado;
    conferir = agora + RECONFERE_MS;
    const e = el.getBoundingClientRect();
    tapado = Array.from(tampas).some((tampa) => {
      if (tampa.contains(el)) return false;
      const t = tampa.getBoundingClientRect();
      return e.left >= t.left - 1 && e.right <= t.right + 1 && e.top >= t.top - 1 && e.bottom <= t.bottom + 1;
    });
    return tapado;
  };
}
