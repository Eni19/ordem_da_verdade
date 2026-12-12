# AGENTS.md

Instruções para agentes de IA (Claude Code, Codex, Cursor, Copilot etc.) que trabalham neste repositório.
Leia este arquivo inteiro antes de mudar qualquer coisa. Ele é curto de propósito: os detalhes ficam nos documentos abaixo.

## Mapa de documentos

| Arquivo | Para que serve | Quando ler |
|---|---|---|
| `AGENTS.md` | Regras de trabalho para agentes (este arquivo) | Sempre, primeiro |
| `CONTEXT.md` | Domínio do RPG (glossário de regras) + arquitetura + modelo de dados e persistência | Antes de mexer em regra de jogo, ficha ou salvamento |
| `PROJECT.md` | Visão, estado atual, roadmap, decisões e problemas conhecidos | Antes de planejar uma feature |
| `CONTRIBUTING.md` | Fluxo de branches, commits, checklist de PR, como adicionar um campo à ficha | Antes de commitar |
| `docs/itens.md` | Catálogo de itens: como acrescentar um item e gerar a arte em recorte de papel | Antes de mexer em itens, artes ou no catálogo |
| `docs/regras/README.md` | Índice das regras por tema, glossário (RA, RB, PA, passo…) e divergências livro × ficha | Antes de implementar qualquer regra nova |
| `docs/regras/engenharia-reversa/*.md` | Todas as regras separadas por tema (criação, perícias, níveis, perfis, vocações, equipamento, NEX, rituais, insanidade…). O topo de cada arquivo diz a fonte: **autor** (vale sobre as outras) ou **engenharia reversa** | Leia **só o arquivo do tema** que vai implementar |
| `a engenharia reversa definitiva.md` | O mesmo livro, inteiro e original | Só para conferir o texto original |
| `docs/main.tex` / `docs/Codex_Veritatis.pdf` | Livro de regras próprio do autor (Codex Veritatis) | Quando a regra a implementar vier dele |

Se uma regra de jogo do código divergir de um livro de regras, **não "corrija" por conta própria** (as divergências já conhecidas estão em `docs/regras/README.md`): pergunte ao usuário qual é a versão vigente e registre a decisão em `PROJECT.md`.

## Idioma e tom

- Toda a comunicação, comentários de código, mensagens de commit e documentação são em **português (pt-BR)**.
- Nomes de domínio ficam em português e com acento quando já existem assim no código (`físico`, `emoção`, `pericias`). Não traduza para inglês nomes que já existem.
- Não use Title Case em títulos e rótulos novos (escreva "Painel de defesa", não "Painel De Defesa"). Rótulos visuais em CAIXA ALTA via CSS são o padrão da interface.

## Stack em uma linha

React 19 + Vite 7 + TypeScript + Tailwind 4 (cliente em `client/`), Express 4 (API em `server/`), banco **SQLite** via `node:sqlite` (Node ≥ 22.13) em `server/storage/`. Animações com animejs, framer-motion e three.js. Gerenciador de pacotes: **pnpm**.

## Comandos

```bash
pnpm install          # dependências
pnpm dev              # front-end Vite em http://localhost:3000 (proxy /api -> :3005)
pnpm dev:server       # API Express em http://localhost:3005 (cria data/ordem_da_verdade.db)
pnpm check            # tsc --noEmit (ver "baseline de tipos" abaixo)
pnpm test             # vitest (testes do banco em server/storage/)
pnpm db:backup        # cópia do banco em data/backups/
pnpm db:import ...    # importa fichas do Turso ou de JSON exportado
pnpm itens:arte       # gera os recortes de papel dos itens (Python + Pillow + numpy; ver docs/itens.md)
pnpm build            # build do cliente + bundle do servidor em dist/
pnpm format           # prettier
```

Para testar o salvamento localmente, rode `pnpm dev` **e** `pnpm dev:server` ao mesmo tempo. Use `DATABASE_PATH=<arquivo>` para apontar para um banco descartável e não sujar o seu.

Testes ficam em `*.test.ts` ao lado do código (`server/**`, `client/src/**`, `scripts/**`). Lógica pura nova em `client/src/utils/` deve vir com teste.

## Baseline de tipos

