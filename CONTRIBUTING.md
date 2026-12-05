# CONTRIBUTING.md

Como trabalhar neste repositório — vale para pessoas e para agentes de IA.

## Ambiente

1. Node 20+ e pnpm (`corepack enable` ou `npm i -g pnpm`).
2. `pnpm install`
3. Para a nuvem: crie `.env` na raiz com `TURSO_DATABASE_URL` e `TURSO_AUTH_TOKEN` (peça ao dono do projeto; **nunca commite**).
4. `pnpm dev` (front em :3000) e, se precisar da API, `pnpm dev:server` (:3005) em outro terminal.

## Branches

```
main   ← produção (deploy da Vercel). Só recebe merge de dev.
dev    ← integração. Base de todo trabalho novo.
  └─ feat/<assunto>   nova funcionalidade   (ex.: feat/perfis-psicologicos)
  └─ fix/<assunto>    correção              (ex.: fix/autosave-sobrescreve-ficha)
  └─ docs/<assunto>   só documentação
  └─ chore/<assunto>  limpeza, dependências, configuração
```

- Crie a branch a partir de `dev` atualizada; abra o PR **para `dev`**.
- `dev` → `main` quando um conjunto de mudanças estiver testado no navegador (desktop e celular).
- Branches antigas de feature (como `atributos-dados-holograficos`) podem ser apagadas depois de incorporadas em `dev`.

## Commits

- Em português, minúsculas, descrevendo o que muda na ficha — no estilo do histórico:
  `vitalidade com marcos de ferimento, vocacao e dado de sanidade`
- Opcionalmente com prefixo de tipo: `fix: auto-save nao sobrescreve ficha ao recarregar`.
- Um assunto por commit. Não misture refatoração com regra nova.
- Commits feitos por agentes de IA levam a linha `Co-Authored-By` do agente.

## Checklist do PR

- [ ] `pnpm check` não aumentou a contagem de erros (baseline em `AGENTS.md`)
- [ ] `pnpm build` passa
- [ ] Testado no navegador, incluindo viewport de celular (375px) se mexeu em layout
- [ ] Se tocou na ficha: salvar → recarregar → valor continua; exportar JSON → importar → valor continua
- [ ] `CONTEXT.md` atualizado se mudou regra, modelo de dados ou persistência
- [ ] `PROJECT.md` atualizado se fechou item do roadmap, tomou decisão ou achou bug

## Receita: adicionar (ou renomear) um campo da ficha

Enquanto a persistência não for unificada (ver `PROJECT.md`, Fase 1), um campo novo precisa passar por **todos** estes pontos em `client/src/pages/CharacterSheet.tsx` e `client/src/components/SaveLoad.tsx`:

1. Tipo: `interface CharacterData` (e tipos de componentes que o redeclaram).
2. Valor inicial: `useState<CharacterData>({...})`.
3. Nova ficha: `handleCreateNew`.
4. Salvar na nuvem: `extractCharacterData`.
5. Exportar JSON: `SaveLoad.handleSave`.
6. Carregar: `handleLoadCharacter` — com valor padrão para fichas antigas que não têm o campo.
7. Se o formato de um campo existente mudou: conversão do formato antigo no carregamento (nunca remova conversões existentes).
8. Documentar o campo em `CONTEXT.md §4`.

## Receita: implementar uma regra de jogo

1. Confirme a regra na fonte (`docs/`, `a engenharia reversa definitiva.md`) ou com o autor.
2. Escreva a lógica como funções puras em `client/src/utils/<regra>.ts` (modelo: `utils/vitality.ts` — comentário no topo explicando a regra em português).
3. Teste com vitest em `client/src/utils/<regra>.test.ts`.
4. Ligue a lógica ao estado em `CharacterSheet.tsx` com handlers que usam `setCharacter(prev => ...)` (forma funcional, sempre).
5. Interface em `client/src/components/`.
6. Glossário em `CONTEXT.md §3`.

## Estilo de código

- TypeScript estrito; evite `any` em código novo.
- Componentes funcionais com hooks; sem novas bibliotecas de estado sem discussão.
- Tailwind para estilo; cores via variáveis do tema (`index.css`), respeitando o modo Pavor.
- Animações baseadas em tempo, não em frames.
- `pnpm format` antes de commitar arquivos novos (não reformate arquivos inteiros que você não mudou).
