# PROJECT.md

Visão, estado atual, roadmap e registro de decisões da ficha **Ordem da Verdade**.
Este é o documento "vivo" de planejamento: atualize-o sempre que uma decisão for tomada, uma feature entrar ou um problema for descoberto.

---

## Visão

Uma ficha digital que **joga junto**: o jogador registra o personagem e a própria ficha aplica as regras do sistema (testes, ferimentos, pavor, defesa ativa, conjuração por cartas), com uma estética de horror ocultista marcante e animações que tornam cada rolagem um momento da sessão.

Princípios:
- **A regra mora no código, não na cabeça do jogador** — se o sistema tem uma regra, a ficha a calcula.
- **Funciona no celular, na mesa** — rápido de usar durante a sessão.
- **Nunca perder a ficha de alguém** — persistência confiável vem antes de feature nova.
- **Regras mudam** — o sistema está em desenvolvimento; o código deve facilitar trocar uma regra.

## Fontes de regras

| Fonte | Arquivo | Status |
|---|---|---|
| Codex Veritatis (sistema do autor) | `docs/main.tex`, `docs/Codex_Veritatis.pdf` | Principal |
| Regras do autor por tema | junto com as demais em `docs/regras/engenharia-reversa/` (marcadas "Fonte: autor": `02-pericias`, `13-insanidade`) | **Vigente**: tem precedência sobre a engenharia reversa |
| "A engenharia reversa definitiva do Ordem 2" (homebrew da comunidade) | dividido por tema em `docs/regras/engenharia-reversa/` (original em `a engenharia reversa definitiva.md`) | Sistema-alvo das regras novas. Perfis já implementados; faltam níveis, vocações, equipamento, NEX, afinidades, rituais por pontuação alvo |
| Daggerheart | — | Inspiração (Esperança, marcos de dano) |

---

## Estado atual (dez/2026)

Implementado: atributos em dados com dado holográfico 3D · perícias com dado de treino · testes com crítico/desastre · vitalidade com marcos de ferimento e Teste de Lesão · Determinação e dado de sanidade · esperança · insanidades (fobia/mania/surto) · pavor (vencer/abraçar) · evasão, cargas defensivas e defesa ativa (bloqueio/esquiva/aparar) · inventário em grid com formas, rotação, mochilas e sobrecarga · armas e proteções · rituais com versões e conjuração por poker · perfis psicológicos (Executor/ímpeto, Analista/análise, Vigilante/prontidão) com catálogo de habilidades · salvar no servidor (SQLite, com histórico e revisões), auto-save, gerenciador de fichas, exportar/importar JSON.

Qualidade:
- `pnpm check`: **10 erros de tipo pré-existentes** (baseline).
- Testes automatizados para o banco (`server/storage/`) e para regras puras em `client/src/utils/` (vitest).
- `CharacterSheet.tsx` concentra estado, regras e layout (~2000 linhas).

---

## Problemas conhecidos

Detalhes da persistência em `CONTEXT.md §5`.

| # | Severidade | Problema | Onde |
|---|---|---|---|
| P10 | Médio | Sem WebGL (GPU bloqueada ou contextos esgotados), o dado 3D lança erro ao criar o `WebGLRenderer` e a ficha inteira cai na tela de erro. A vitrine de cartas já tem saída em 2D; o dado não | `HoloDie.tsx` |
| P5 | Médio | `autoResizeTextarea` não existe → erro ao digitar na descrição de uma nova modificação (tag) da arma | `WeaponEditor.tsx:350` |
| P6 | Médio | API sem autenticação: qualquer visitante lista/edita/apaga fichas (apagar agora é recuperável) | `server/` |
| P7 | Alto | Hospedagem: SQLite em arquivo **não persiste na Vercel**; produção precisa de um servidor com disco (ver decisão pendente) | deploy |
| P8 | Baixo | Tipos duplicados e divergentes entre componentes (10 erros do `tsc`) | vários |
| P9 | Baixo | Perfis: limites "uma vez por rodada" (Retaliação, Análise rápida, Carregar ímpeto) não são controlados; marcadores de análise só ajustam os dados do painel de testes (não a rolagem livre); "falhou" é marcado à mão porque os testes não têm DT | `ProfilePanel.tsx`, `DiceRoller.tsx` |

