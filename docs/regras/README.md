# Regras do sistema

Livros de regras divididos por tema para facilitar a implementação na ficha.
Cada arquivo traz: **resumo para implementação** → **na ficha hoje** → **texto original** (cópia literal).

## Fontes

| Pasta / arquivo | Livro | Papel |
|---|---|---|
| `engenharia-reversa/` | **Todas as regras separadas por tema.** Cada arquivo diz no topo a fonte: **autor** (texto do próprio autor, vigente) ou **engenharia reversa** ("A engenharia reversa definitiva do Ordem 2", homebrew da comunidade; original inteiro em `a engenharia reversa definitiva.md`, na raiz) | Base das regras novas que o autor quer trazer para a ficha |
| `../main.tex`, `../Codex_Veritatis.pdf` | Codex Veritatis (sistema próprio do autor) | Origem de várias regras já implementadas (ferimentos, pavor, conjuração por poker) |

**Precedência:** fonte **autor** > fonte **engenharia reversa** > o que o código faz hoje. Se dois textos se contradizem e nenhum é do autor, pergunte ao autor.

O arquivo original na raiz **não foi apagado** e continua sendo a referência. Se ele mudar, copie o trecho alterado para o arquivo do tema (cada arquivo diz de quais linhas veio).

## Índice

| Arquivo | Fonte | Tema | Na ficha |
|---|---|---|---|
| [00-introducao](engenharia-reversa/00-introducao.md) | engenharia reversa | Apresentação do livro | — |
| [01-criacao-de-personagem](engenharia-reversa/01-criacao-de-personagem.md) | engenharia reversa | Passos de criação, atributos, PV/PD iniciais | Parcial (atributos em dado) |
| [02-pericias](engenharia-reversa/02-pericias.md) | **autor** | As 21 perícias com atributo-base; Aptidão/Ofício com um campo (substitui a lista da engenharia reversa) | **Sim** (lista fixa) |
| [03-niveis-e-progressao](engenharia-reversa/03-niveis-e-progressao.md) | **autor** (patamares) e engenharia reversa (resto) | Nível 1–10, patamares, treinamento | **Sim** (criação guiada, level up, treinamento, desfazer) |
| [04-perfis-psicologicos](engenharia-reversa/04-perfis-psicologicos.md) | engenharia reversa | Executor, Analista, Vigilante | **Sim** |
| [05-vocacoes](engenharia-reversa/05-vocacoes.md) | **autor** | As 10 vocações (talento inato) com valores por patamar; não confundir com ocupação (substitui as 30 da engenharia reversa) | **Sim** (Perito, Robusto e Resoluto automáticos; as outras, à mão) |
| [06-equipamento-e-riqueza](engenharia-reversa/06-equipamento-e-riqueza.md) | engenharia reversa | Riqueza (regra do **autor**), compra, armas, armaduras, itens | Armas e riqueza **sim** (preço dos itens preenchido pelo jogador); grid sem sobrecarga; pontos de armadura **sim**; faltam itens gerais |
| [07-tracos-de-equipamento](engenharia-reversa/07-tracos-de-equipamento.md) | engenharia reversa | Traços normais e especiais | Traços de arma **sim**; de armadura só como lembrete |
| [08-regras-adicionais](engenharia-reversa/08-regras-adicionais.md) | engenharia reversa | Duas armas, interlúdios | Não |
| [09-paranormal-e-nex](engenharia-reversa/09-paranormal-e-nex.md) | engenharia reversa | NEX e o que ele concede | **Sim, até 60%** (faltam alterações e afinidade) |
| [10-habilidades-de-elemento](engenharia-reversa/10-habilidades-de-elemento.md) | **autor** | Quatro poderes para cada elemento: Sangue, Morte, Conhecimento, Energia | **Sangue**, **Morte** e **Conhecimento** jogados na carta (sem Afinidade); Energia, só o texto e a escolha |
| [11-alteracoes-e-afinidades](engenharia-reversa/11-alteracoes-e-afinidades.md) | engenharia reversa | Alterações por NEX e perfis de afinidade | Não |
| [12-rituais](engenharia-reversa/12-rituais.md) | engenharia reversa | Conjuração por pontuação alvo e lista de rituais | Outro sistema (poker) |
| [13-insanidade](engenharia-reversa/13-insanidade.md) | **autor** | Reserva de Sanidade, Graus de Insanidade, testes de Sanidade e Trauma, Pavor, Forçar o Limite, Ruptura, recuperação | Quase tudo (falta teste de Trauma e Tabela de Traumas) |
| [14-relacoes](engenharia-reversa/14-relacoes.md) | **autor** | Relações com outras pessoas: 4 graus (Afinidade d6, Vínculo d8, Conexão d10, Devoção d12), invocar uma vez por missão (a ficha não conta) | **Sim** (só o dado no próprio teste é automático; o resto é aviso para a mesa) |
| [15-furtividade](engenharia-reversa/15-furtividade.md) | **autor** | Cenas de furtividade: dados de esconderijo sem somar, ações (esconder-se, distrair, chamar atenção, ação chamativa), descoberto | **Sim** (rodadas e dano de descoberto ficam com a mesa) |
| [16-perseguicao](engenharia-reversa/16-perseguicao.md) | **autor** | Cenas de perseguição: dados de fôlego pelo Físico, avançar, esforço extra, recuperar fôlego, sacrifício, pontos de avanço | **Sim** (rodadas, duração e meta de PA ficam com a mesa) |

