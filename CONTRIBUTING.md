# CONTRIBUTING.md

Como trabalhar neste repositório — vale para pessoas e para agentes de IA.

## Ambiente

1. Node 22.13+ (para o `node:sqlite`; testado no 24) e pnpm (`corepack enable` ou `npm i -g pnpm`).
2. `pnpm install`
3. `pnpm dev` (front em :3000) e, se precisar salvar fichas, `pnpm dev:server` (:3005) em outro terminal. O banco SQLite é criado sozinho em `data/ordem_da_verdade.db` (troque com `DATABASE_PATH`).
4. Opcional: para trazer fichas antigas, `pnpm db:import --turso` (com `TURSO_DATABASE_URL`/`TURSO_AUTH_TOKEN` no `.env`, **nunca commite**) ou `pnpm db:import --json <pasta>`.

## Branches

```
main   ← produção. Só recebe merge de dev.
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
- [ ] `pnpm test` passa
- [ ] `pnpm build` passa
- [ ] Testado no navegador, incluindo viewport de celular (375px) se mexeu em layout
- [ ] Se tocou na ficha: salvar → recarregar → valor continua; exportar JSON → importar → valor continua
- [ ] `CONTEXT.md` atualizado se mudou regra, modelo de dados ou persistência
- [ ] `PROJECT.md` atualizado se fechou item do roadmap, tomou decisão ou achou bug

## Receita: adicionar (ou renomear) um campo da ficha

O salvamento usa o estado inteiro da ficha, então um campo novo passa por poucos pontos:

1. Tipo: `interface CharacterData` em `client/src/pages/CharacterSheet.tsx` (e tipos de componentes que o redeclaram).
2. Valor padrão: `createDefaultCharacter()` (vale para ficha nova e como base ao carregar).
3. Carregar: `handleLoadCharacter` — leia o campo de `data` validando o tipo, com o padrão para fichas antigas que não têm o campo.
4. Se o formato de um campo existente mudou: conversão do formato antigo em `handleLoadCharacter` (nunca remova conversões existentes). Se a mudança for incompatível, suba `CHARACTER_SCHEMA_VERSION` no cliente (`utils/characterPersistence.ts`) e no servidor (`server/storage/characterMapper.ts`).
5. Salvar na nuvem e exportar JSON: **nada a fazer** (`serializeCharacter`).
6. Banco: **nada a fazer** — o campo vai para a coluna `extra`. Só se precisar ser consultado/filtrado no servidor, promova-o a coluna (receita abaixo).
7. Documentar o campo em `CONTEXT.md §4`.

Estado temporário de tela (menus abertos, rolagem em andamento) **não** vai em `CharacterData`, senão passa a ser salvo.

## Receita: promover um campo de `extra` para coluna (ou criar tabela)

1. `pnpm db:backup`.
2. Nova entrada no fim de `MIGRATIONS` em `server/storage/migrations.ts` (versão seguinte; nunca edite as anteriores): `ALTER TABLE ... ADD COLUMN`, depois `UPDATE ... SET col = json_extract(extra, '$.campo'), extra = json_remove(extra, '$.campo')` (e `NULLIF(..., '{}')` para limpar `extra` vazio).
3. Adicione o campo nas specs da tabela em `server/storage/characterMapper.ts`.
4. Acrescente o campo à ficha de exemplo em `server/storage/fixtures.ts` e rode `pnpm test`.
5. Atualize a tabela em `CONTEXT.md §5.1`.

## Receita: implementar uma regra de jogo

1. Confirme a regra na fonte (`docs/regras/` — arquivo do tema — ou `docs/main.tex`) ou com o autor.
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
