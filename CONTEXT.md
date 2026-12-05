# CONTEXT.md

Contexto técnico e de domínio da ficha **Ordem da Verdade**. Este é o documento de referência: descreve o que o código faz **hoje**.
Quando o código mudar, atualize este arquivo no mesmo commit.

---

## 1. O que é

Uma ficha de personagem interativa para um RPG de horror investigativo baseado em Ordem Paranormal / "Ordem 2", com regras homebrew do autor (Codex Veritatis) e ideias de outros sistemas (Daggerheart — por isso o nome do pacote `daggerheart-sheet`).
A ficha não é só um formulário: ela **rola os testes**, aplica as regras (ferimentos, pavor, defesa ativa, conjuração) e anima tudo. É usada pelo jogador durante a sessão, inclusive no celular.

Uma única página (`/`) renderiza `CharacterSheet`. Não há login nem conceito de usuário: qualquer pessoa com o site vê e edita todas as fichas da nuvem.

---

## 2. Arquitetura

```
Navegador (React SPA)
  └─ CharacterSheet.tsx  ── estado único `character` (useState) ──┐
       ├─ painéis/overlays recebem pedaços do estado + handlers   │
       └─ fetch('/api/characters...') ◀───────────────────────────┘
                     │
        dev: Vite proxy /api -> Express :3005 (server/app.ts)
        prod: Vercel -> funções em api/*.ts
                     │
              server/db.ts  ── @libsql/client ──▶  Turso (SQLite na nuvem)
```

- **Cliente** (`client/`): Vite com `root = client/`, alias `@` → `client/src`, `@shared` → `shared/`. Build vai para `dist/public`.
- **Servidor dev/próprio** (`server/`): `index.ts` sobe o Express (porta `API_PORT`/`PORT`/3005) e, em produção, serve `dist/public`.
- **Vercel** (`api/`, `vercel.json`): `api/characters.ts` e `api/characters/[id].ts` reimplementam as mesmas rotas de `server/app.ts` importando `server/db.ts`. `api/[[...path]].ts` devolve 404 para o resto (inclusive `/api/health`, que só existe no Express).
- **Estado**: não há store global (Redux/Zustand/Context). Tudo vive no `useState<CharacterData>` de `CharacterSheet.tsx` e desce por props.
- **Rotas cliente**: `wouter` (patch em `patches/wouter@3.7.1.patch`).

### Arquivos sem uso (podem ser removidos quando conveniente)
`ArmorSelector`, `DamageThresholds`, `DiceRoller2d12`, `Expertises`, `FuzzyText`, `ManusDialog`, `Map` em `client/src/components/`, `pages/Home.tsx`, `client/src/const.ts#getLoginUrl` e `shared/const.ts` (restos do template Manus). Na raiz: `auth`, `auth-wal`, `temp.txt`, `temp_msg.txt`, `transcript_msg.md`, `url.htm`, `extract.txt`, `README.mdgit`.

---

## 3. Glossário do domínio (regras implementadas)

> Fonte de verdade das regras implementadas = o código em `client/src/utils/`. Fonte das regras desejadas = livros em `docs/` e `a engenharia reversa definitiva.md`.

### Atributos
Três atributos: **Físico**, **Mental**, **Emoção**. O valor é o **número de faces do dado** (`d4, d6, d8, d10, d12, d20`; d20 = sobre-humano). Ver `utils/dice.ts`.
- **Degrau** (`getAttributeStep`): d4=0 … d20=5. Regras derivadas usam o degrau (Evasão, tamanho da mochila, mão de cartas, bônus de contra-ataque).
- Fichas antigas tinham 6 atributos (força, agilidade, vigor → físico; inteligência → mental; presença, vontade → emoção) e escala 0–5. A conversão acontece no carregamento.

### Perícias
Lista livre com dado de treino `d4–d12` (`PERICIA_DICE`). A perícia `id: '0'` "Teste sem treinamento" (d4) é obrigatória e sempre recolocada no topo (`ensureGenericPericia`). Algumas regras procuram perícias **pelo nome**: `Fortitude` (bloqueio), `Reflexos` (esquiva), `Luta` (aparar).

### Teste
Rola dado de Atributo + dado de Perícia (+ dados extras escolhidos no menu da perícia) e um dado de interferência (d20: 20 = **Crítico**, 1 = **Desastre**). Implementado em `components/DiceRoller.tsx`.
- **Marca 4**: se o dado de atributo ou de perícia (não anulado) tirar 4 e o atributo tiver Ferimentos, rola-se o **Dado de Ferimento** e o valor é subtraído.

