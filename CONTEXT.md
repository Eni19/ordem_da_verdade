# CONTEXT.md

Contexto técnico e de domínio da ficha **Ordem da Verdade**. Este é o documento de referência: descreve o que o código faz **hoje**.
Quando o código mudar, atualize este arquivo no mesmo commit.

---

## 1. O que é

Uma ficha de personagem interativa para um RPG de horror investigativo baseado em Ordem Paranormal / "Ordem 2", com regras homebrew do autor (Codex Veritatis) e ideias de outros sistemas (Daggerheart — por isso o nome do pacote `daggerheart-sheet`).
A ficha não é só um formulário: ela **rola os testes**, aplica as regras (vitalidade, pavor, conjuração) e anima tudo. É usada pelo jogador durante a sessão, inclusive no celular.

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
        prod: node dist/index.js (Express servindo dist/public + /api)
                     │
              server/db.ts → server/storage/  ── node:sqlite ──▶  data/ordem_da_verdade.db
```

- **Cliente** (`client/`): Vite com `root = client/`, alias `@` → `client/src`, `@shared` → `shared/`. Build vai para `dist/public`.
- **Servidor dev/próprio** (`server/`): `index.ts` sobe o Express (porta `API_PORT`/`PORT`/3005) e, em produção, serve `dist/public`.
- **Vercel** (`api/`, `vercel.json`): os arquivos em `api/` só reexportam o app Express de `server/app.ts`. **Atenção:** com SQLite em arquivo, a Vercel não persiste as fichas (disco temporário) — ver decisão de hospedagem em `PROJECT.md`.
- **Estado**: não há store global (Redux/Zustand/Context). Tudo vive no `useState<CharacterData>` de `CharacterSheet.tsx` e desce por props.
- **Rotas cliente**: `wouter` (patch em `patches/wouter@3.7.1.patch`).

### Arquivos sem uso (podem ser removidos quando conveniente)
`ArmorSelector`, `DamageThresholds`, `DiceRoller2d12`, `Expertises`, `FuzzyText`, `ManusDialog`, `Map` em `client/src/components/`, `pages/Home.tsx`, `client/src/const.ts#getLoginUrl` e `shared/const.ts` (restos do template Manus). Na raiz: `auth`, `auth-wal`, `temp.txt`, `temp_msg.txt`, `transcript_msg.md`, `url.htm`, `extract.txt`, `README.mdgit`.

---

## 3. Glossário do domínio (regras implementadas)

> Fonte de verdade das regras implementadas = o código em `client/src/utils/`. Fonte das regras desejadas = livros em `docs/`: todas separadas por tema em `docs/regras/engenharia-reversa/` — textos do próprio autor (vigentes: `02-pericias`, `05-vocacoes`, `13-insanidade`, `14-relacoes`) e o livro "engenharia reversa do Ordem 2" (índice, precedência, glossário e divergências em `docs/regras/README.md`).
>
> **Visão geral do sistema-alvo** (engenharia reversa): personagem tem 3 atributos e 20 perícias em dados (d4–d12, "passos"); um teste rola atributo + perícia e usa o maior (RA) e o menor (RB) resultado; nível 1–10 em 4 patamares libera Treinamentos (habilidades Base → Aprimorado → Máximo); perfil psicológico + vocação dão as habilidades iniciais; PV/PD crescem por nível e por NEX; o NEX (0–99%) libera poderes de elemento, alterações e, aos 50%, uma afinidade (Sangue, Morte, Conhecimento, Energia); rituais acumulam pontuação alvo com testes de Ocultismo. Do sistema do autor: as 21 perícias têm atributo-base fixo, e Aptidão/Ofício têm um campo escolhido por personagem, e a insanidade usa uma **Reserva de Sanidade** de dados apostados contra um Dado de Horror, com 6 graus (8d4 → 3d20), Pavor ao falhar e teste de Trauma ao zerar a Determinação. A ficha atual mistura isso com regras do Codex Veritatis (pavor, ferimentos, defesa ativa, conjuração por poker).

### Atributos
Três atributos: **Físico**, **Mental**, **Emoção**. O valor é o **número de faces do dado** (`d4, d6, d8, d10, d12, d20`; d20 = sobre-humano). Ver `utils/dice.ts`.
- **Degrau** (`getAttributeStep`): d4=0 … d20=5. Regras derivadas usam o degrau (tamanho da mochila, mão de cartas).
- Fichas antigas tinham 6 atributos (força, agilidade, vigor → físico; inteligência → mental; presença, vontade → emoção) e escala 0–5. A conversão acontece no carregamento.

### Perícias
**Lista fixa** do sistema do autor (`data/pericias.ts`, regra em `docs/regras/engenharia-reversa/02-pericias.md`): 21 perícias. Cada uma tem **atributo-base** (botão destacado no menu de rolagem; os outros atributos continuam disponíveis). Editáveis: o dado de treino (`d4` = destreinado … `d12`) e, em **Aptidão** e **Ofício**, o **campo** — o personagem tem um só (`field`), e o teste sai como "Aptidão (Exatas)". Não há adicionar, apagar, renomear nem reordenar.
- `utils/pericias.ts`: `createDefaultPericias`, `buildPericias` (carregar: treino por id; fichas antigas por nome, com apelidos Bruxaria → Ocultismo, Inspecionar → Pesquisar, Fortitude → Vigor, Reflexos → Acrobacia, Guerra → Aptidão (Tática); várias linhas de campos antigas viram uma, a de maior treino; sem equivalente → `legacyPericias`, só guardadas), `isPericiaTrained` (acima de d4), `getPericiaDie`.
- Regras que usam perícias: Transe ritualístico e conjuração = **Ocultismo** (`PERICIA_IDS.rituais`); teste de arma = perícia da arma (Luta/Pontaria/Ocultismo) pelo treino da ficha.

### Teste
Rola dado de Atributo + dado de Perícia (+ dados extras escolhidos no menu da perícia) e um dado de interferência (d20: 20 = **Crítico**, 1 = **Desastre**). Implementado em `components/DiceRoller.tsx`. O menu da perícia também sobe ou desce **passos** do dado da perícia e do atributo só naquele teste (`aplicarPassos` em `utils/dice.ts`), sem o limite do patamar.

### Vitalidade (`utils/vitality.ts`)
- PV atuais/máximos; dano e cura pelos botões, correção manual pelos campos.
- Chegar a 0 PV por *dano* deixa um **Teste de Lesão** pendente (o jogador marca como resolvido). Correção manual não gera o teste.
- A condição **terminal** (botão "ativo/terminal") foi retirada em 2026-12-10 (pedido do autor); fichas antigas carregam ignorando `terminal`.
- A mecânica de **Ferimentos** (Marcos de Metade/Zero, Ferimentos físico/mental, Dado de Ferimento, Marca 4) foi **retirada** em 2026-12-10. Fichas antigas ainda trazem `wounds`, `halfMarker` e `pendingWoundChoices`; esses campos são ignorados ao carregar (`normalizeVitality`).

### Determinação (campo `sanity`)
Barra "Determinação" (o campo no código ainda se chama `sanity`). Custo de habilidades como "Abraçar o Pavor" (5). Chegar a 0 ainda não dispara o teste de Trauma (aguarda a Tabela de Traumas).