---

## Roadmap

### Fase 0 — Fundação (em andamento)
- [x] Branch `dev` para desenvolvimento
- [x] `AGENTS.md`, `CONTEXT.md`, `PROJECT.md`, `CONTRIBUTING.md`
- [x] Livro de regras de referência commitado e dividido por tema em `docs/regras/`
- [ ] Limpar arquivos soltos e componentes sem uso (lista em `CONTEXT.md §2`)

### Fase 1 — Persistência confiável (prioridade)
Objetivo: nenhuma ficha perdida e um formato fácil de evoluir.
- [x] Migrar do Turso para SQLite local (`node:sqlite`), esquema híbrido colunas + `extra`, migrações versionadas
- [x] Transações, `revision` com 409, histórico (`character_snapshots`), apagar lógico, restauração
- [x] Rotas num lugar só (`api/` reexporta `server/app.ts`)
- [x] Scripts `db:import` (Turso/JSON) e `db:backup`; testes de ida e volta
- [ ] Rodar `pnpm db:import --turso` com as credenciais reais e conferir as fichas (não testado contra o Turso de verdade)
- [ ] **Decidir a hospedagem** (servidor com disco: VPS, Railway/Fly/Render com volume, ou máquina própria) — **decisão pendente do autor**
- [x] Cliente busca a ficha ao abrir e só libera o auto-save depois de carregar (recarregar não apaga mais a ficha)
- [x] Serialização única (`utils/characterPersistence.ts`) para nuvem e JSON: salva todos os campos, inclusive `mainContainer`; JSON antigo sem `attributeScale` tem a escala deduzida
- [x] Cliente envia `revision` e trata 409 (carregar a salva / manter a minha) e 404
- [x] Carregar parte da ficha em branco (nada herda da ficha anterior)
- [ ] Tela de histórico/restauração no cliente (a API já existe)
- [ ] Mover `CharacterData` para um módulo de tipos compartilhado (`shared/` ou `client/src/types/`)
- [ ] Campo `schemaVersion` + migrações explícitas por versão, com testes (substitui as heurísticas)
- [ ] Validação com `zod` (já é dependência) no carregamento do cliente
- [ ] Remover `@libsql/client` depois que a importação do Turso for feita
- [ ] Decidir: identidade/dono das fichas (login? link secreto? senha por ficha?) — **decisão pendente do autor**
- [ ] Backup automático periódico (`pnpm db:backup` agendado) na hospedagem escolhida

### Fase 2 — Novas regras
- [x] Perfis psicológicos e habilidades de perfil (engenharia reversa)

Pendentes do sistema do autor: insanidade (`docs/regras/engenharia-reversa/13-insanidade.md` — responder as perguntas em aberto antes). Perícias fixas com atributo-base: **feito**.

Ordem sugerida para a engenharia reversa (cada tema tem seu arquivo em `docs/regras/engenharia-reversa/`): nível e patamar (`03`) → vocações (`05`) → PV/PD calculados (`01`, `09`) → NEX e habilidades de elemento (`09`, `10`, `11`). Antes de equipamento (`06`, `07`) e rituais (`12`), decidir as divergências listadas em `docs/regras/README.md`.

A definir com o autor a partir do Codex Veritatis e da engenharia reversa (vocações com habilidade, NEX, afinidades, rituais por elemento, penalidades do Dado de Ferimento ainda não implementadas).

### Visual em andamento: painel do perfil (pausado em 2026-12-09)

