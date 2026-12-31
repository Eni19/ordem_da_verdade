// Ilustrações próprias das cartas de habilidade (em client/public/skills/<perfil>/).
// As cartas usam cópias .webp (no máximo 640 px de altura) geradas dos originais do autor,
// que ficam na mesma pasta. Habilidade sem imagem aqui usa a arte gerada por semente
// (components/skillCardCanvas.ts). Sobras sem habilidade: impeto10, analista10 e o recorte GZW2.

export const SKILL_ART: Record<string, string> = {
  'executor.impeto': '/skills/impeto/impeto1.webp',
  'executor.carregar-impeto': '/skills/impeto/impeto6.webp',
  'executor.estoico': '/skills/impeto/impeto7.webp',
  'executor.forca-bruta': '/skills/impeto/impeto4.webp',
  'executor.impeto-controlado': '/skills/impeto/impeto2.webp',
  'executor.impeto-fervilhante': '/skills/impeto/impeto8.webp',
  'executor.incansavel': '/skills/impeto/impeto3.webp',
  'executor.retaliacao': '/skills/impeto/impeto5.webp',
  'executor.tenacidade': '/skills/impeto/impeto9.webp',
  'analista.analise': '/skills/analista/analista1.webp',
  'analista.amor-pela-descoberta': '/skills/analista/analista2.webp',
  'analista.analise-instintiva': '/skills/analista/analista3.webp',
  'analista.analise-rapida': '/skills/analista/analista4.webp',
  'analista.leitura-de-combate': '/skills/analista/analista5.webp',
  'analista.olhar-infalivel': '/skills/analista/analista6.webp',
  'analista.ponto-fraco': '/skills/analista/analista7.webp',
  'analista.prever-ataque': '/skills/analista/analista8.webp',
  'analista.racionalidade-inflexivel': '/skills/analista/analista9.webp',
  'vigilante.prontidao': '/skills/vigilante/vigilante1.webp',
  'vigilante.antecipacao-tatica': '/skills/vigilante/vigilante2.webp',
  'vigilante.aproveitar-brecha': '/skills/vigilante/vigilante3.webp',
  'vigilante.ecletico': '/skills/vigilante/vigilante4.webp',
  'vigilante.esquiva': '/skills/vigilante/vigilante5.webp',
  'vigilante.guardiao': '/skills/vigilante/vigilante6.webp',
  'vigilante.interrupcao-estrategica': '/skills/vigilante/vigilante7.webp',
  'vigilante.planejamento-defensivo': '/skills/vigilante/vigilante9.webp',
  'vigilante.varredura-ampla': '/skills/vigilante/vigilante10.webp',
  // naipe de Copas = Sangue; os originais inteiros (.jpg) ficam na mesma pasta
  'sangue.arma': '/skills/sangue/nove-de-copas.webp',
  'sangue.fervente': '/skills/sangue/as-de-copas.webp',
  'sangue.vivo': '/skills/sangue/dama-de-copas.webp',
  'sangue.presa': '/skills/sangue/quatro-de-copas.webp',
  // naipe de Espadas = Morte
  'morte.escapar': '/skills/morte/dez-de-espadas.webp',
  'morte.potencial': '/skills/morte/as-de-espadas.webp',
  'morte.surto': '/skills/morte/valete-de-espadas.webp',
  'morte.dilatacao': '/skills/morte/dama-de-espadas.webp',
  // naipe de Ouros = Conhecimento
  'conhecimento.precognicao': '/skills/conhecimento/dama-de-ouros.webp',
  'conhecimento.visao': '/skills/conhecimento/sete-de-ouros.webp',
  'conhecimento.sensitivo': '/skills/conhecimento/valete-de-ouros.webp',
  'conhecimento.expansao': '/skills/conhecimento/as-de-ouros.webp',
  // naipe de Paus = Energia; aqui a .webp é um recorte mais fechado da .jpg
  'energia.afortunado': '/skills/energia/tres-de-paus.webp',
  'energia.sorte': '/skills/energia/cinco-de-paus.webp',
  'energia.causalidade': '/skills/energia/oito-de-paus.webp',
  'energia.numero': '/skills/energia/sete-de-paus.webp',
};