### Reserva de Sanidade e Grau de Insanidade (`sanityReserve`, `utils/sanity.ts`)
- **Grau** 0 São (8d4) · 1 Abalado (7d6) · 2 Perturbado (6d8) · 3 Degradado (5d10) · 4 Insano (4d12) · 5 À beira da ruptura (3d20). Substitui o antigo dado de sanidade (`sanityDie`): ficha antiga vira o grau do mesmo dado, com a reserva cheia.
- **Reserva**: contagem por tamanho de dado (`{ 4: 2, 6: 7 }`), porque Forçar o Limite mistura tamanhos.
- **Teste de sanidade** (botão no painel de insanidade): aposta ≥ 1 dado, os apostados saem ao rolar; a ficha mostra a soma e o jogador compara **de cabeça** com o Dado de Horror do mestre e informa resistiu/falhou. Falha → Dado de Pavor (d6 por padrão; o mestre pode dar d8–d20).
- **Reserva vazia**: o teste falha sozinho, sem rolagem → +1 grau e reserva cheia do novo grau; no último grau, **Ruptura** (`ruptured`).
- **Forçar o Limite**: ≤ 2 dados, 1× por cena (`forcedLimitThisScene`, zera na nova cena), +1 grau e soma a reserva nova; impossível no último grau.
- **Descanso longo**: +⌈cheia ÷ 3⌉ dados do grau, sem passar do total de dados da capacidade. **Fim da investigação**: reserva cheia do grau atual (os dados de outros tamanhos saem).
- Grau ajustável à mão no painel (decisão narrativa do mestre).

### Relações (`relacoes`, `utils/relacoes.ts`, tabela em `data/relacoes.ts`)
Regra do autor em `docs/regras/engenharia-reversa/14-relacoes.md`. "Aba" do quadro de perícias (`components/RelationsSection.tsx`, aberta em `Pericias.tsx`): o botão **Relações** fica no espaço vazio da 2ª coluna (no celular, no fim da lista) e mostra os dados guardados; as relações ocupam o mesmo espaço das perícias, sem rolar: um quadro de **12 vagas** numeradas (`RELACAO_LIMITE`, duas colunas de 6 a partir de lg) que divide a altura toda; voltam pela seta. Cores da ficha (`.rel-scope` faz `--rel-accent` = `--primary`).
- **Graus** (slots, à mão): 1 Afinidade d6 · 2 Vínculo d8 · 3 Conexão d10 · 4 Devoção d12. Os benefícios acumulam: +dado no teste ligado à pessoa e Ajudar (+dado no teste dela) em todos; Motivar a partir do Vínculo (2d4, 1d4 + 1d6, 2d6 PD para a pessoa); ação extra com a pessoa em perigo só na Devoção. Laços negativos usam a mesma tabela (a ficha não distingue).
- **Linha** por laço: nome (Bebas, editável) · **tipo do laço** em destaque (Cinzel na cor do tema, brilho crescente, glitch na Devoção) com 4 **slots** do grau embaixo (tocar num slot = `definirGrau`) e o dado pequeno · **usar** (formato do Rolar). Classes `.rel-*` em `index.css`.
- **Invocar** ("usar" abre os efeitos do grau por cima da lista, no mesmo espaço). A ficha **não conta usos** (decisão do autor, 2026-12-14). Só **meu teste** é automático: o dado fica em `dadoPendente` (o botão pulsa mostrando o dado) e entra no próximo teste de perícia ou de arma (`takePendingBonusDice`, junto com os dados do ímpeto); "desistir" tira antes de rolar. Ajudar, Motivar (rola os dados e mostra o total) e Ação extra viram um carimbo, para anunciar na mesa.

### Nível, patamar, vocação e ocupação
- **Nível** (`nivel`, 1–10) no topo; o **patamar** (iniciante 1–2, veterano 3–5, elite 6–8, lenda 9–10) sai dele e nunca é salvo (`data/patamares.ts`, `utils/nivel.ts`). Limita os dados oferecidos em atributos e perícias; valor já acima do limite é mantido.
- **Criação e level up** (`utils/levelUp.ts`, `components/levelup/`): `useLevelUp` guarda as escolhas e calcula a `previa`, que a página mostra no lugar da ficha enquanto o level up está aberto; `secao(id)` acende só a parte da etapa. `progressao` guarda se a ficha foi criada, o histórico de cada nível (para desfazer) e quanto dos máximos veio de Robusto/Resoluto. PV e PD máximos são números salvos: cada nível soma o ganho. Ao mudar `nivel` ou `vocation`, passe por `sincronizarBonusVocacao`. Ficha sem `progressao` conta como criada e não muda de valor.
- **Vocação**: talento inato, uma por personagem (`vocation` = id; `vocacaoEscolha` = atributo do Focado ou perícia do Perito). A habilidade é uma carta em `skills` com `catalogId` "vocacao.<id>", mantida por `syncCartaVocacao`; o texto sai do catálogo (`data/vocacoes.ts`) e do patamar. Só o **Perito** é automático: use as perícias já com `comPerito` (a constante `pericias` em `CharacterSheet`), não `character.pericias`, para testes.
- **Ocupação** (`ocupacao`): outro sistema, que também dará uma habilidade; texto livre até existir a lista.

### NEX (exposição paranormal)
Segundo nível, em `nex` (vai para `extra`): `{ valor, poderes: [{ marco, id, escolha? }], bonus }`. Lógica em `utils/nex.ts`, catálogo em `data/elementos/` (um arquivo por elemento), interface em `components/nex/` dentro do painel de rituais.
- **Marcos** de 10 em 10% até 99%; por enquanto a ficha para em `NEX_LIMITE` (60%). Cada um dá +2 PV e +2 PD e, menos o de 50% (Afinidade, ainda não implementada), um **poder paranormal**.
- **Máximos**: `bonus` guarda quanto dos PV e PD máximos veio do NEX; `sincronizarBonusNex` soma só a diferença (ao mudar o NEX, no level up e ao carregar). Os poderes dos quatro elementos têm mecânica.
- **Escolha do poder** (`RitualPoderes` + `ritualCena.ts`, three.js): o círculo se deita como um altar e as cartas do elemento se levantam das luas, uma mão por elemento, com começo e fim. Ao aprender, a carta carrega, estoura e entra no marco. O círculo não se move com o mouse (pedido do autor).
- **Cartas**: cada poder aprendido vira uma carta em `skills` com `catalogId` "nex.<marco>.<id>", mantida por `syncCartasNex` (quem manda é `nex.poderes`); excluir a carta esquece o poder (`esquecerPoder`) sem mexer no NEX, e o marco volta a ficar por escolher; trocar é no círculo. Arte: ilustração em `data/skillArt.ts` com o id do poder ou, sem ela, o sigilo de `data/sigilos.ts`. Poder novo precisa do seu sigilo.
- **Carta 3D** (`components/carta3d.ts`): a mesma na vitrine de habilidades e no NEX, com material fosco. Não volte com verniz ou brilho forte: tapavam a arte (pedido do autor).
- **No círculo** (`CirculoNex`): cada marco acende um trecho das runas do anel (só os sigilos, todos da mesma cor, sem fundo e sem animação contínua, a pedido do autor); o ponto do marco leva a cor do elemento do poder e fica vazado se falta escolher. Os olhos menores do triângulo recuam e avançam. Recuar apaga o poder do marco.

