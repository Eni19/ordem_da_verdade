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
| `a engenharia reversa definitiva.md` | Livro de regras de referência (homebrew do Ordem 2) | Quando a regra a implementar vier dele |
| `docs/main.tex` / `docs/Codex_Veritatis.pdf` | Livro de regras próprio do autor (Codex Veritatis) | Quando a regra a implementar vier dele |

Se uma regra de jogo do código divergir de um livro de regras, **não "corrija" por conta própria**: pergunte ao usuário qual é a versão vigente e registre a decisão em `PROJECT.md`.

## Idioma e tom

- Toda a comunicação, comentários de código, mensagens de commit e documentação são em **português (pt-BR)**.
- Nomes de domínio ficam em português e com acento quando já existem assim no código (`físico`, `emoção`, `pericias`). Não traduza para inglês nomes que já existem.
- Não use Title Case em títulos e rótulos novos (escreva "Painel de defesa", não "Painel De Defesa"). Rótulos visuais em CAIXA ALTA via CSS são o padrão da interface.

## Stack em uma linha

React 19 + Vite 7 + TypeScript + Tailwind 4 (cliente em `client/`), Express 4 (dev/servidor próprio em `server/`), funções serverless da Vercel (`api/`), banco Turso/libSQL. Animações com animejs, framer-motion e three.js. Gerenciador de pacotes: **pnpm**.

## Comandos

```bash
pnpm install          # dependências
pnpm dev              # front-end Vite em http://localhost:3000 (proxy /api -> :3005)
pnpm dev:server       # API Express em http://localhost:3005 (precisa de .env com Turso)
pnpm check            # tsc --noEmit (ver "baseline de tipos" abaixo)
pnpm build            # build do cliente + bundle do servidor em dist/
pnpm format           # prettier
```

Para testar salvamento em nuvem localmente, rode `pnpm dev` **e** `pnpm dev:server` ao mesmo tempo, com `TURSO_DATABASE_URL` e `TURSO_AUTH_TOKEN` no `.env` da raiz.

Não existe suíte de testes ainda (vitest está instalado, sem testes). Lógica pura nova em `client/src/utils/` deve vir com teste em `*.test.ts` ao lado do arquivo.

## Baseline de tipos

`pnpm check` hoje termina com **10 erros pré-existentes** (ConjurationOverlay, FuzzyText, InventoryPanel, ItemShapeEditor, RitualsPanel, WeaponEditor, CharacterSheet). Regra: **sua mudança não pode aumentar esse número**. Se corrigir algum, atualize a contagem aqui e em `PROJECT.md`.

## Onde as coisas estão

```
client/src/pages/CharacterSheet.tsx   # a ficha inteira: estado, handlers, save/load, layout (~2000 linhas)
client/src/components/                # painéis e overlays (dados, inventário, rituais, insanidade, defesa...)
client/src/components/ui/             # shadcn/ui gerado — não editar à mão sem motivo
client/src/utils/                     # regras puras: dice, vitality, activeDefenseLogic, pokerLogic, pavorWave
client/src/data/                      # tabelas estáticas: usos de esperança, presságios, símbolos de ritual
server/db.ts                          # acesso ao Turso (tabela characters)
server/app.ts                         # rotas Express /api/*
api/                                  # as mesmas rotas como funções Vercel (duplicadas de server/app.ts)
```

## Regras de trabalho

1. **Branch**: trabalhe em `dev` ou numa branch de feature criada a partir de `dev`. Nunca commite direto em `main`. Veja `CONTRIBUTING.md`.
2. **Regras de jogo são lógica pura**: coloque cálculo em `client/src/utils/*.ts` (funções puras, sem React), e deixe os componentes só chamarem. Siga o padrão de `utils/vitality.ts`.
3. **Persistência é frágil** — leia a seção "Persistência" de `CONTEXT.md` antes de adicionar, renomear ou remover qualquer campo da ficha. Todo campo novo precisa passar pelos pontos listados no checklist de `CONTRIBUTING.md`, senão ele some ao salvar ou ao recarregar.
4. **Compatibilidade com fichas antigas**: fichas salvas nunca são migradas no banco; a conversão acontece ao carregar (`handleLoadCharacter`, `normalizeVitality`, `normalizePericiaDie`, `legacyAttributeValueToDie`). Ao mudar um formato, acrescente a conversão do formato antigo, não remova as existentes.
5. **API duplicada**: qualquer mudança em rota tem que ser feita em `server/app.ts` **e** em `api/` (até que isso seja unificado — ver `PROJECT.md`).
6. **Segredos**: nunca leia, imprima ou commite `.env`. As credenciais Turso vivem só lá e na Vercel.
7. **Arquivos grandes na raiz** (`*.png`, `*.mp4`, `rorschach_2.mp4` etc.) são material de referência; não mova nem apague sem pedir.
8. **Visual**: o estilo é "dark occult" (preto + vermelho `#FF1744`, tema roxo `#8d7dca` durante o Pavor). Animações respeitam framerates diferentes — use tempo real (`performance.now()`/delta), não contagem de frames.
9. **Mobile**: a ficha é usada no celular durante a sessão. Teste em viewport de 375px qualquer mudança de layout.
10. **Não faça mais do que foi pedido**: refatorações grandes (ex.: quebrar `CharacterSheet.tsx`) só com pedido explícito — anote a ideia em `PROJECT.md`.

## Antes de dizer "pronto"

- `pnpm check` não piorou a contagem de erros.
- Se mexeu na ficha: abriu no navegador (`pnpm dev`), editou o campo, recarregou a página e o valor continuou lá; exportou/importou JSON e o valor sobreviveu.
- Se mudou regra de jogo: documentou a regra no glossário de `CONTEXT.md`.
- Se tomou uma decisão de design ou descobriu um bug não resolvido: registrou em `PROJECT.md`.