### Vitalidade e Ferimentos (`utils/vitality.ts`)
- PV atuais/máximos. **Marco de Metade** (padrão: metade dos PV de referência; pode ser movido; consome ao ser atravessado; reativado manualmente). **Marco de Zero**: chegar a 0 gera Ferimento + **Teste de Lesão**.
- Até 3 Ferimentos, distribuídos entre `físico` e `mental` (o jogador escolhe — `pendingWoundChoices`). O 4º leva à condição **terminal** (fora de combate).
- Dado de Ferimento por quantidade no atributo: 1→d6, 2→d8, 3→d10.
- Só *dano* atravessa marcos; correções manuais de PV não geram Ferimentos.

### Determinação (campo `sanity`)
Barra "Determinação" (o campo no código ainda se chama `sanity`). Custo de habilidades como "Abraçar o Pavor" (5). Existe também o **Dado de Sanidade/Insanidade** (`sanityDie`, d4–d20).

### Esperança (`hope`)
Contador numérico com usos tabelados em `data/hope_use.ts` (ex.: "Forçar a Sorte", custo 1).

### Insanidades e Pavor
- Insanidades: `fobia`, `mania` (com contador de `compulsoes`) ou `surto`.
- **Pavor**: estado ativo em que um **Dado de Pavor** rola junto nos testes e **anula** (zera) dados com valor menor. Fonte `fobia` → d6; fonte `insanidade` → acompanha `sanityDie`.
  - **Vencendo o Pavor**: o Dado de Pavor tira 1 → o pavor termina.
  - **Abraçando o Pavor**: gasta 5 de Determinação; no teste atual o Dado de Pavor vira bônus (soma em vez de anular).
  - Visual: classe `pavor-mode` no `<html>`, tema roxo, onda de cor (`utils/pavorWave.ts`) e fundo `PavorGradient`.

### Evasão e Defesa ativa (`utils/activeDefenseLogic.ts`)
- **Evasão** = 7 + degrau de Físico + bônus da proteção − 3 se o inventário estiver sobrecarregado.
- **Cargas Defensivas**: guardadas como **bitmask** (`defensiveCharges`), com `maxDefensiveCharges` de 1 a 6 slots; gastar = limpar o bit mais baixo (`current & (current - 1)`).
- Defesas: **Bloqueio** (proteção leve/pesada + Fortitude; pesada pega o maior dado, leve o menor), **Esquiva** (sem proteção/leve + Reflexos; reduz o total do atacante), **Aparar** (Luta + arma corpo a corpo equipada; choque de armas, brecha, contra-ataque).

### Inventário (grid estilo Tetris)
Itens têm `shape` (matriz booleana até 5×5), `rotation`, `containerId` (`main`, `pocket`, `unassigned` ou id de mochila) e `position`. O contêiner principal (`mainContainer`) define as linhas (bolsos 2 … mochila militar 10); o degrau de Físico define as colunas seguras (4–8). Item além das colunas seguras = **sobrecarga** (−3 Defesa, −3 m de deslocamento). Tipos: `common`, `dead_weight`, `backpack`, `quick_draw`, `weapon`, `protection`. Armas do inventário são espelhadas em `weapons`.

### Armas
Dados de dano (`damageDiceCount`×`d damageDiceSides`), margem e multiplicador de crítico, perícia e atributo de ataque, `range` (`melee`/`ranged`), `tags` e efeito extra. `isActive` = equipada.

### Rituais e Conjuração (poker)
- Ritual tem até 3 **versões** (`versions[]`, `activeVersion`) com círculo, custo, duração, resistência, tipo (`dano`/`aflicao`/`suporte`).
- **Conjuração** (`components/ConjurationOverlay.tsx`, `utils/pokerLogic.ts`): o jogador monta uma mão de poker em até 3 turnos (comprar, descartar, presságios). Tamanho da mão vem do maior degrau entre Mental e Emoção (5–8 cartas). A força da mão (grau 0–5) × círculo dá o efeito: Desastre, Falha, Padrão, Discente, Discente Maximizado, Anomalia Narrativa. DT de resistência = 8 + grau + círculo. Símbolos de ritual em `data/symbols.ts`.
- Conjurações podem ser **suspensas** e retomadas — mas esse estado **não é salvo** (vive só na memória da página).

### Poderes paranormais
Lista simples `{ id, name, description }`.

---

## 4. Modelo de dados

O tipo `CharacterData` está declarado **dentro** de `client/src/pages/CharacterSheet.tsx` (não há arquivo de tipos compartilhado). Vários componentes redeclaram versões próprias e ligeiramente diferentes (`InventoryItem` em `InventoryGrid.tsx` tem `icon` e tipo `pocket`; `PokerConjureState` em `ConjurationOverlay.tsx`; `Ritual` em `RitualsPanel.tsx` tem `slotIndex`) — essa é a origem de parte dos erros do `pnpm check`.