### Habilidades de Sangue
Estado em `sangue` (vai para `extra`): `{ derramado, forma, ferramentaPronta, pericia, presa }`. Lógica em `utils/sangue.ts`. O poder é jogado na **frente da própria carta** (`components/CartaSangue.tsx`, dentro de `SkillsList`; pedido do autor): a arte apaga em repouso e acende em uso, e os dados (`DadoCarta`, o mesmo dado 3D dos testes) ficam sobre ela. O `HoloDie` usa um renderizador WebGL e um laço de animação só para todos os dados da ficha: não crie um por dado. Em repouso ele desenha a 30 quadros por segundo; sobre uma carta (`calmo`), a 24; e `pausarDados` segura todos enquanto uma carta vira. Ter o poder vem de `nex.poderes`. Sem Afinidade por enquanto.
- **Arma de sangue**: moldar custa 2 PV, e trocar de forma (no alto da carta) é moldar de novo; desfazer é de graça. A arma tem Atacar na carta, com Físico + Luta ou Pontaria (escolha salva em `pericia`) e dano RA+2; a ferramenta dá +1 passo no próximo teste de perícia e pode ser usada de novo sem pagar.
- **Sangue fervente**: com PV abaixo da metade do máximo, cada dado do teste no valor máximo ferve e **o jogador rola de novo, um por um**, no painel de testes (`rolarFervura`), em cadeia. Soma no **total**; RA, RB e os dados da furtividade olham só para os dados originais. Dado anulado pelo Pavor não ferve. Vale também para o dado do explosivo e os do Sangue vivo. Quem ferve é decidido na hora da rolagem. Na barra de PV: um risco na metade e bolhas enquanto ferve.
- **Sangue vivo**: o jogador põe o d4 na carta quando é ferido (até 3; o dano não põe sozinho) e absorve quando quiser. Tocar em um dado o tira.
- **Espreitar a presa**: a carta mostra o nome da presa embaixo do título; d4 + um passo por pista marcada. Com um teste na tela (`TesteNaMesa`), tocar no dado rola e a carta oferece os dados do teste para trocar (`TrocaDeDado`). Uma rolagem por teste, antes do dano; só a troca gasta o uso (o primeiro da cena é grátis, depois 1 PD).
- **Fim de cena ou cena nova** (`secarSangue`): somem os dados e o que foi moldado; a presa e as pistas ficam e o uso grátis volta.
- **Animação** (`BocaSangue.tsx`): as veias tomam a ilustração, a carne se rasga e uma boca se abre e morde. Acontece ao moldar (Arma), ao começar a ferver (Fervente), ao absorver (Vivo: ela engole os dados, e o PV sobe na mordida) e ao escolher ou usar a presa (Espreitar). Em repouso ficam as veias, que crescem com os dados e as pistas; o ataque e a fervura dão só uma batida (`tranco`).

### Habilidades de Morte
Estado em `morte` (vai para `extra`): `{ adiado, escapou, guardado, trocou, surto, dadoDoSurto, tentou }`. Lógica em `utils/morte.ts`, cartas em `components/CartaMorte.tsx`, no mesmo modelo das de Sangue (peças comuns em `PecasPoder.tsx`, estilo e cores por elemento em `poderes.css`). Sem Afinidade por enquanto.
- **Rodada**: a ficha não sabe quando ela vira. "Passar rodada" em qualquer carta de Morte, ou "Nova rodada" no perfil, é o **mesmo** aviso (`passarRodada` na ficha): baixa o adiado, cresce o dado guardado, devolve a tentativa a mais e os usos por rodada do perfil. O aviso na tela traz Desfazer.
- **Escapar da morte**: d4 no 4, menos 1 por rodada; no 0, "Aconteceu" limpa a carta. Uma vez por cena; o ✕ desfaz e devolve o uso.
- **Potencial aprimorado**: com um teste na tela, a carta oferece só o **menor** dado para guardar (no empate, os menores; o jogador é quem sabe se falhou). Cresce 1 por rodada até o máximo. Em **outro** teste, tocar nele e escolher **qualquer** dado para sair (`TrocaDeDado`, a mesma troca da presa); depois disso, só guarda outro na próxima rodada (`trocou`). Dado guardado não ferve: não foi rolado agora.
- **Surto temporal**: Descansar e Relaxar curam o nível em PV ou PD; Consertar devolve 1 PA à primeira peça gasta; Exercitar deixa um d6 na carta, que entra no próximo teste ao ser tocado. Ler e Outra existem na regra (`ACOES_SURTO`), mas estão ocultas da carta por enquanto. "Interlúdio feito" quita a dívida.
- **Dilatação temporal**: sempre ativa (falar devagar é por conta do jogador); o único botão é o da tentativa a mais, uma vez por rodada.
- **Fim de cena ou cena nova** (`fimDeCenaMorte`): o dado guardado se perde e o uso de Escapar volta. O que foi adiado continua vindo, e o surto continua em dívida.
- **Animação** (`EspiralMorte.tsx`): shader que redesenha a própria ilustração, torcida, sob uma espiral de nanquim. Usa o renderizador compartilhado dos dados e só trabalha enquanto se move. A tinta que fica parada na carta mostra o estado: aperta a cada rodada em Escapar e Potencial, e marca a dívida do Surto e a tentativa usada. Nada quica em Morte: o dado recua, trava e bate no número novo (`useTique`).

### Habilidades de Conhecimento
Estado em `conhecimento` (vai para `extra`): `{ visto, previu, olhosFechados, resposta }`. Lógica em `utils/conhecimento.ts`, cartas em `components/CartaConhecimento.tsx`, no mesmo modelo das de Morte. Sem Afinidade por enquanto.
- **Precognição**: tocar em um atributo gasta 1 PD e rola o dado dele; o valor fica na carta. O próximo teste com esse atributo (perícia, arma ou Sensitivo) usa o dado e o valor vistos sozinho (`comPrevisao` na ficha, `previsto` no `DiceRoller`): esse dado já entra parado e só o outro rola. Uma vez por rodada; "Passar rodada" descarta o que não foi usado.
- **Visão do oculto**: ver auras e sentir o paranormal por perto é só texto, sem botão. "Fechar os olhos" abre uma tela preta (`NoEscuro.tsx`) em que tocar em qualquer lugar rola Percepção, com o total enorme para outra pessoa ler. Enquanto os olhos estão fechados, +1d8 entra em todo teste de Percepção, também fora dessa tela ("Ver a ficha" a fecha sem abrir os olhos).
- **Sensitivo**: o jogador escolhe o dado de Emoção da pessoa; 2 PD rolam a Emoção dele + a dela. Não é teste de perícia: não leva bônus de Perito nem gasta passos de perícia, mas leva os dados extras pendentes.
- **Expansão de conhecimento**: o jogador pergunta em voz alta e toca em "Perguntar": 4d6 rolam e param um a um. Os números repetidos acendem assim que fazem par; com todos parados, o olho os engole, se abre e a pupila se dilata até caber nela o sentido da tabela (lida do próprio texto do poder), escrito em sinais que viram letras (`OlhoResponde.tsx`). Com dois pares a pupila se parte em oito, uma resposta em cada metade; sem par, o olho se fecha: "Silêncio"; três iguais injetam o olho e avisam que o Outro Lado também pergunta. "Fechar o olho" encerra.
- **Fim de cena ou cena nova** (`fimDeCenaConhecimento`): os olhos se abrem e a previsão se perde; a resposta do Outro Lado fica.
- **Animação** (`EscritaConhecimento.tsx`): anéis de sinais se escrevem sobre a arte escurecida e um olho se abre, encara e se fecha; só então os dados rolam, onde ele estava. A base comum dos efeitos dos quatro elementos é `EfeitoDaArte.tsx`.

