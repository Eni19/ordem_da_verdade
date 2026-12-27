# PROJECT.md

Visão, estado atual, roadmap e registro de decisões da ficha **Ordem da Verdade**.
Este é o documento "vivo" de planejamento: atualize-o sempre que uma decisão for tomada, uma feature entrar ou um problema for descoberto.

---

## Visão

Uma ficha digital que **joga junto**: o jogador registra o personagem e a própria ficha aplica as regras do sistema (testes, vitalidade, pavor, conjuração por cartas), com uma estética de horror ocultista marcante e animações que tornam cada rolagem um momento da sessão.

Princípios:
- **A regra mora no código, não na cabeça do jogador** — se o sistema tem uma regra, a ficha a calcula.
- **Funciona no celular, na mesa** — rápido de usar durante a sessão.
- **Nunca perder a ficha de alguém** — persistência confiável vem antes de feature nova.
- **Regras mudam** — o sistema está em desenvolvimento; o código deve facilitar trocar uma regra.

## Fontes de regras

| Fonte | Arquivo | Status |
|---|---|---|
| Codex Veritatis (sistema do autor) | `docs/main.tex`, `docs/Codex_Veritatis.pdf` | Principal |
| Regras do autor por tema | junto com as demais em `docs/regras/engenharia-reversa/` (marcadas "Fonte: autor": `02-pericias`, `13-insanidade`, `14-relacoes`) | **Vigente**: tem precedência sobre a engenharia reversa |
| "A engenharia reversa definitiva do Ordem 2" (homebrew da comunidade) | dividido por tema em `docs/regras/engenharia-reversa/` (original em `a engenharia reversa definitiva.md`) | Sistema-alvo das regras novas. Perfis já implementados; faltam níveis, vocações, equipamento, NEX, afinidades, rituais por pontuação alvo |
| Daggerheart | — | Inspiração (Esperança, marcos de dano) |

---

## Estado atual (dez/2026)

Implementado: atributos em dados com dado holográfico 3D · perícias com dado de treino · testes com crítico/desastre · vitalidade com Teste de Lesão · Determinação · reserva de sanidade e grau de insanidade (teste de sanidade, Forçar o Limite, Ruptura) · insanidades (fobia/mania/surto) · relações (4 graus, dado no próprio teste; aba no quadro de perícias) · pavor (vencer/abraçar) · evasão · inventário em grid com formas, rotação, mochilas e sobrecarga · armas e proteções · rituais com versões e conjuração por poker · perfis psicológicos (Executor/ímpeto, Analista/análise, Vigilante/prontidão) com catálogo de habilidades · salvar no servidor (SQLite, com histórico e revisões), auto-save, gerenciador de fichas, exportar/importar JSON.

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
| P9 | Baixo | Perfis: a rodada vira à mão ("Nova rodada"); "falhou" é marcado à mão porque os testes não têm DT; os PV de Guardião e o PD por Mente de Racionalidade inflexível não entram nos máximos sozinhos (a definir com o autor); "+1d6 no primeiro teste" de Planejamento defensivo é um botão, sem conferir se é o primeiro | `NeuralProfile.tsx`, `DiceRoller.tsx` |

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
- [x] Relações (regra do autor, `14-relacoes.md`), no visual do menu do olho

Pendentes do sistema do autor: insanidade (`docs/regras/engenharia-reversa/13-insanidade.md` — responder as perguntas em aberto antes). Perícias fixas com atributo-base: **feito**.

Ordem sugerida para a engenharia reversa (cada tema tem seu arquivo em `docs/regras/engenharia-reversa/`): nível e patamar (`03`) → vocações (`05`) → PV/PD calculados (`01`, `09`) → NEX e habilidades de elemento (`09`, `10`, `11`). Antes de equipamento (`06`, `07`) e rituais (`12`), decidir as divergências listadas em `docs/regras/README.md`.

A definir com o autor a partir do Codex Veritatis e da engenharia reversa (vocações com habilidade, NEX, afinidades, rituais por elemento).

### Visual em andamento: cérebro do perfil (2026-12-10)