`pnpm check` hoje termina com **8 erros pré-existentes** (ConjurationOverlay ×2, FuzzyText, InventoryPanel, ItemShapeEditor, RitualsPanel ×2, CharacterSheet). Regra: **sua mudança não pode aumentar esse número**. Se corrigir algum, atualize a contagem aqui e em `PROJECT.md`.

## Onde as coisas estão

```
client/src/pages/CharacterSheet.tsx   # a ficha inteira: estado, handlers, save/load, layout (~2000 linhas)
client/src/components/                # painéis e overlays (dados, inventário, rituais, insanidade, defesa...)
client/src/components/ui/             # shadcn/ui gerado — não editar à mão sem motivo
client/src/utils/                     # regras puras: dice, vitality, activeDefenseLogic, pokerLogic, pavorWave
client/src/data/                      # tabelas estáticas: usos de esperança, presságios, símbolos de ritual, catálogo de itens (items.ts)
assets/itens/                         # artes originais dos itens (fonte de client/public/itens/, ver docs/itens.md)
server/storage/                       # SQLite: migrações, mapeamento ficha<->tabelas, repositório, testes
server/db.ts                          # abre o banco e expõe getRepository()
server/app.ts                         # única implementação das rotas /api/*
api/                                  # funções Vercel que só reexportam server/app.ts
scripts/                              # db:import e db:backup
```

## Regras de trabalho

1. **Branch**: trabalhe em `dev` ou numa branch de feature criada a partir de `dev`. Nunca commite direto em `main`. Veja `CONTRIBUTING.md`.
2. **Regras de jogo são lógica pura**: coloque cálculo em `client/src/utils/*.ts` (funções puras, sem React), e deixe os componentes só chamarem. Siga o padrão de `utils/vitality.ts`.
3. **Campos da ficha** — leia a seção "Persistência" de `CONTEXT.md` antes de adicionar, renomear ou remover qualquer campo. Siga a receita de `CONTRIBUTING.md` (tipo, padrão em `createDefaultCharacter`, leitura em `handleLoadCharacter`); salvar, exportar e o banco já pegam o campo sozinhos.
4. **Compatibilidade com fichas antigas**: fichas salvas nunca são migradas no banco; a conversão acontece ao carregar (`handleLoadCharacter`, `normalizeVitality`, `normalizePericiaDie`, `legacyAttributeValueToDie`). Ao mudar um formato, acrescente a conversão do formato antigo, não remova as existentes.
5. **Banco**: campo novo da ficha **não precisa de migração** (vai para a coluna `extra`). Migração só para promover um campo a coluna ou criar tabela — sempre uma migração **nova** em `server/storage/migrations.ts`, nunca editar uma aplicada. Qualquer mudança em `server/storage/` precisa manter `pnpm test` verde (o teste de ida e volta garante que nada se perde). Nunca apague ou sobrescreva `data/*.db`; faça `pnpm db:backup` antes de qualquer operação manual no banco.
6. **Segredos**: nunca leia, imprima ou commite `.env` nem arquivos `.db`.
7. **Arquivos grandes na raiz** (`*.png`, `*.mp4`, `rorschach_2.mp4` etc.) são material de referência; não mova nem apague sem pedir.
8. **Visual**: o estilo é "dark occult" (preto + vermelho `#FF1744`, tema roxo `#8d7dca` durante o Pavor). Animações respeitam framerates diferentes — use tempo real (`performance.now()`/delta), não contagem de frames.
9. **Mobile**: a ficha é usada no celular durante a sessão. Teste em viewport de 375px qualquer mudança de layout.
10. **Não faça mais do que foi pedido**: refatorações grandes (ex.: quebrar `CharacterSheet.tsx`) só com pedido explícito — anote a ideia em `PROJECT.md`.

## Antes de dizer "pronto"

- `pnpm check` não piorou a contagem de erros e `pnpm test` passa.
- Se mexeu na ficha: abriu no navegador (`pnpm dev`), editou o campo, recarregou a página e o valor continuou lá; exportou/importou JSON e o valor sobreviveu.
- Se mudou regra de jogo: documentou a regra no glossário de `CONTEXT.md` e atualizou "Na ficha hoje" no arquivo do tema em `docs/regras/` (e o índice do README de lá).
- Se tomou uma decisão de design ou descobriu um bug não resolvido: registrou em `PROJECT.md`.