```ts
CharacterData {
  name: string; vocation: string;
  attributes: { físico: number; mental: number; emoção: number };   // faces do dado
  skills: { id, name, origin, cost, effect }[];                       // "Habilidades"
  pericias: { id, name, training /* faces */, isGeneric? }[];
  hp: { current, max };  halfMarker: HalfMarker | null;
  wounds: { físico, mental };  pendingWoundChoices; injuryTestPending; terminal;
  sanity: { current, max };  sanityDie: number;                       // Determinação
  hope: number;
  evasion: { protection, defensiveCharges /* bitmask */, maxDefensiveCharges };
  inventory: InventoryItem[];  mainContainer?: 'bolsos'|'mochila_simples'|'mochila_tatica'|'mala'|'mochila_militar';
  weapons: Weapon[];
  insanities: { id, name, description, type, compulsoes? }[];
  pavor: { active, source: 'fobia'|'insanidade' };
  paranormalPowers: { id, name, description }[];
  rituals: { id, versions: RitualVersion[], activeVersion }[];
}
```

IDs de itens são gerados com `Date.now().toString()` no cliente; IDs de ficha com `nanoid(12)` no servidor.

---

## 5. Persistência (como os dados são salvos hoje)

Existem **três mecanismos independentes**, cada um com sua própria lista de campos:

### 5.1 Nuvem (Turso)
- Tabela única, criada sob demanda em cada chamada (`ensureTable`):
  ```sql
  characters(id TEXT PK, name TEXT, data TEXT /* JSON da ficha */, created_at TEXT, updated_at TEXT)
  ```
- A ficha inteira é um **blob JSON** em `data`. Não há versão de esquema, usuário, dono, nem histórico. `PUT` sobrescreve tudo (último a salvar vence).
- Endpoints: `GET /api/characters` (lista id/nome/updated_at), `GET/PUT/DELETE /api/characters/:id`, `POST /api/characters`. Limite de corpo 2 MB.
- O cliente serializa com `extractCharacterData()` (`CharacterSheet.tsx`), que **lista os campos à mão** e adiciona `attributeScale: 'dice'`.
- Botões: "Salvar ficha" (cria → recebe id), "Atualizar ficha" (PUT), "Gerenciar fichas" (`CharacterManager`: listar, buscar, abrir, duplicar, excluir).
- **Auto-save**: com auto-save ligado e um `characterId` atual, cada mudança no estado agenda um `PUT` 2 s depois (debounce).

### 5.2 localStorage
Só guarda preferências e ponteiros, nunca a ficha:
- `odv_current_character_id` — id da ficha aberta na nuvem.
- `odv_auto_save_enabled` — `'false'` desliga o auto-save.
- `theme` — tema (ThemeContext).

### 5.3 Arquivo JSON (exportar/importar)
`components/SaveLoad.tsx#handleSave` monta **sua própria lista de campos** e baixa `ficha-<nome>-<data>.json`. Importar chama o mesmo `handleLoadCharacter` da nuvem.

### 5.4 Carregamento
`handleLoadCharacter(data, cloudId?)` é o único ponto de entrada (nuvem e JSON). Ele normaliza e converte formatos antigos: skills antigas (`source`/`description`/`damage`), `expertises` → `pericias`, rituais sem `versions`, atributos legados e escala 0–5, nomes de atributo legados nas armas, vitalidade sem marcos.

### 5.5 Problemas conhecidos da persistência (confirmados no código)
1. **Recarregar a página pode apagar a ficha da nuvem.** `characterId` é restaurado do localStorage, mas a ficha **não é buscada** ao abrir: o estado começa com o personagem padrão ("Seu Personagem") e o efeito de auto-save roda na montagem — 2 s depois faz `PUT` dos dados padrão por cima da ficha salva.
2. **`mainContainer` não é salvo** — falta em `extractCharacterData` e no export JSON; ao carregar a mochila volta para `mochila_simples`.
3. **Export JSON incompleto** — não inclui `vocation`, `sanityDie`, `pavor`, `wounds`, `halfMarker`, `pendingWoundChoices`, `injuryTestPending`, `terminal`, `mainContainer`, nem `attributeScale` (então atributos importados de um JSON exportado são tratados como escala antiga 0–5 e convertidos errado). Exporta `ritualComponents`, que não existe mais.
4. **Três listas de campos para manter em sincronia** (`extractCharacterData`, `SaveLoad.handleSave`, `handleLoadCharacter`). Esquecer uma = campo perdido.
5. **Sem versão de esquema**: a detecção de formato antigo é por heurística (`attributeScale`, presença de campos).
6. **Sem controle de concorrência**: duas abas/dispositivos na mesma ficha sobrescrevem um ao outro.
7. **Sem autenticação**: a API lista, altera e apaga qualquer ficha.
8. **Arrays vazios não sobrescrevem**: ao carregar, `skills`/`pericias`/`rituals` vazios mantêm os da ficha anterior em memória (`loaded.length > 0 ? loaded : prev`), então abrir uma ficha sem rituais depois de uma com rituais "herda" os rituais.
9. **Estado de sessão não persistido**: conjurações suspensas, último efeito conjurado e histórico de rolagens se perdem ao recarregar (pode ser intencional).