### Habilidades de Energia
Estado em `energia` (vai para `extra`): `{ numero, trocouNoTeste, duelo, azar, torre, empilhando, caiu, falhaCritica }`. Lógica em `utils/energia.ts`, cartas em `components/CartaEnergia.tsx`, no mesmo modelo das outras. Sem Afinidade por enquanto.
- **Afortunado**: "Desafiar" gasta 1 PD (`CUSTO_DESAFIO`), a carta conta "Jo, ken, pô" no ritmo do raio e os jogadores jogam com as próprias mãos. Depois um raio parte a carta em duas metades, "Venci" e "Perdi": toca-se no resultado, e essa metade toma a carta inteira (`DueloEnergia.tsx`). "Empate" conta de novo, sem outro PD. `duelo` é `valendo`, `venceu` ou `perdeu`; o ✕ desfaz e devolve o PD. Ao vencer, quem aplica é o outro jogador. Ao perder, `azar` fica ligado até o próximo teste da ficha (mesmo em outra cena): os dados param e o maior cai para o valor do menor. Só um dado muda.
- **Golpe de sorte**: sozinho. Dois ou mais dados do teste no valor máximo (atributo, perícia e extras que somam no total) fazem um crítico, por cima do d20 de presságio, inclusive do desastre. Não contam dados anulados pelo Pavor, o dado igualado pelo Afortunado nem número acima do dado (7 no d6). Se um dos dados mudar, volta a valer o presságio.
- **Número da sorte**: começa em 7. Com um teste na tela, tocar em um dado troca o valor dele pelo número, e o valor que saiu vira o número. Um dado por teste. O número pode passar do máximo do dado. A ficha não sabe quando a sessão começa: o botão no alto da carta volta para 7.
- **Causalidade fortuita**: a torre de verdade é montada pelo jogador na mesa; a carta sorteia o dado e guarda a ordem (`torre`, da base para cima). "Pôr a base" põe o d6; "Girar" gasta 1 PD (`CUSTO_EMPILHAR`) e sorteia só entre os formatos que faltam (o mesmo que rolar de novo o repetido); depois, "Aguentou" ou "Caiu". Cair ao empilhar é aviso (a falha daquele teste vira crítica); cair sem querer liga `falhaCritica`, e o próximo teste da ficha sai com presságio 1, mesmo em outra cena. O ✕ reergue a torre. Cena nova desmonta.
- **Animação** (`RaioEnergia.tsx`): a carta fica sem luz, os traços da ilustração viram fios elétricos e o raio cai três vezes, cada vez mais forte; na última a imagem derrete antes de voltar.

### Esperança (removida)
Retirada da ficha em 2026-12-10 (pedido do autor): sem contador, sem tabela de usos e sem ganho ao invocar insanidades. Fichas antigas ainda trazem `hope`; o carregamento ignora o campo (o banco continua guardando o que já existe).

### Insanidades e Pavor
- Insanidades: `fobia`, `mania` (com contador de `compulsoes`) ou `surto`.
- **Pavor**: estado ativo em que um **Dado de Pavor** rola junto nos testes e **anula** (zera) dados com valor menor. O dado fica em `pavor.die` (padrão d6). Fontes: `sanidade` (falha no teste), `fobia`, `insanidade` (ativado à mão).
  - **Um Dado de Pavor por cena** (decisão do autor, 2026-12-10): `pavor.sceneUsed` marca que a cena já deu o seu; outra falha não acumula nem troca. A nova cena libera; "Encerrar" no painel (mestre) também libera.
  - **Vencendo o Pavor**: o Dado de Pavor tira 1 → o pavor termina.
  - **Abraçando o Pavor**: gasta 5 de Determinação; no teste atual o Dado de Pavor vira bônus (soma em vez de anular).
  - Visual: classe `pavor-mode` no `<html>`, tema roxo, onda de cor (`utils/pavorWave.ts`) e fundo `PavorGradient`.

### Defesa
- Não há Evasão (removida em 2026-12-29) nem defesa ativa (saiu em 2026-12-15). A proteção é por **pontos de armadura** (ver o painel de equipamento).

### Cenas e furtividade (`utils/cena.ts`)
- **Nova cena** (`SceneButton.tsx`, no quadro da vitalidade): investigação, combate, furtividade ou perseguição; furtividade e perseguição têm mecânica e painel, as outras só marcam o tipo. Com uma cena aberta, o botão mostra o nome dela e, por ele, se começa outra ou se encerra a atual. Campo `cena` da ficha (vai para `extra`), `null` sem cena.
- **Dados de esconderijo**: cada dado do teste inicial, separado. Tocar num dado marca todos os de mesmo valor e, confirmando, eles saem; sem dados, **descoberto**. Esconder-se e Distrair: o jogador rola a perícia que quiser na lista e diz se deu certo (a DT fica com a mesa). Dado recebido de um aliado: escolhe-se o tipo e a ficha rola.
- **Perseguição** (`utils/perseguicao.ts`, `cena.fuga`): **dados de fôlego** (d6) pelo atributo Físico (d4 = 2 … d12 = 6, d20 = 7), gastos como bônus ao avançar. O jogador diz se deu certo e soma a RA (ou a RB, se falhou) aos **pontos de avanço (PA)**. Esforço extra: +1 passo e −1d4 PV, um d4 a mais a cada uso. Perícia que não seja Atletismo vale uma vez por cena.
- O `DiceRoller` avisa os dados do teste parado na tela por `onTestResult` (de novo, com o mesmo id, se um dado for rerrolado).

### Riqueza
Regra do autor em `docs/regras/engenharia-reversa/06-equipamento-e-riqueza.md`; código em `utils/riqueza.ts` + `data/riqueza.ts`, tela em `equipment/WealthPanel.tsx` (abaixo do inventário).
- **Categoria de riqueza** (campo `riqueza`, 1 a 7, começa em 2): ajuste manual. Define os **espaços de compra** de cada preço (I a VI).
- **Preço** (campo `preco` do item: 0 = nulo, 1–6 = I a VI, ausente = em branco): o jogador preenche na bancada do item. Cada item ocupa o menor espaço livre de preço igual ou maior (`distribuirEspacos`).
- É só um **guia**: passar dos espaços avisa, não impede. Sem preços no catálogo e sem "nova missão" (decisão do autor).

### Inventário (grid estilo Tetris)
Itens têm `shape` (matriz booleana até 5×5), `rotation`, `containerId` (`main`, `unassigned` ou id de mochila; `pocket` é legado e vira `main` ao carregar) e `position`. O contêiner principal (`mainContainer`) define as linhas (bolsos 2 … mala cargueira 8); o degrau de Físico define as colunas (4–8). **Sem sobrecarga** desde 2026-12-11 (pedido do autor): o grid tem só as colunas do Físico; item de ficha antiga que estava na antiga zona de sobrecarga alarga o grid até ele, sem penalidade. Tipos: `common`, `dead_weight`, `backpack`, `quick_draw`, `weapon`, `protection`. Armas do inventário são espelhadas em `weapons`.

**Painel de equipamento** (`InventoryPanel.tsx` + `components/equipment/`, desde 2026-12-11; refeito em 2026-12-12 no formato do quadro de insanidade): um cartão (`EquipmentCard.tsx`) com cabeçalho (slot selecionado, nome em Bebas), o quadro com a silhueta anatômica do autor (`public/equipment/silhueta.webp`) desenhada em three.js (`silhouetteScene.ts`: mesmo idioma do tórax — coração batendo, vasos acendendo, contorno em rabisco vermelho/branco fervendo, glitch, linhas finas e formação holográfica; sem WebGL mostra a imagem parada) e embaixo a faixa de comandos do slot (Atacar/Editar/Soltar para armas). Os 8 slots são caixas da ficha (fundo preto, borda vermelha, selecionado preenchido) nas laterais, ligados ao ponto do corpo (`silhouetteFigure.ts`) por linhas finas: Acessório, Vestimenta, Mochila, Mão 1, Mão 2, Ferramenta, Caderno (o slot Proteção saiu em 2026-12-14; cada lado reparte a altura igualmente entre os seus slots, `slotRowFraction` em `EquipmentStage.tsx`, então os 3 da direita ficam no topo, no meio e embaixo). Mãos = armas com `isActive` (arma Grande ocupa as duas); Mochila = `mainContainer`, que só se troca pelo catálogo (aba Mochilas; desde 2026-12-14 o slot só mostra o espaço, sem setas); Caderno = anotações (ver abaixo). Acessório, Vestimenta e Ferramenta guardam o item em `equippedSlot` (só a proteção tem efeito: pontos de armadura). Abaixo fica o inventário em grid (lógica da mochila mantida).

