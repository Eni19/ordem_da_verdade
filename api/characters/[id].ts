/**
 * Função da Vercel: delega para o mesmo app Express de server/app.ts,
 * para que as rotas existam num lugar só.
 *
 * ATENÇÃO: o banco agora é um arquivo SQLite local. Na Vercel o disco das
 * funções é temporário, então as fichas NÃO persistem lá. Ver PROJECT.md
 * (decisão de hospedagem) antes de publicar.
 */
export { default } from "../../server/app.js";
