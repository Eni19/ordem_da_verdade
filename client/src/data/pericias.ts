// Lista fixa de perícias do sistema do autor.
// Fonte: docs/regras/engenharia-reversa/02-pericias.md.
// Aptidão e Ofício têm campos: cada personagem escolhe UM campo para a perícia.

export type PericiaAttribute = 'físico' | 'mental' | 'emoção';

export interface PericiaField {
  id: string;
  name: string;
  description: string;
}

export interface PericiaDefinition {
  id: string;
  name: string;
  attribute: PericiaAttribute; // atributo-base
  description: string;
  fields?: PericiaField[]; // Aptidão / Ofício: o personagem escolhe um
}

export const PERICIA_CATALOG: PericiaDefinition[] = [
  { id: 'acrobacia', name: 'Acrobacia', attribute: 'físico', description: 'Movimentos ágeis, piruetas, equilibrar-se.' },
  { id: 'animais', name: 'Animais', attribute: 'emoção', description: 'Manejar animais, acalmar feras, cavalgar.' },
  {
    id: 'aptidao',
    name: 'Aptidão',
    attribute: 'mental',
    description: 'Conhecimento em um campo específico.',
    fields: [
      { id: 'artes', name: 'Artes', description: 'Formas de arte, como música, dança, escrita, pintura, atuação e outras.' },
      { id: 'atualidades', name: 'Atualidades', description: 'Assuntos gerais, como esporte, entretenimento e cultura popular.' },
      { id: 'burocracia', name: 'Burocracia', description: 'Direito, política, economia, contabilidade e estruturas governamentais e corporativas.' },
      { id: 'exatas', name: 'Exatas', description: 'Ciências exatas, como matemática, física, química, biologia, astronomia e geologia.' },
      { id: 'humanas', name: 'Humanas', description: 'Ciências humanas, como história, geografia, filosofia, sociologia, teologia e linguística.' },
      { id: 'tatica', name: 'Tática', description: 'Educação militar e estratégica.' },
    ],
  },
  { id: 'atletismo', name: 'Atletismo', attribute: 'físico', description: 'Correr, escalar, nadar, remar, saltar.' },
  { id: 'crime', name: 'Crime', attribute: 'físico', description: 'Furtar objetos, abrir fechaduras, falsificar pergaminhos.' },
  { id: 'disciplina', name: 'Disciplina', attribute: 'emoção', description: 'Estudar, meditar, resistir a traumas e sustos.' },
  { id: 'enganacao', name: 'Enganação', attribute: 'emoção', description: 'Mentir, disfarçar-se, espalhar boatos, seduzir.' },
  { id: 'furtividade', name: 'Furtividade', attribute: 'físico', description: 'Esconder-se, andar sem ser visto ou ouvido, preparar emboscadas.' },
  { id: 'intimidar', name: 'Intimidar', attribute: 'emoção', description: 'Assustar pessoas, coagi-las a fazerem o que você quer.' },
  { id: 'intuicao', name: 'Intuição', attribute: 'emoção', description: '"Sexto sentido" para analisar pessoas e ambientes.' },
  { id: 'luta', name: 'Luta', attribute: 'físico', description: 'Atacar desarmado ou com armas corpo a corpo.' },
  { id: 'medicina', name: 'Medicina', attribute: 'mental', description: 'Primeiros socorros, conhecimento de ervas curativas, tratamentos.' },
  { id: 'ocultismo', name: 'Ocultismo', attribute: 'mental', description: 'Conhecimento sobre magia e o paranormal.' },
  {
    id: 'oficio',
    name: 'Ofício',
    attribute: 'mental',
    description: 'Técnicas específicas para fabricar e consertar itens.',
    fields: [
      { id: 'alquimia', name: 'Alquimia', description: 'Produção de poções, óleos e elixires.' },
      { id: 'carpintaria', name: 'Carpintaria', description: 'Produção e reparo de objetos de madeira.' },
      { id: 'metalurgia', name: 'Metalurgia', description: 'Produção de objetos de metal.' },
    ],
  },
  { id: 'percepcao', name: 'Percepção', attribute: 'mental', description: 'Notar coisas através de visão, audição e olfato, revistar lugares.' },
  { id: 'persuasao', name: 'Persuasão', attribute: 'emoção', description: 'Convencer pessoas com retórica e argumentos.' },
  { id: 'pesquisar', name: 'Pesquisar', attribute: 'mental', description: 'Pesquisar selos e pergaminhos, analisar evidências.' },
  { id: 'pontaria', name: 'Pontaria', attribute: 'físico', description: 'Atacar com armas de arremesso ou de disparo.' },
  { id: 'sobrevivencia', name: 'Sobrevivência', attribute: 'mental', description: 'Montar acampamento, rastrear presas, guiar-se pelas estrelas.' },
  // Atributo-base não informado pelo autor; Mente provisoriamente (ver 02-pericias.md)
  { id: 'tecnologia', name: 'Tecnologia', attribute: 'mental', description: 'Operar dispositivos tecnológicos, hackear redes.' },
  { id: 'vigor', name: 'Vigor', attribute: 'físico', description: 'Manter o fôlego, resistir a venenos, suportar ferimentos.' },
];

export const findPericiaDefinition = (id: string | undefined) =>
  PERICIA_CATALOG.find((p) => p.id === id);

export const findPericiaField = (definition: PericiaDefinition | undefined, fieldId: string | undefined) =>
  definition?.fields?.find((f) => f.id === fieldId);

/** Nome para exibir e rolar: "Aptidão (Exatas)", "Luta". Sem campo escolhido: só "Aptidão". */
export function periciaLabel(definition: PericiaDefinition, fieldId?: string): string {
  const field = findPericiaField(definition, fieldId);
  return field ? `${definition.name} (${field.name})` : definition.name;
}

// Perícias usadas por regras da ficha
export const PERICIA_IDS = {
  bloqueio: 'vigor',
  esquiva: 'acrobacia',
  aparar: 'luta',
  rituais: 'ocultismo',
} as const;