**Catálogo de itens** (desde 2026-12-12): o "+ Adicionar" do inventário abre o catálogo (`equipment/ItemCatalog.tsx`), separado por categorias, com cada item como recorte de papel. Dados em `client/src/data/items.ts`, artes em `client/public/itens/<categoria>/<id>.webp` geradas de `assets/itens/` por `pnpm itens:arte`; conversão para a ficha em `utils/items.ts` (o item guarda `icon` e `catalogId`; arma vira arma da ficha com os traços do catálogo; proteção só uma; mochila troca a mochila principal). Por enquanto todo item do catálogo ocupa 2×2. No painel, o slot com item mostra só o recorte (sem a caixa), bem maior que o slot; o escolhido ganha contorno vermelho. O catálogo usa uma disposição editorial espaçada (um item grande e os outros em colunas desencontradas, padrão a cada 5). O item entra na primeira posição livre do grid ou é recusado se não couber. "Item em branco" abre o editor antigo, sem escolha de arte. As artes antigas (`armas_png/`) foram removidas e somem dos itens ao carregar fichas antigas. Mochilas: Bolsos comuns (2 linhas), Mochila simples (4), Mochila tática (6), Mala cargueira (8); a Mochila militar saiu e vira Mala cargueira ao carregar. Como acrescentar itens: `docs/itens.md`.

**Bancada de montagem** (desde 2026-12-12): no catálogo, tocar numa arma abre a bancada (`equipment/WeaponForge.tsx`) em vez da ficha lateral: os outros recortes saem do quadro, a arma voa até o centro, os traços que ela já tem ficam no canto, os aprimoramentos (traços especiais) que se aplicam a ela aparecem para escolher e o custo vai somando. Dano, alcance, tipo (e ataque/crítico quando há) ficam em blocos grandes que pulam quando mudam; os traços de fábrica ("Já vem com") são carimbos vermelhos. Cada aprimoramento posto vira uma etiqueta vermelha (nome + efeito) pendurada por um fio logo abaixo da arma; os que não podem entrar (limite de 3, pré-requisito) ficam apagados com o motivo. Regras puras em `utils/weapons.ts` (`specialTraitApplies`, `toggleSpecialTrait`, com testes). "Guardar" (na bancada ou na ficha lateral) leva o item para a mochila com uma animação simples (`equipment/stowAnimation.ts`): o painel rola até o destino, o catálogo some e o recorte desliza até lá; na mochila livre o item aparece com um brilho vermelho. Todo item do catálogo abre a bancada (não há mais ficha lateral): os que não são arma mostram descrição, tamanho e números (pontos de armadura), e mochilas têm "Usar como mochila". O editor da arma (`WeaponEditor`) ainda é o antigo; a ideia é ele passar a usar a mesma bancada.

**Slot preenchido**: o nome do slot vira legenda pequena embaixo do recorte (arte a 2,05× a caixa, `ART_SCALE`) e o recorte ganha um contorno em rabisco vermelho fervendo (filtro SVG em `equipment/ScribbleArtFilter.tsx`; `SCRIBBLE_EQUIPPED = false` desliga).

**Mochila livre** (desde 2026-12-12, modo padrão; o grid antigo continua no botão "grid", campo da ficha `inventoryMode: 'livre' | 'grid'`): a mochila é um quadro de colunas (Físico) × linhas (mochila) em unidades de célula, onde as artes ficam soltas. O jogador arrasta e gira à vontade (alça do item escolhido, roda do mouse, R/Shift+R arrastando, botões embaixo do quadro), mas os itens colidem pelo contorno convexo do recorte (hull do alfa da arte, `components/equipment/artShape.ts`): segurando, o item passa por cima dos outros (para abrir espaço em outro canto) e só não sai do quadro; soltar em cima de outro item não vale (ele fica vermelho e volta para onde estava). Os botões de girar com o item parado empurram para um lugar livre. A geometria é pura em `utils/freeInventory.ts` (com testes): SAT entre polígonos convexos, empurrar para fora (`pushOut`), arrastar encostando (`resolveDrag`) e primeiro lugar livre (`findFreePlacement`). A posição fica em `item.freePosition = { x, y, angle }` (centro em unidades, graus) e vai junto com a ficha para a nuvem (coluna `extra` de `inventory_items`; `inventoryMode` no `extra` da ficha), então a arrumação é a mesma em qualquer navegador e tamanho de tela. Itens sem posição (novos ou vindos do grid) acham lugar sozinhos; o que não couber (ou ficar de fora numa mochila menor) aparece em "Fora da mochila", zona fixa embaixo do quadro; arrastar um item para fora do quadro (sem ser num slot do corpo) também deixa ele lá (`item.outsideBag = true`, para descartar ou abrir espaço), e arrastar de volta para um lugar livre tira a marca. Os bolsos continuam em lista. Do quadro também se arrasta para os slots do corpo.

**Caderno do investigador** (desde 2026-12-14, pedido do autor; substitui os bolsos): o slot que eram os Bolsos virou o Caderno, com a arte `client/public/itens/equipamento/caderno-do-investigador.webp` (original em `assets/itens/equipamento/`, pasta de artes de slot que não são itens do catálogo). Tocar no caderno (ou em "Abrir") abre a aba Caderno do inventário, no lugar da antiga aba Bolsos; tocar em qualquer outro slot (inclusive a mochila) volta para a aba da mochila. A aba é uma página pautada (`equipment/NotebookPanel.tsx`, estilos `.eq-notebook*` em `equipment.css`). Enquanto se digita, o texto fica num rascunho local e só vai para o campo da ficha `caderno` 0,4 s depois da última tecla (`NOTEBOOK_COMMIT_MS`), ao sair da caixa ou ao trocar de aba: gravar a cada tecla redesenhava a ficha inteira (~17 ms por tecla no computador, bem mais no celular; com o rascunho, ~1 ms). O auto-save da ficha segue o mesmo (2 s depois da última mudança). Peso: o caderno cheio tem ~4 KB, menos que uma ficha vazia em uso; o histórico do servidor (até 50 cópias, no máximo uma a cada 10 min) cresce no máximo ~200 KB por ficha por causa dele. Os limites são `NOTEBOOK_MAX` = 4000 caracteres e `NOTEBOOK_MAX_LINES` = 100 linhas (linhas vazias contam; `clampNotebook`) (`utils/notebook.ts`, aplicado ao digitar e de novo ao carregar). Não existe mais item de bolso: o catálogo só guarda na mochila, o editor antigo não oferece "Bolsos", e item de ficha antiga que estava nos bolsos (`containerId`/`type` `pocket`) volta para a mochila ao carregar (`pocketItemToBag` em `utils/items.ts`); sem posição, a mochila livre acha um lugar ou o deixa fora da mochila. A opção de mochila "Bolsos comuns" (2 linhas) é outra coisa e continua.

**Pontos de armadura** (`utils/armor.ts`, desde 2026-12-29; a Evasão deixou de existir): cada proteção equipada dá pontos; gastar 1 (ação livre) reduz um dano em 10 e consertar no interlúdio devolve todos. Uma peça por parte, no slot: corpo em Vestimenta, cabeça em Acessório, escudo em Ferramenta; fora de um slot não conta. O item guarda `armor` (parte, pontos, traços; itens do catálogo herdam do catálogo) e `armorSpent`, na coluna `extra`. Traços são só lembrete. Proteção antiga (bônus de Evasão) vira 1 PA (leve) ou 3 PA (pesada) ao carregar (`legacyProtectionToArmor`). O símbolo (`public/armadura/escudo.png`, usado como máscara) fica ao lado dos PV, fora do fluxo, para não redimensionar a caixa. O colete balístico segue em Vestimentas no catálogo. Os cacos do símbolo são recortados em tempo de execução (`components/armorShards.ts`) e animados num canvas fora do fluxo (`ArmorPoints.tsx`): juntam-se ao vestir, saltam no golpe (com "−10 dano"), ficam caídos e cinza sem pontos e voltam ao consertar. Tocar no símbolo mostra o botão **"Gastar ponto de armadura"**, que confirma o gasto (tocar fora cancela).