Onde paramos, para retomar depois:
- **Layout (aprovado)**: seletor de perfil no topo (`ProfileSelect`, ao lado de nome e vocação); painel do perfil no lugar onde era a defesa (coluna da direita, abaixo da Esperança); pontos de defesa ao lado dos quadrados de PV (`EvasionPanel variant="inline"`, passado por `VitalStats` → `VitalityTracker` via `aside`). A base do painel do perfil fica **alinhada com a base da caixa da vitalidade** — isso é requisito do autor; dados comprados/aumentos aparecem no cabeçalho do painel para não aumentar a altura.
- **Painel** (`components/ProfilePanel.tsx`): fundo padrão do cartão; contador grande ("2 / 3") + segmentos (ímpeto) ou pontos (análise), clicáveis; botão "Nova cena" (claquete). Tudo na cor do tema (`var(--primary)`), fonte sem serifa (`.profile-ui`). CSS em `index.css` (bloco "Perfil: interface limpa").
- **Roda de ações** (`components/ActionWheel.tsx`): botão + vira ×, ações em leque num arco à esquerda (framer-motion), submenu de atributo no Executor; a explicação de cada ação fica no `title` (tooltip).
- **Tentativas descartadas pelo autor**: estilo "folha de teste de impressão" (retícula, marcas de registro, rabisco — referência recent.design "goat printer test sheet"); fundo pintado com anéis de vidro (referência "finance app onboarding"); cor branca nos controles; legenda embaixo do painel.
- **Ainda em aberto**: o autor disse que vai voltar a mexer no estilo; Vigilante não foi revisto com o visual novo; com o Pavor o tema muda de cor e não foi testado.

### Fase 3 — Saúde do código
- [ ] Extrair estado/handlers de `CharacterSheet.tsx` (ex.: `useCharacter` com reducer)
- [ ] Zerar os erros de `pnpm check` e colocar no CI
- [ ] Testes de `utils/` com vitest

---

## Registro de decisões

Formato: data — decisão — motivo.