## Glossário de termos do livro

O livro usa estes termos sem defini-los (vêm do playtest oficial do Ordem 2). Os marcados com *inferido* foram deduzidos do contexto: **confirme com o autor antes de implementar regra que dependa deles.**

| Termo | Significado |
|---|---|
| **Passo** | Um degrau na escala de dados d4 → d6 → d8 → d10 → d12 (→ d20). "Aumento de passo" = dado maior. |
| **Valor** de um atributo | O número de faces do dado (d8 → 8). Usado em PV base, PD base, nº de perícias treinadas, limite de itens. |
| **Teste** | Rola o dado do atributo + o dado da perícia (+ dados bônus). *Inferido:* sucesso quando a soma alcança a **DT** (exemplos do livro usam DT 7 e DT 10). |
| **RA** | *Inferido:* o **maior** resultado entre os dados do teste. Usado como dano (`RA + bônus da arma`) e na conjuração. |
| **RB** | *Inferido:* o **menor** resultado entre os dados do teste. Usado em rajada, duas armas e falha na conjuração. |
| **Crítico** | *Inferido:* dados iguais com valor alto (o livro cita "maior que 6" e traço que permite "5 ou mais"). Falha crítica: provavelmente dados iguais em 1. |
| **DT** | Dificuldade do teste. |
| **PV / PD** | Pontos de vida / pontos de determinação (na ficha, PD = campo `sanity`). |
| **PA** | **Dois sentidos!** Em equipamento: *pontos de armadura*. Em rituais: *pontuação alvo*. |
| **NEX** | Nível de exposição paranormal, 0–99%. |
| **Patamar** | Iniciante, Veterano, Elite, Lenda (pelo nível). |
| **Treinamento** | Permite aprender ou aprimorar uma habilidade (níveis ímpares a partir do 3). |
| **Base / Aprimorado / Máximo** | Níveis de uma habilidade. Máximo só nas habilidades de perfil. Habilidades de elemento têm versão **Afinidade** no lugar de Aprimorado. |
| **Cena / rodada / fase** | Cena = trecho da história (investigação, conflito, interlúdio). Rodada = um ciclo de ações no combate. Fase = etapa da rodada. |
| **Alcance curto / médio / longo** | Mesma zona / até uma zona de distância / qualquer zona do combate. |

## Divergências conhecidas entre o livro e a ficha

Não "corrija" nenhuma delas por conta própria (regra do `AGENTS.md`): pergunte ao autor e registre a decisão em `PROJECT.md`.

| Tema | Livro (engenharia reversa) | Ficha hoje |
|---|---|---|
| Nome do atributo | Mente | `mental` (rótulo "Mental") |
| Resultado do teste | Soma dos dados contra DT, RA/RB, crítico por dados iguais (*inferido*) | Soma + dado de interferência d20 (20 crítico, 1 desastre) |
| Dano de arma | RA + bônus fixo da arma | **Resolvido (2026-12-11):** RA + bônus. RA = maior dado do teste (sem o d20); crítico pelo d20 de presságio, sem efeito no dano |
| Armadura | Pontos de armadura (−10 de dano por ponto) | **Resolvido (2026-12-29):** pontos de armadura, com coletes, roupas e escudos táticos; Evasão removida |
| Inventário | Nº de itens = valor de Físico; sobrecarga = −1 passo em Físico | Grid estilo Tetris (mantido pelo autor); sobrecarga retirada em 2026-12-11 |
| Riqueza | Categoria 1 + patamar; 2 × riqueza pontos de compra | **Resolvido (2026-12-26):** regra do autor, 7 categorias com espaços por preço (I a VI) |
| Ímpeto (Executor) | −3 espaços também dão uma ação extra | **Resolvido (2026-12-29):** sem a ação extra (forte demais, pedido do autor) |
| Rituais | Pontuação alvo, teste de Ocultismo por fase | Mão de poker, círculo |
| Ferimentos | "Testes de lesão/trauma" e tabelas de lesões (não descritas no livro) | Só Teste de Lesão ao chegar a 0 PV. Ferimentos (marcos, Dado de Ferimento, Marca 4) retirados em 2026-12-10 |
| Insanidade (`13-insanidade`, autor) | Reserva de dados apostados, 6 graus (d4 → d20), Trauma ao zerar PD, Forçar o Limite, Ruptura | Reserva, graus, teste de sanidade (comparação de cabeça), um Pavor por cena, Forçar o Limite, Ruptura, descanso e fim da investigação. Falta: teste de Trauma e Tabela de Traumas |
| Esperança | Não existe nos livros | Removida da ficha em 2026-12-10 (pedido do autor) |

## Como implementar uma regra daqui

1. Leia o arquivo do tema e confira a seção "Na ficha hoje".
2. Se a regra conflita com algo da tabela de divergências, pergunte ao autor qual versão vale.
3. Regra pura em `client/src/utils/` com teste; textos/tabelas estáticas em `client/src/data/` (exemplo: perfis → `data/profiles.ts` + `utils/profiles.ts`).
4. Ao terminar, atualize a seção "Na ficha hoje" do arquivo do tema **e** o índice acima, além de `CONTEXT.md §3`.