**Artes compridas sobem no quadro** (desde 2026-12-18, pedido do autor): arte equipada comprida e deitada (machado, rifles, faca, pé de cabra, gazua) gira até 52° e encosta na borda do quadro, para não disputar espaço com as mãos da figura. O eixo e o alongamento saem do contorno do recorte (`utils/artTilt.ts`), então item novo já entra na regra sem configurar nada; artes compactas ficam com o giro leve de sempre. O giro vale só no quadro do corpo, não na mochila nem no catálogo. O tamanho segue a escala da mochila livre (`freeScale`), amenizada: 45% do aumento no computador e 30% no celular (`slotArtScale` em `utils/items.ts`).

**Fora da mochila não equipa**: item com `outsideBag` (ou que ficou de fora por falta de espaço) não vai para as mãos, a proteção nem os slots de uso (`slotDropBlocker` / `OUTSIDE_BAG_BLOCK` em `utils/equipment.ts`, e a checagem em `handleToggleWeaponActive`); só pode voltar para a mochila. Arrastar um item equipado para fora da mochila desequipa ele.

**Editar item do inventário**: qualquer item abre a mesma bancada do catálogo (`equipment/ItemBench.tsx`): nome editável; arma com os aprimoramentos; os outros com descrição editável, tamanho e pontos de armadura. "Mais opções" abre o editor antigo (perícia, efeito extra, notas, formato, excluir). Item novo em branco continua no editor antigo.

**Atacar (teste)**: tocar na arma de uma das mãos abre o carimbo de ataque no quadro (`equipment/AttackPrompt.tsx`): a arma vem do slot para o centro com um risco vermelho; "Atacar" dá um golpe com a arma e rola o mesmo teste do botão Atacar da faixa de comandos (que continua lá). Tocar fora ou no ✕ fecha.

**Desequipar**: arraste o recorte do slot (mão, vestimenta, ferramenta ou acessório) e solte no inventário (`[data-unequip-drop]`); no toque, segure um instante antes de arrastar, para não atrapalhar a rolagem. Um toque simples só escolhe o slot. O item continua no inventário.

**Colisão da mochila livre**: usa o contorno do recorte encolhido 10% (`shrinkHull`, `COLLISION_SCALE` em `FreeBag.tsx`), então só encostar na borda de papel do outro item não impede soltar; o hover e o clique usam o contorno inteiro.

**Hitbox dos slots**: o hover e o clique nos slots preenchidos seguem o contorno do recorte (mesmo hull), não o quadrado da imagem; os botões ficam só para teclado.

**Equipar arrastando** (desde 2026-12-12): itens do grid podem ser arrastados para os slots do corpo (o painel rola sozinho perto da borda; slots que aceitam pulsam, o slot sob o ponteiro acende branco ou apaga se recusa). Regras em `utils/equipment.ts` (com testes): Mão 1/Mão 2 só armas (`equipWeaponInHand`: arma Grande tira as outras; mão ocupada troca só aquela; arma vinda da outra mão troca de lugar; a mão fica em `weapon.hand`, usada quando há uma arma só); o Caderno não recebe itens (`NOTEBOOK_BLOCK`); Vestimenta/Ferramenta/Acessório marcam `item.equippedSlot` (um por slot) pela categoria do catálogo (vestimentas → vestimenta; ferramentas, medicina e comunicação → ferramenta; o resto → acessório); Mochila não aceita item. `hand` e `equippedSlot` são campos novos opcionais (vão para a coluna `extra`).

### Armas (`utils/weapons.ts`, tabelas em `data/weapons.ts`)
Regras da engenharia reversa (`06`/`07`), decididas com o autor em 2026-12-11:
- **Dano = RA + bônus de dano da arma.** **RA** = maior dado do teste (atributo, perícia, dados bônus e Pavor abraçado; o d20 de presságio fica de fora; dado anulado pelo Pavor vale 0; marcadores do Analista contam). **RB** = menor dado, usado na rajada (Automática).
- **Crítico** continua no d20 de presságio (20) e **não muda o dano**; Ameaçadora crita também no 19 (Pedra de Roseta). Trespassante avisa do ataque extra no crítico.
- Campos: `catalogId`, `group` (`simples`/`marcial`), `range` (`melee`/`ranged`), `reach` (`curto`/`medio`/`longo`), `firearm`, `baseCost`, `damageBonus`, `traits[]`, `specialTraits[]`, `ammoDie` (ausente = pacote novo; 0 = acabou), `skill`, `attribute`, `isActive`, efeito extra e `tags` (notas livres, sem efeito). Saíram `category`, dados de dano e margem/multiplicador de crítico; fichas antigas são convertidas por `normalizeWeapon` (nome do catálogo → bônus e traços de lá; senão bônus 0).
- Traços com efeito automático: Afiada/Cruel (+1/+2 no dano), Certeira/Precisa (+1/+2 no ataque), Ameaçadora, Explosivo (dado extra por dado do teste no máximo), Automática (botão de rajada), Mira telescópica (alcance +1), Grande (duas mãos: ocupa os dois espaços), Leve (peso 1), Munição extra (numa arma da ficha, o Dado de Munição da mochila fica um passo maior). Os demais aparecem como lembrete. Até 3 traços especiais (Munição extra fica no pacote e não conta), +1 de custo cada; Cruel exige Afiada, Precisa exige Certeira.
- **Munição** (`utils/ammo.ts`, `equipment/AmmoTracker.tsx`): é um **item da mochila** (caixa de munição e projétil, `ammo: true` no catálogo) e representa o Dado de Munição. Arma com Requer munição **só atira com munição na mochila** (fora da mochila não conta). Um pacote = d8; cada pacote a mais, um passo maior do mesmo dado (até d12). "Rolar" é quando o mestre pedir: no 1 desce um passo, abaixo de d4 acaba e os pacotes ficam marcados como vazios. −/+ ajustam à mão (falha crítica). Por enquanto todo pacote é do mesmo tipo e serve para qualquer arma. Campos do item: `ammoWear` (passos perdidos) e `ammoEmpty`; o `ammoDie` antigo da arma é só guardado.

### Rituais e Conjuração (poker)
- Ritual tem até 3 **versões** (`versions[]`, `activeVersion`) com círculo, custo, duração, resistência, tipo (`dano`/`aflicao`/`suporte`).
- **Conjuração** (`components/ConjurationOverlay.tsx`, `utils/pokerLogic.ts`): o jogador monta uma mão de poker em até 3 turnos (comprar, descartar, presságios). Tamanho da mão vem do maior degrau entre Mental e Emoção (5–8 cartas). A força da mão (grau 0–5) × círculo dá o efeito: Desastre, Falha, Padrão, Discente, Discente Maximizado, Anomalia Narrativa. DT de resistência = 8 + grau + círculo. Símbolos de ritual em `data/symbols.ts`.
- Conjurações podem ser **suspensas** e retomadas — mas esse estado **não é salvo** (vive só na memória da página).

### Poderes paranormais
Lista simples `{ id, name, description }`.

