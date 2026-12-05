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
| "A engenharia reversa definitiva do Ordem 2" (homebrew da comunidade) | `a engenharia reversa definitiva.md` | Ideias a avaliar: perfis psicológicos (Executor/Analista/Vigilante), 30 vocações, equipamento, NEX, afinidades, rituais por elemento |
| Daggerheart | — | Inspiração (Esperança, marcos de dano) |

---

## Estado atual (dez/2026)

Implementado: atributos em dados com dado holográfico 3D · perícias com dado de treino · testes com crítico/desastre · vitalidade com marcos de ferimento e Teste de Lesão · Determinação e dado de sanidade · esperança · insanidades (fobia/mania/surto) · pavor (vencer/abraçar) · evasão, cargas defensivas e defesa ativa (bloqueio/esquiva/aparar) · inventário em grid com formas, rotação, mochilas e sobrecarga · armas e proteções · rituais com versões e conjuração por poker · salvar na nuvem (Turso), auto-save, gerenciador de fichas, exportar/importar JSON.

Qualidade:
- `pnpm check`: **10 erros de tipo pré-existentes** (baseline).
- Sem testes automatizados.
- `CharacterSheet.tsx` concentra estado, regras e layout (~2000 linhas).
- API duplicada entre `server/app.ts` e `api/`.

---

## Problemas conhecidos

Detalhes da persistência em `CONTEXT.md §5.5`.

| # | Severidade | Problema | Onde |
|---|---|---|---|
| P1 | **Crítico** | Recarregar a página com uma ficha da nuvem aberta sobrescreve a ficha com os dados padrão (auto-save roda antes de qualquer load) | `CharacterSheet.tsx` efeito de auto-save + `characterId` inicial |
| P2 | Alto | `mainContainer` não é salvo nem exportado | `extractCharacterData`, `SaveLoad.handleSave` |
| P3 | Alto | Export JSON omite vários campos e `attributeScale` → importar converte atributos errado (d6 vira d20) | `SaveLoad.handleSave` |
| P4 | Médio | Carregar ficha sem skills/perícias/rituais herda os da ficha anterior | `handleLoadCharacter` |
| P5 | Médio | `autoResizeTextarea` não existe → erro ao digitar na descrição de uma nova modificação (tag) da arma | `WeaponEditor.tsx:350` |
| P6 | Médio | API sem autenticação: qualquer visitante lista/edita/apaga fichas | `server/`, `api/` |
| P7 | Baixo | `/api/health` não existe na Vercel | `api/` |
| P8 | Baixo | Tipos duplicados e divergentes entre componentes (10 erros do `tsc`) | vários |

---

## Roadmap

### Fase 0 — Fundação (em andamento)
- [x] Branch `dev` para desenvolvimento
- [x] `AGENTS.md`, `CONTEXT.md`, `PROJECT.md`, `CONTRIBUTING.md`
- [ ] Commitar o livro de regras de referência (ou movê-lo para `docs/`)
- [ ] Limpar arquivos soltos e componentes sem uso (lista em `CONTEXT.md §2`)

### Fase 1 — Persistência confiável (prioridade)
Objetivo: nenhuma ficha perdida e um formato fácil de evoluir.
- [ ] Corrigir P1 (buscar a ficha ao abrir; auto-save só depois de carregar)
- [ ] Uma única função de serialização usada por nuvem **e** JSON (resolve P2, P3)
- [ ] Mover `CharacterData` para um módulo de tipos compartilhado (`shared/` ou `client/src/types/`)
- [ ] Campo `schemaVersion` + migrações explícitas por versão, com testes (substitui as heurísticas)
- [ ] Validação com `zod` (já é dependência) no carregamento e na API
- [ ] Decidir: identidade/dono das fichas (login? link secreto? senha por ficha?) — **decisão pendente do autor**
- [ ] Decidir: controle de concorrência (`updated_at` como versão otimista) e histórico/backup

### Fase 2 — Novas regras
A definir com o autor a partir do Codex Veritatis e da engenharia reversa (perfis, vocações com habilidade, NEX, afinidades, rituais por elemento, penalidades do Dado de Ferimento ainda não implementadas).

### Fase 3 — Saúde do código
- [ ] Extrair estado/handlers de `CharacterSheet.tsx` (ex.: `useCharacter` com reducer)
- [ ] Unificar a API: as funções Vercel chamam um único roteador
- [ ] Zerar os erros de `pnpm check` e colocar no CI
- [ ] Testes de `utils/` com vitest

---

## Registro de decisões

Formato: data — decisão — motivo.

- 2026-12-04 — Criada a branch `dev` a partir de `atributos-dados-holograficos` (5 commits à frente de `main`) — preservar o trabalho mais recente como base.
- 2026-12-04 — Adotados `AGENTS.md` (regras para IA), `CONTEXT.md` (o que o código é), `PROJECT.md` (para onde vai), `CONTRIBUTING.md` (como contribuir); `CLAUDE.md` apenas importa `AGENTS.md` — uma única fonte de instruções para qualquer agente.
- (anteriores) Atributos passaram de 6 valores 0–5 para 3 atributos em dados (d4–d20); fichas antigas são convertidas ao carregar.