Onde paramos, para retomar depois:
- **Layout**: seletor de perfil no topo (`ProfileSelect`). Na coluna da direita, ao lado da vitalidade, fica o **cérebro** (`components/NeuralProfile.tsx`), que substituiu a Esperança (`HopeCounter`), o painel do perfil e a roda de ações. O autor aceita que ele cresça e sobreponha outros elementos; o encaixe final fica para depois.
- **Cérebro** (referência do autor: cartaz com cérebro metade glitch iridescente, metade cinza; PNG em `client/public/profile/cerebro.png`): cena three.js em `components/brainGlitch.ts`, um plano com shader próprio. O hemisfério cinza é espelhado; o glitch colorido (mapa de gradiente cíclico, faixas esticadas, rastros que escapam do contorno) avança da esquerda conforme ímpeto/análise sobre o máximo (Vigilante fica fixo em 35%); ganhar recurso dá um disparo (tremor e separação de cores). Contorno branco em rabisco que "ferve" e hachura fina (técnica do scribble-outline, feita no shader); formação por ruído ao abrir (ideia do holo-formation); inclinação 3D com o cursor. Sem WebGL mostra o PNG parado. Paleta deslocada por perfil (`BRAIN_HUES`).
- **Interface**: microtexto de cartaz técnico nos cantos (recurso e valor, perfil/posto/PD, dados comprados e aumentos). Ao tocar, o cérebro é puxado para a direita (fica só a metade colorida à vista, recortada pela coluna) e as ações entram ao lado como **botões no estilo da ficha** (borda vermelha, Bebas, custo em mono; a primeira ação cheia em vermelho; indisponíveis apagadas), com −/+ do recurso no topo e "nova cena" embaixo. Fecha tocando no cérebro, fora dele ou com Esc. Ações montadas em `components/useProfileActions.ts`.
- **Tamanho**: no desktop a coluna tem 288 px (`md:w-72`) e o componente ocupa a **altura da caixa de vitalidade/determinação** ao lado, com os textos dos cantos alinhados ao topo e à base dela. No celular usa a largura toda. Rastros coloridos respiram e escorrem devagar para a esquerda.
- **Verificação**: o painel do navegador do app não tem WebGL; capturas feitas com Chromium do Playwright em SwiftShader (`--use-angle=swiftshader`), inclusive a ficha inteira em 1440 px e 375 px.
- **Tentativas descartadas pelo autor**: menu radial de pílulas curvas (referência collectui, "poluído demais"); cabeça de perfil com fibras em canvas 2D ("não condiz com o design descolado"); estilo "folha de teste de impressão" (retícula, marcas de registro, rabisco — referência recent.design "goat printer test sheet"); fundo pintado com anéis de vidro (referência "finance app onboarding"); cor branca nos controles; legenda embaixo do painel.
- **Ainda em aberto**: tamanho e posição finais do cérebro (pode crescer e sobrepor); tema roxo do Pavor não revisto; desempenho em celular fraco não medido (há pausa fora da tela).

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
- 2026-12-10 — Decisão do autor: **retirada toda a mecânica de Ferimentos** (Marcos de Metade/Zero, Ferimentos físico/mental, escolha do atributo, Dado de Ferimento e Marca 4 no teste, quadrado de ferimento nos atributos). Fica só PV, Teste de Lesão ao chegar a 0 e terminal marcado à mão. Fichas antigas carregam ignorando os campos; o banco mantém as tabelas (sem migração).
- 2026-12-10 — Painel de testes com **altura fixa** (o conteúdo variável rola por dentro) e, no desktop, a coluna dos dados rola por conta própria: antes, cada resultado, ferramenta do perfil ou o histórico aumentava a linha e esticava a área de habilidades.
- 2026-12-10 — Esperança e perfil viram uma **imagem viva**: o cérebro em three.js (`NeuralProfile` + `brainGlitch`) que acende com o recurso do perfil, com a interface reduzida a microtexto e ações sob toque. O menu radial testado antes foi descartado pelo autor.
- 2026-12-09 — Decisão do autor: Bloqueio usa Vigor e Esquiva usa Acrobacia (eram Fortitude e Reflexos); só perícia treinada (acima de d4) habilita a defesa. Rituais usam Ocultismo.
- (anteriores) Atributos passaram de 6 valores 0–5 para 3 atributos em dados (d4–d20); fichas antigas são convertidas ao carregar.
- 2026-12-10 — **Esperança removida** (pedido do autor): sai o contador do cérebro, o painel de usos (`HopeUseOverlay`, `data/hope_use.ts`, `hope.png`) e o ganho ao invocar fobia/mania. Fichas antigas carregam ignorando `hope`.
- 2026-12-10 — **Condição terminal removida** (pedido do autor): sai o botão "ativo/terminal" da vitalidade; chegar a 0 PV sempre deixa o Teste de Lesão pendente. Fichas antigas carregam ignorando `terminal`.
- 2026-12-10 — **Insanidade do autor implementada** (`13-insanidade.md`): Reserva de Sanidade em dados + Grau de Insanidade substituem o dado de sanidade (ficha antiga: o dado vira o grau). Botão "Teste de sanidade" ao lado da Determinação; o jogador compara a soma com o Horror de cabeça. **Um Dado de Pavor por cena**. Vencendo/Abraçando o Pavor continuam. Teste de Trauma e Tabela de Traumas ficam para depois. Provisório: teto da reserva com dados misturados (ver o arquivo da regra).
- 2026-12-10 — Quadro de insanidade vira **tórax vivo em three.js** (`ReserveChest` + `thoraxScene`): a **imagem de referência do autor** (`public/insanity/torax.jpg`, pedido explícito; a assinatura do artista fica na imagem) com efeitos de shader por cima, formação com o fluido do skill holo-formation e contorno dos dados com o `ScribbleOutlinePass` do skill scribble-outline; coração que bate mais rápido a cada grau, vasos que acendem, rabisco neon nas costelas, camada de glitch dos olhos (linhas e rasgos; o chuvisco de partículas saiu a pedido) que cresce com o grau, roxo no pavor e formação ao abrir. Os **dados da reserva** giram em 3D em volta do coração: dado novo cai girando, dado gasto some num clarão. Sai o vídeo Rorschach e o dado grande do grau. Teste de sanidade: o jogador escolhe a aposta tocando nos dados do tórax (o anel para, os escolhidos vêm para a frente) e a rolagem acontece no próprio quadro; o botão da ficha abre o painel nesse modo. Cada dado mostra o número do seu tamanho dentro. Comandos (teste, forçar o limite, pavor) colados embaixo do quadro, no mesmo bloco; a cor tema da insanidade é a variável `--insanity` do `index.css` (painel, menu do coração, tela do teste e contorno em rabisco dos dados; o passe de contorno recebe a cor em valores de tela). **Rosa neon #ff06ab**, o mesmo do d6 (testados e descartados a pedido: amarelos #eaff00, #ffd400 e #feff17, ciano #00e5ff, branco osso #f2ead8, vermelho do coração #ff4060, verde #7fff00, verde-petróleo #003b38 e azul-ardósia #6a5acd). Comandos na tipografia das perícias, hover sólido; o comando ativo é fundo na cor tema com texto preto. O − / + do grau saiu do cabeçalho (que virou título tipográfico) e fica só no menu do coração. Animações de peso no tórax (`playEffect`): no teste, os dados apostados são puxados para dentro do coração enquanto ele acelera e o quadro aperta, com clarão no auge antes da rolagem; ao forçar o limite, o coração dispara e a nova reserva explode dele; no teste sem reserva toca a mesma animação de forçar o limite e a falha entra direto (sem janela de "aplicar falha"). O teste não abre mais tela própria (a tela cheia e o mergulho no coração com o holo-formation foram testados e descartados a pedido): depois da absorção, os dados que sobraram voam para fora e os **rolos de cassino** (`SanityReels`) aparecem dentro do quadro: cada dado é um rolo de números na silhueta do seu formato; os rolos param um a um desacelerando; o último fica sozinho (os outros apagam, ele cresce, o quadro treme) e se arrasta até parar; um instante de silêncio e a soma bate com clarão. A linha do coração (ECG) que acompanhava os rolos saiu a pedido. Sem resisti / falhei: o jogador compara com o Dado de Horror e toca para voltar. A janela `SanityTestDialog` ficou só para navegador sem WebGL (aposta à mão + os mesmos rolos). Forçar o limite fora da regra continua tocável e mostra o porquê. **Em teste: todos os dados do painel em amarelo neon #eaff00**, contorno em rabisco incluído (antes cada tamanho tinha a sua cor e o contorno seguia a cor tema; as cores antigas estão anotadas em `thoraxScene.ts`). Fobias e manias ficam abaixo do bloco do tórax. Abertura do painel sem travar: o painel desliza com `translate` (não anima a largura); o tórax só monta depois do deslize, compila os shaders em segundo plano (`compileAsync`) antes do primeiro quadro e aparece em fade por cima de uma prévia em CSS (`.chest-loading`: o fluido escuro e marmorizado de onde a formação começa; a prévia com a foto do tórax foi descartada); o fluido do holo-formation só é calculado enquanto a formação acontece. Tocar no coração abre o menu do coração: os dados voam para fora, o fundo apaga em volta do coração e aparecem o grau atual e as formas de recuperar (recuperar 1 dado, descanso longo, fim da investigação).
- 2026-12-13 — **Em teste: olho no lugar do tórax** (pedido do autor) no quadro de insanidade: `public/insanity/olho.jpg` (imagem enviada pelo autor) com os mesmos efeitos de shader; a pupila faz o papel do coração (batida, anel de dados, toque e destaque do menu). Cor tema da aba (`--insanity`) no **verde-azulado do olho #0bdbd8** (mediana dos pixels turquesa vivos da imagem; testado antes e trocado a pedido: vermelho da íris #e81838) enquanto o olho estiver no fundo: o painel marca `<html data-fundo-insanidade>` e o `index.css` troca a variável. O anel de dados agora cai em cima do coração/pupila na tela (antes escorregava por estar mais perto da câmera). Cada fundo tem o seu caminho de dados (`orbit` em `BACKGROUNDS`: centro, largura, altura, inclinação e cantos): no tórax, a elipse de sempre em volta do coração; no olho, uma **amêndoa inclinada como a abertura das pálpebras**, maior, com a pupila na parte de cima. Os dados andam por distância percorrida (espaçados por igual mesmo perto dos cantos) e o caminho encolhe por igual, mantendo o formato, até nenhum dado vazar do quadro (conta com o raio do maior dado). Cantos acima de ~1.3 viram bico e os dados dos dois lados se encostam. Dados (arestas, número, contorno em rabisco, rolos) no **vermelho da íris #e81838** com o olho (com o tórax seguem no amarelo #eaff00). Reversível: `ACTIVE_BACKGROUND` em `thoraxScene.ts` volta para `'torax'` (fundo, rosa e dados amarelos juntos); para comparar sem mexer no código, `?fundo=torax` ou `?fundo=olho` na URL. O texto "toque no coração" e os nomes do menu continuam os do tórax enquanto o teste não for decidido.
- 2026-12-14 — **Relações** (regra do autor, `docs/regras/engenharia-reversa/14-relacoes.md`): 4 graus — o autor acrescentou **Conexão** (d10; Motivar 1d4 + 1d6 PD; sem ação extra) entre Vínculo e Devoção. Laços negativos usam os mesmos pontos e a mesma tabela (a ficha não distingue). Só o "+dado no teste ligado à pessoa" é automático (entra no próximo teste); Ajudar, Motivar e Ação extra são avisos animados para a mesa. A seção ocupa o lugar de Fobias e Manias no painel de insanidade, que ficam escondidas por enquanto (os dados continuam na ficha). Visual provisório: o autor vai estilizar depois.
- 2026-12-14 — Relações **sem contagem de usos** (pedido do autor): saem `usada`, "liberar" e "nova missão"; o limite de uma vez por missão fica com a mesa. Visual refeito no idioma do menu do olho, com cada laço numa linha só (nome · tipo do laço com slots do grau · usar) e os efeitos numa gaveta abaixo. O grau se escolhe tocando nos slots (no lugar de + / −), e o destaque é o tipo do laço, não o dado (pedido do autor).
- 2026-12-14 — Relações mudam de lugar (pedido do autor): viram uma "aba" do quadro de perícias, aberta pelo botão no espaço vazio da 2ª coluna (que tem uma perícia a menos) e fechada por uma seta de voltar, sem abas em cima. Ocupam o mesmo espaço das perícias (as perícias ficam invisíveis no lugar, para o quadro não mudar de altura) e usam as cores da ficha. Saem o contador de laços e a frase de ajuda. **Fobias e manias voltam** ao painel de insanidade.
- 2026-12-14 — Aba das relações sem inclinações (não combinava com o quadro de perícias) e, como as perícias, em **duas colunas de 6**: limite de **12 laços** para tudo caber sem rolar e sem mudar o tamanho do quadro (pedido do autor). Linhas mais baixas, "usar" no formato do Rolar; o novo laço se escreve no cabeçalho e os efeitos abrem por cima da lista, para nada empurrar a lista. O botão de entrada deixa de ser tracejado e ganha a anatomia de uma linha de perícia (seta no lugar do Rolar).
- 2026-12-14 — A aba das relações vira um **quadro de 12 vagas numeradas** que divide a altura inteira das perícias (a lista acabava antes do fim do quadro): a primeira vaga livre é o "+ novo laço", e cada laço mostra embaixo do nome o que o grau dá. O botão de entrada parecia uma perícia (pedido do autor): agora tem linguagem própria (moldura acesa, título em Cinzel, uma marca por laço, luz que atravessa ao passar).
- 2026-12-14 — O botão de entrada das relações com fonte e efeito próprios fugia do resto da ficha (pedido do autor): passa a usar o molde dos botões da ficha ("Gerenciar fichas": fundo preto, borda vermelha de 2px, ícone, texto mono em negrito, acende ao passar). A moldura e o ícone o separam das linhas de perícia.
- 2026-12-14 — Relações ganham arte a partir da **imagem de referência do autor** (mãos em pontilhado ligadas por um fio vermelho; usada por pedido explícito, como o tórax da insanidade): original em `assets/relacoes/maos-fio.jpg`, separada em máscaras de mãos e fio por `pnpm relacoes:arte` (`scripts/relacoes/arte.py`) em `client/public/relacoes/`; o fio segue a cor do tema. O botão de entrada vira a faixa das mãos com "Relações" em Bebas, e "usar" abre um menu no molde do menu do coração (mãos que se aproximam, fio que acende, efeitos em mola, clarão e carimbo). Depois de usar um efeito, a aba volta sozinha às perícias. A aba não tem mais rolagem própria (prendia a roda do mouse).
- 2026-12-15 — **Defesa ativa removida** (pedido do autor, sem reaproveitar nada): saem bloqueio, esquiva, aparar e as cargas defensivas; o campo `evasion` das fichas antigas é ignorado. Sem cargas, a Conjuração Impulsiva ficou **sem custo** até o autor definir outro. O botão "Teste de sanidade" ao lado da Determinação também sai (fica só no painel de insanidade). O espaço ficou para o botão "Nova cena".
- 2026-12-15 — **Nova cena e furtividade** (`15-furtividade.md`): o botão saiu do cérebro e foi para o quadro da vitalidade, com quatro tipos de cena. A furtividade abre num terço do quadro das perícias, no estilo das relações, com arte a partir de imagem de referência do autor (ver 2026-12-17). A busca do mestre é um toque no dado (com confirmação desde 2026-12-18), sem digitar valor, e o dano de quem foi descoberto não é automático. O grau e a reserva de sanidade saíram do lado da Determinação (ficam só no menu lateral).
- 2026-12-18 — Arte da furtividade. Testadas e descartadas pelo autor: a mão pedindo silêncio (várias versões), os olhos fechados com veias, a figura de corpo estrelado e a pintura da boca em neon (as originais da mão e do neon estão em `assets/furtividade/descartadas/`). Aprovada: a **figura encolhida dentro da boca, com o rato em volta** (imagem de referência do autor, uso por pedido explícito; ele pode editar a imagem depois). Original em `assets/furtividade/rato.jpg`; `pnpm furtividade:arte` tira o azul do fundo e separa o rato, com a ordem da linha do focinho ao rabo, em `client/public/furtividade/`. Se a imagem mudar, rever no script as medidas `CAIXA`, `FOCINHO` e `FIGURA`. Em three.js (hoje `components/SceneArt.tsx` + `sceneArtGl.ts`): o rato ferve e brilha na cor tema e mostra quanto resta do esconderijo; os dentes se fecham com o perigo; descoberto, o rato some e a boca grita. Formação holográfica, rabisco e glitch como no tórax. Fundo transparente. Ideia em aberto: mudar a forma de guardar os dados de esconderijo.
- 2026-12-18 — Furtividade, ajustes do autor: a **DT de Esconder-se e Distrair saiu da ficha** (o jogador diz se deu certo; `usosEsconder` e `usosDistrair` das cenas salvas são ignorados); dado recebido de aliado é rolado por quem recebe, só com o tipo escolhido, e por isso Distrair e Chamar atenção dizem ao aliado só o tipo; perder dados pede confirmação; o X do painel só fecha menus, e encerrar a cena foi para o fim do menu de ações.
- 2026-12-18 — **Perseguição** (`16-perseguicao.md`), no molde da furtividade: painel no mesmo lugar, imagem de referência do autor (pulmão, `assets/perseguicao/pulmao.jpg`, separado por `pnpm perseguicao:arte`) e dados de fôlego dentro dele. As duas cenas dividem a arte (`SceneArt.tsx` + `sceneArtGl.ts`, um shader com a deformação de cada imagem) e as peças de painel (`scenePanelParts.tsx`); o próximo tipo de cena entra por aí. A primeira versão tinha uma tela para montar o avanço; o autor achou etapas demais, e agora Avançar só arma o teste e a perícia é rolada na própria lista. Interpretações a confirmar com o autor: recuperar fôlego não passa da reserva inicial, e Esforço extra sobe o dado da perícia.
- 2026-12-26 — **Vocações do autor registradas** (`05-vocacoes.md`, `client/src/data/vocacoes.ts`): 10 vocações com valores por patamar substituem as 30 da engenharia reversa. Vocação e ocupação são coisas diferentes; a lista de ocupações (que também dão uma habilidade) ainda vem. Pendências para automatizar no arquivo da regra.
- 2026-12-26 — **Riqueza** (`06-equipamento-e-riqueza.md`): vale a regra do autor (7 categorias, espaços por preço I a VI) no lugar da engenharia reversa. Entra só como guia: categoria ajustada à mão, preço em branco para o jogador preencher em cada item, aviso quando passa dos espaços. Sem preços no catálogo (ficam para quando o catálogo completo for feito), sem bloqueio de compra e sem "nova missão". Pendente: o que fazer com o custo antigo das armas (base + aprimoramentos), que segue na bancada ao lado do preço.
- 2026-12-26 — **Nível, patamar e vocação na ficha** (pedido do autor): o topo mostra só nome, nível com patamar, vocação, ocupação e perfil; a habilidade da vocação é uma carta. As faixas de patamar do autor substituem as da engenharia reversa. Perito automático; Cativante, Marcial e Talentoso à mão por enquanto. Pela tabela, o d20 (sobre-humano) deixou de ser oferecido nos atributos, mas quem já tem mantém. Ocupação é texto livre até vir a lista.
- 2026-12-26 — **Criação guiada e level up** (pedido do autor): a distribuição de PV/PD (Forte, Equilibrado, Resoluto) é escolhida a cada nível, não uma vez só. Valem as faixas de patamar que já estavam na ficha, não as da tabela de progressão. PV/PD continuam editáveis à mão, e o nível também (corrige só o número). Treinamento só ensina habilidades do próprio perfil; poderes gerais entram quando houver lista.
- 2026-12-27 — **Level up sem janela** (pedido do autor): as escolhas são feitas na própria ficha, para o jogador ver a ficha mudar. As barras ganham um bloco por ponto, os dados trocam de forma, as perícias se escolhem na lista delas e Treinamento, perfil e vocação aparecem como cartas (de lado no celular). Uma faixa embaixo só conduz.
- 2026-12-27 — **Textos das habilidades de perfil por nível** (pedido do autor): cada nível tem o texto completo, que troca no lugar em vez de ganhar um parágrafo "Aprimorado"; o que mudou sai na cor do perfil. No level up a carta mostra o texto novo e, abaixo, o de hoje. Textos simplificados sem mudar a regra. Leituras adotadas onde o livro é ambíguo: Retaliação Aprimorada preenche **um** espaço por rodada no total (PV ou PD); gastar PD em habilidade não conta como perder PD; Olhar infalível Aprimorado troca o custo de 2 PD por uma re-rolagem grátis por teste.