### Perfis psicológicos (`data/profiles.ts`, `utils/profiles.ts`)
Fonte: `docs/regras/engenharia-reversa/04-perfis-psicologicos.md`. O personagem escolhe um perfil no painel **Perfil** (abaixo da Vitalidade/Determinação) e recebe a habilidade de perfil como cartão na aba Habilidades. Trocar de perfil troca esse cartão e zera os recursos da cena.
- **Habilidades no catálogo**: botão "+ PERFIL" na aba Habilidades lista a habilidade de perfil e as 8 habilidades do perfil escolhido. Cartões do catálogo têm `catalogId` e `rank` (Base/Aprimorado/Máximo — Máximo só na habilidade de perfil); nome, origem, custo e efeito vêm do catálogo e são só leitura (fichas antigas ganham o texto atual ao carregar). Cada nível tem o **texto completo** da habilidade naquele nível; em `data/profiles.ts`, o trecho entre `*asteriscos*` é o que mudou em relação ao nível anterior e sai na cor do perfil (`TextoHabilidade`). O custo pode mudar com o nível (`custos`, leia com `abilityCost`). **O rank do cartão é o que a ficha usa** para todas as contas; sem o cartão, a habilidade de perfil vale Base.
- **Executor — Ímpeto**: barra de 3/5/7 espaços (Base/Aprimorado/Máximo). Cada falha preenche 1 (2 no Máximo) — botão "Falhou · +N ímpeto" no resultado do teste (os testes não têm DT na ficha, então quem diz que falhou é o jogador) ou "Falha" no painel. Gastos: −1 → +1d4 (−2 → +1d8 com Aprimorado) no **próximo teste** (`pendingBonusDice`); −3 → atributo sobe um passo até o fim da cena (`sceneBoosts`, até d12). Ímpeto controlado libera comprar dados depois de rolar, no próprio resultado; Aprimorado, o dado pode somar na RA em vez do total (`naRa`; vale no dano da arma e nos PA da perseguição). Retaliação (`retaliate`): a primeira perda de PV (ou de PD, se Aprimorada) da rodada preenche 1 espaço. PD e PV gastos pelos botões de habilidade são custo, não perda. Carregar ímpeto: botões que gastam PD.
- **Analista — Análise**: "Analisar" dá 2/3/4 marcadores, máximo 4/6/8. No resultado de um teste, botões −1/+1 sob cada dado gastam 1 marcador e mudam o resultado (entre 1 e o máximo do dado). Ponto fraco: teste de arma dá +1 marcador (+2 Aprimorado). Análise rápida: botões que gastam PD. Análise instintiva Aprimorada: no primeiro teste da cena em que gastar marcadores (`analysisTest`), aparecem também −2/+2.
- **Vigilante — Prontidão**: botão "Prontidão · 2 PD" no resultado; escolhe um dado para re-rolar (vários com Aprimorado). Resultado 1 só pode ser re-rolado no Máximo. Para o teste de outro ser, o botão do cérebro só cobra os PD. Eclético: cada PD sobe um passo do dado da perícia no próximo teste (`pendingSteps`), até o limite do patamar; o que não couber volta.
- **Nova cena** (botão no painel): esvazia ímpeto, marcadores, aumentos de atributo e dados pendentes; depois aplica Ímpeto fervilhante (+1/+2) e Análise instintiva (+2).
- **Uma vez por rodada / por cena** (`usedRound`, `usedScene`): a ficha não sabe quando a rodada vira, então aparece "Nova rodada" no cérebro assim que algo é usado. Nova cena libera tudo.
- **Botões das outras habilidades** (`useProfileActions.ts`): cobram ou devolvem PV/PD e somam dados ao próximo teste (`freeDice`). O jogador diz quando a condição aconteceu (ex.: Estóico antes do teste de trauma).
- Só texto, o jogador aplica: Prever ataque, Varredura ampla, Força-bruta (Base), Racionalidade inflexível (Base) e os PV de Guardião.

---

## 4. Modelo de dados

O tipo `CharacterData` está declarado **dentro** de `client/src/pages/CharacterSheet.tsx` (não há arquivo de tipos compartilhado). Vários componentes redeclaram versões próprias e ligeiramente diferentes (`InventoryItem` em `InventoryGrid.tsx` tem `icon` e tipo `pocket`; `PokerConjureState` em `ConjurationOverlay.tsx`; `Ritual` em `RitualsPanel.tsx` tem `slotIndex`) — essa é a origem de parte dos erros do `pnpm check`.

```ts
CharacterData {
  name: string; vocation: string;
  attributes: { físico: number; mental: number; emoção: number };   // faces do dado
  skills: { id, name, origin, cost, effect, catalogId?, rank? }[];    // "Habilidades"; catalogId = habilidade de perfil
  pericias: { id /* do catálogo */, name, training /* faces */, field? /* Aptidão/Ofício */ }[];  // sempre as 21 do catálogo, na ordem dele
  legacyPericias: { id, name, training }[];                            // perícias antigas sem equivalente (não aparecem)
  hp: { current, max };  injuryTestPending;                         // (wounds/halfMarker/pendingWoundChoices/terminal: legado, ignorados)
  sanity: { current, max };                                           // Determinação
  sanityReserve: { grade, dice: {lados: qtd}, forcedLimitThisScene, ruptured };  // (sanityDie: legado, vira o grau)
  inventory: InventoryItem[];  mainContainer?: 'bolsos'|'mochila_simples'|'mochila_tatica'|'mala';  // 'mochila_militar' antiga vira 'mala' ao carregar
  caderno: string;                                                    // caderno do investigador: anotações livres, até 4000 caracteres e 100 linhas (sem o campo: '')
  riqueza: number;                                                    // categoria de riqueza, 1–7 (sem o campo: 2)
  weapons: Weapon[];
  insanities: { id, name, description, type, compulsoes? }[];
  relacoes: { id, nome, grau /* 1–4 */, dadoPendente? /* faces */ }[];  // normalizeRelacoes ao carregar (sem o campo: []; `usada` antigo sai)
  pavor: { active, source: 'fobia'|'insanidade'|'sanidade', die?, sceneUsed? };
  paranormalPowers: { id, name, description }[];
  rituals: { id, versions: RitualVersion[], activeVersion }[];
  profile: { id: 'executor'|'analista'|'vigilante'|null, impeto, analysisMarkers,
             sceneBoosts: { físico?, mental?, emoção? }, pendingBonusDice: number[],
             freeDice: number[], pendingSteps, usedRound: string[], usedScene: string[], analysisTest };  // normalizeProfile ao carregar
}
```

IDs de itens são gerados com `Date.now().toString()` no cliente; IDs de ficha com `nanoid(12)` no servidor. O servidor acrescenta `schemaVersion` (versão do formato do JSON, hoje 1) ao devolver a ficha.

---

## 5. Persistência

Três mecanismos: **banco SQLite no servidor** (principal), **localStorage** (só preferências) e **arquivo JSON** (exportar/importar).

### 5.1 Banco SQLite (servidor)

- Driver: `node:sqlite` (embutido no Node ≥ 22.13, sem dependência nativa). Arquivo em `DATABASE_PATH` (padrão `data/ordem_da_verdade.db`, ignorado pelo git). Modo WAL, chaves estrangeiras ligadas.
- Código em `server/storage/`:
  | Arquivo | Papel |
  |---|---|
  | `migrations.ts` | Migrações numeradas (tabela `schema_migrations`). Rodam sozinhas ao abrir o banco. |
  | `codec.ts` | Codificação sem perdas campo ↔ coluna; o que não é reconhecido vai para `extra`. |
  | `characterMapper.ts` | JSON da ficha ↔ linhas das tabelas (funções puras). Define quais campos viram colunas. |
  | `characterRepository.ts` | CRUD em transação, revisão, histórico, apagar lógico. |
  | `sqlite.ts` | Abre o banco, pragmas, migrações, helper de transação. |
- `server/db.ts` expõe `getRepository()`; `server/app.ts` é a única implementação das rotas (as funções em `api/` só reexportam o app Express).