- 2026-12-04 — Criada a branch `dev` a partir de `atributos-dados-holograficos` (5 commits à frente de `main`) — preservar o trabalho mais recente como base.
- 2026-12-04 — Adotados `AGENTS.md` (regras para IA), `CONTEXT.md` (o que o código é), `PROJECT.md` (para onde vai), `CONTRIBUTING.md` (como contribuir); `CLAUDE.md` apenas importa `AGENTS.md` — uma única fonte de instruções para qualquer agente.
- 2026-12-04 — Banco migra de Turso para **SQLite em arquivo** via `node:sqlite` (zero dependência nativa; exige Node ≥ 22.13) — pedido do autor; Turso deve ser abandonado.
- 2026-12-04 — Esquema **híbrido**: partes estáveis da ficha em colunas tipadas, todo o resto em `extra` (JSON) por tabela — a ficha ainda vai mudar muito; campo novo não exige migração, e nada é perdido (testado).
- 2026-12-04 — Listas com chave `(character_id, id)` — ids vêm do cliente (`Date.now()`) e só são únicos dentro da ficha.
- 2026-12-04 — O servidor não interpreta regras nem converte formatos antigos; isso continua no cliente. O banco guarda `schemaVersion` para futuras migrações de formato.
- 2026-12-04 — Escrita substitui a ficha inteira em transação; `revision` + 409 opcional; cópias em `character_snapshots` (1 a cada 10 min, 50 por ficha); `DELETE` lógico.
- 2026-12-05 — Cliente salva o estado inteiro da ficha (`serializeCharacter`), sem lista de campos à mão; carregar parte de `createDefaultCharacter()`; auto-save só com a ficha carregada, só quando algo mudou, com `revision`.
- 2026-12-05 — Perfis psicológicos: regras em `utils/profiles.ts`, textos em `data/profiles.ts`. O **rank** de cada habilidade fica no cartão da aba Habilidades (`skill.rank`), não no estado do perfil — uma única fonte, editável onde o jogador vê o texto. Recursos da cena (ímpeto, marcadores, aumentos, dados comprados) ficam em `profile` e são zerados pelo botão "Nova cena", já que a ficha não sabe quando a cena acaba.
- 2026-12-05 — "Falhou" é um botão no resultado do teste: a ficha não conhece a DT, então o jogador declara a falha (uma vez por rolagem).
- 2026-12-09 — O livro "engenharia reversa" foi dividido em 13 arquivos por tema (criaturas descartado: não serve à ficha) em `docs/regras/engenharia-reversa/`, cada um com resumo para implementação, situação na ficha e o texto original literal; o arquivo inteiro continua na raiz como referência. Termos não definidos no livro (RA, RB, crítico) ficaram marcados como *inferidos* no glossário até o autor confirmar.
- 2026-12-09 — Regras do próprio autor ficam na mesma pasta das outras (`docs/regras/engenharia-reversa/`), marcadas "Fonte: autor" no topo, e têm precedência sobre a engenharia reversa. Primeiros temas: insanidade (texto do autor) e perícias (transcritas de `Pericias.pdf`, p. 99). Perguntas em aberto da insanidade listadas no próprio arquivo.
- 2026-12-09 — Perícias viraram **lista fixa** do sistema do autor (21 perícias; Aptidão e Ofício com **um** campo escolhido por personagem; Bruxaria → Ocultismo, Inspecionar → Pesquisar, + Tecnologia com atributo-base Mente provisório). A ficha não permite mais criar/apagar/renomear perícias. Fichas antigas convertem por nome; o que não tem equivalente fica em `legacyPericias` para não perder dado.
- 2026-12-09 — Layout do perfil: a escolha do perfil foi para o topo (ao lado de nome e vocação); o painel de ímpeto/análise/prontidão ocupa o lugar da defesa, com visual de "folha de teste de impressão" e uma **roda de ações** (`components/ActionWheel.tsx`) para ganhar/gastar; os pontos de defesa ficam ao lado dos quadrados de vitalidade (`EvasionPanel variant="inline"`).
- 2026-12-09 — Habilidades viram **cartas** ("figurinhas", referência recent.design "outcome profile cards"): o botão "+ Habilidade" abre uma vitrine 3D em three.js (`components/SkillCardPicker.tsx`) com as habilidades do perfil e uma carta em branco (habilidade livre); a carta escolhida vai para a área de habilidades. As cartas da ficha usam o mesmo visual (`SkillsList.tsx`). A arte é gerada por canvas a partir de uma semente fixa por habilidade (`components/skillCardCanvas.ts`, dados em `utils/skillCards.ts`). Sem WebGL, a vitrine mostra as cartas em 2D. O antigo `ProfileAbilityPicker` foi removido.
- 2026-12-10 — Cartas de habilidade viram **figurinhas**: na ficha, carta pequena (200 × 280 px) com a arte ocupando a frente (nome, custo, nível e número da coleção por cima); um toque vira a carta e o verso mostra nível, efeito e campos editáveis. Paleta "cripta" (preto-ameixa, borda magenta `#e0245e`, texto osso-rosado) e reflexo mais fraco na vitrine 3D. Ilustrações próprias por habilidade em `client/src/data/skillArt.ts` (arquivos em `client/public/skills/`); por enquanto só 5 imagens de teste do Executor, em baixa resolução (~190 × 230 px) — as definitivas devem ter pelo menos ~500 × 700 px.
- 2026-12-09 — Decisão do autor: Bloqueio usa Vigor e Esquiva usa Acrobacia (eram Fortitude e Reflexos); só perícia treinada (acima de d4) habilita a defesa. Rituais usam Ocultismo.
- (anteriores) Atributos passaram de 6 valores 0–5 para 3 atributos em dados (d4–d20); fichas antigas são convertidas ao carregar.