#### Princípio do esquema: híbrido "colunas + extra"
O que é estável vira **coluna tipada** (consultável); cada tabela tem uma coluna **`extra` (JSON)** que recebe automaticamente qualquer campo que o mapeamento não conhece ou que chegou com tipo inesperado. Consequências:
- **Campo novo na ficha não precisa de migração** — é salvo em `extra` e volta igual.
- **Nada se perde**: `ler(salvar(ficha)) === ficha` (+ `schemaVersion`), testado em `server/storage/characterRepository.test.ts`, inclusive para fichas em formatos antigos e com tipos estranhos.
- Quando um campo ficar importante (filtrar, ordenar, relatório), **promova** de `extra` para coluna: nova migração + mover os dados com `json_extract`/`json_remove` + adicionar o campo no `characterMapper.ts`.
- O servidor **não interpreta regras**: guarda o que o cliente manda. Conversões de formato antigo continuam no cliente (`handleLoadCharacter`).

#### Tabelas
```
characters            id PK · name · vocation · main_container · collections(JSON: listas presentes)
                      · schema_version · revision · created_at · updated_at · deleted_at · extra
character_attributes  (character_id, attribute) PK · value · sort_order        ← attributes {físico, mental, emoção…}
character_resources   (character_id, resource) PK · current · max · die · extra
                        hp ← hp{current,max} · sanity ← sanity{current,max} · sanity_die ← sanityDie (legado; `sanityReserve` vai para `extra`)
                        hope ← hope (legado: a ficha não envia mais) · defensive_charges (legado, idem) ← evasion{defensiveCharges(bitmask)→current,
                        maxDefensiveCharges→max, resto (protection)→extra}
character_wounds      (character_id, attribute) PK · count                     ← wounds (legado: a ficha não envia mais)
character_vitality    character_id PK · half_marker(JSON) · pending_wound_choices · injury_test_pending · terminal (legado) · extra
character_conditions  (character_id, condition) PK · active · source · extra   ← pavor (e futuras condições)
pericias              (character_id, id) PK · sort_order · name · training · is_generic · extra
skills                (character_id, id) PK · sort_order · name · origin · cost · effect · extra   (Habilidades)
inventory_items       (character_id, id) PK · sort_order · name · description · type · container_id
                      · grid_position(JSON {x,y}|null) · rotation · shape(JSON) · extra (icon, armor, armorSpent…)
weapons               (character_id, id) PK · sort_order · name · category · damage_dice_count · damage_dice_sides
                      · critical_threshold · critical_multiplier · skill · attribute · range · is_active
                      · has_extra_effect · extra_effect · tags(JSON) · extra
insanities            (character_id, id) PK · sort_order · name · description · type · compulsoes · extra
paranormal_powers     (character_id, id) PK · sort_order · name · description · extra
rituals               (character_id, id) PK · sort_order · active_version · slot_index · extra
ritual_versions       (character_id, ritual_id, version_index) PK · name · circle · cost · duration
                      · resistance · type · description · retained · extra
character_snapshots   id PK · character_id · revision · schema_version · reason · data(JSON da ficha inteira) · created_at
schema_migrations     version PK · name · applied_at
```
Notas:
- Itens de lista têm chave **(character_id, id)** porque os ids são gerados no cliente (`Date.now()`) e só são únicos dentro de uma ficha. Uma lista com id ausente/duplicado/não-texto é guardada inteira em `characters.extra` (sem perda).
- Arma do inventário e seu item compartilham o **mesmo id** (`weapons.id = inventory_items.id`), sem FK.
- `collections` distingue lista vazia (`[]`) de lista ausente — o carregamento do cliente trata os dois casos de forma diferente.
- Tabelas são `STRICT`; colunas numéricas usam `ANY` para preservar exatamente o valor enviado.

#### Escrita, revisão e histórico
- Toda escrita substitui a ficha inteira numa transação (`BEGIN IMMEDIATE`); erro = rollback, nunca ficha pela metade.
- `revision` sobe a cada alteração. Se o `PUT` trouxer `revision` (corpo) ou `If-Match` diferente da atual → **409** com a versão atual em `current`. Sem revisão, o último a salvar vence (comportamento do cliente atual).
- Antes de alterar, guarda uma cópia em `character_snapshots` (no máximo 1 a cada 10 min, mantém as 50 últimas). Apagar e restaurar sempre geram cópia.
- `DELETE` é lógico (`deleted_at`); a ficha sai da lista, mas pode voltar restaurando uma cópia.

#### API
| Método e rota | Resultado |
|---|---|
| `GET /api/health` | `{ ok, database }` |
| `GET /api/characters` | `[{ id, name, revision, updated_at }]` (sem apagadas, mais recente primeiro) |
| `GET /api/characters/:id` | `{ id, name, revision, schema_version, created_at, updated_at, data }` |
| `POST /api/characters` `{ name?, data }` | 201 + ficha |
| `PUT /api/characters/:id` `{ name?, data, revision? }` | ficha · 404 · 409 |
| `DELETE /api/characters/:id` | `{ success: true }` |
| `GET /api/characters/:id/snapshots` | `[{ id, revision, reason, created_at }]` |
| `POST /api/characters/:id/snapshots/:snapshotId/restore` | ficha restaurada |

#### Scripts
- `pnpm db:import --turso` — copia as fichas do Turso (precisa de `TURSO_DATABASE_URL`/`TURSO_AUTH_TOKEN` no `.env`), mantendo ids e datas. `--json <arquivos|pasta>` importa exportações JSON. `--overwrite` substitui ids existentes.
- `pnpm db:backup [destino]` — cópia consistente (`VACUUM INTO`), funciona com o servidor rodando.

### 5.2 localStorage
Só preferências e ponteiros, nunca a ficha: `odv_current_character_id`, `odv_auto_save_enabled`, `theme`.

### 5.3 Cliente: salvar e carregar
- **Formato único**: `serializeCharacter(character)` em `client/src/utils/characterPersistence.ts` = estado inteiro da ficha (`CharacterData`) + `attributeScale: 'dice'` + `schemaVersion`. É usado pela nuvem **e** pelo export JSON. Não há lista de campos à mão: campo novo em `CharacterData` é salvo sozinho.
- **Abrir a página**: se há `odv_current_character_id`, a ficha é buscada no servidor antes de tudo. Estados (`cloudSync`): `loading` → `ready`; se a ficha não existe mais (404), o id é esquecido; se a busca falha, fica `load_failed` e o auto-save **não roda** (para não gravar a ficha padrão por cima).
- **Auto-save**: 2 s após a última mudança, só com `cloudSync === 'ready'` e só se o JSON mudou desde o último salvamento (`lastSavedJsonRef`). Envia `revision`.
- **Conflito (409)**: auto-save pausa e um aviso oferece "Carregar a salva" ou "Manter a minha" (a outra versão continua no histórico do servidor).
- **Ficha apagada (404 ao salvar)**: o id é esquecido; "Salvar ficha" cria de novo.
- **Carregar** (`handleLoadCharacter(data, cloudId?, meta?)`, nuvem e JSON) parte sempre de `createDefaultCharacter()` — nada da ficha anterior vaza — e converte formatos antigos: skills antigas (`source`/`description`/`damage`), `expertises` → `pericias`, rituais sem `versions`, 6 atributos legados, escala 0–5 (`detectAttributeScale` deduz a escala de JSONs exportados sem `attributeScale`), nomes de atributo legados nas armas, vitalidade sem marcos.
- Importar um JSON com uma ficha da nuvem aberta substitui o conteúdo **dessa** ficha (o auto-save grava; a versão anterior fica no histórico).

### 5.4 Problemas conhecidos (ainda abertos)
1. **Sem autenticação**: qualquer visitante lista/edita/apaga fichas (apagar é recuperável).
2. **Sem tela de histórico** no cliente: restaurar uma cópia só pela API (`/api/characters/:id/snapshots`).
3. **Estado de sessão não persistido** (conjurações suspensas, histórico de rolagens) — talvez intencional.
