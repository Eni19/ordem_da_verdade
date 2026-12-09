# Regras do sistema

Livros de regras divididos por tema para facilitar a implementação na ficha.
Cada arquivo traz: **resumo para implementação** → **na ficha hoje** → **texto original** (cópia literal).

## Fontes

| Pasta / arquivo | Livro | Papel |
|---|---|---|
| `engenharia-reversa/` | **Todas as regras separadas por tema.** Cada arquivo diz no topo a fonte: **autor** (texto do próprio autor, vigente) ou **engenharia reversa** ("A engenharia reversa definitiva do Ordem 2", homebrew da comunidade; original inteiro em `a engenharia reversa definitiva.md`, na raiz) | Base das regras novas que o autor quer trazer para a ficha |
| `../main.tex`, `../Codex_Veritatis.pdf` | Codex Veritatis (sistema próprio do autor) | Origem de várias regras já implementadas (ferimentos, pavor, defesa ativa, conjuração por poker) |

**Precedência:** fonte **autor** > fonte **engenharia reversa** > o que o código faz hoje. Se dois textos se contradizem e nenhum é do autor, pergunte ao autor.

O arquivo original na raiz **não foi apagado** e continua sendo a referência. Se ele mudar, copie o trecho alterado para o arquivo do tema (cada arquivo diz de quais linhas veio).

## Índice

| Arquivo | Fonte | Tema | Na ficha |
|---|---|---|---|
| [00-introducao](engenharia-reversa/00-introducao.md) | engenharia reversa | Apresentação do livro | — |
| [01-criacao-de-personagem](engenharia-reversa/01-criacao-de-personagem.md) | engenharia reversa | Passos de criação, atributos, PV/PD iniciais | Parcial (atributos em dado) |
| [02-pericias](engenharia-reversa/02-pericias.md) | **autor** | As 20 perícias com atributo-base (substitui a lista da engenharia reversa) | Lista livre, sem atributo-base |
| [03-niveis-e-progressao](engenharia-reversa/03-niveis-e-progressao.md) | engenharia reversa | Nível 1–10, patamares, treinamento | Não |
| [04-perfis-psicologicos](engenharia-reversa/04-perfis-psicologicos.md) | engenharia reversa | Executor, Analista, Vigilante | **Sim** |
| [05-vocacoes](engenharia-reversa/05-vocacoes.md) | engenharia reversa | 30 vocações e suas habilidades | Não |
| [06-equipamento-e-riqueza](engenharia-reversa/06-equipamento-e-riqueza.md) | engenharia reversa | Riqueza, compra, armas, armaduras, itens | Outro sistema |
| [07-tracos-de-equipamento](engenharia-reversa/07-tracos-de-equipamento.md) | engenharia reversa | Traços normais e especiais | Tags livres |
| [08-regras-adicionais](engenharia-reversa/08-regras-adicionais.md) | engenharia reversa | Duas armas, interlúdios | Não |
| [09-paranormal-e-nex](engenharia-reversa/09-paranormal-e-nex.md) | engenharia reversa | NEX e o que ele concede | Não |
| [10-habilidades-de-elemento](engenharia-reversa/10-habilidades-de-elemento.md) | engenharia reversa | Poderes de Sangue, Morte, Conhecimento, Energia | Lista livre |
| [11-alteracoes-e-afinidades](engenharia-reversa/11-alteracoes-e-afinidades.md) | engenharia reversa | Alterações por NEX e perfis de afinidade | Não |
| [12-rituais](engenharia-reversa/12-rituais.md) | engenharia reversa | Conjuração por pontuação alvo e lista de rituais | Outro sistema (poker) |
| [13-insanidade](engenharia-reversa/13-insanidade.md) | **autor** | Reserva de Sanidade, Graus de Insanidade, testes de Sanidade e Trauma, Pavor, Forçar o Limite, Ruptura, recuperação | Parcial (Pavor, Determinação, dado de sanidade) |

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
| Dano de arma | RA + bônus fixo da arma | Dados de dano (`2d6`…) com margem/multiplicador de crítico |
| Armadura | Pontos de armadura (−10 de dano por ponto) | Proteção leve/pesada que entra na Evasão e no Bloqueio |
| Inventário | Nº de itens = valor de Físico; sobrecarga = −1 passo em Físico | Grid estilo Tetris; sobrecarga = −3 Defesa e −3 m |
| Rituais | Pontuação alvo, teste de Ocultismo por fase | Mão de poker, círculo |
| Perícias (`02-pericias`, autor) | 20 perícias com atributo-base (Bruxaria, Ofício, Animais, Persuasão…) | Lista livre; atributo escolhido no teste |
| Perícias de defesa | Vigor, Acrobacia | Procura `Fortitude` e `Reflexos` pelo nome |
| Ferimentos | "Testes de lesão/trauma" e tabelas de lesões (não descritas no livro) | Marcos de metade/zero, Ferimentos físico/mental, Teste de Lesão |
| Insanidade (`13-insanidade`, autor) | Reserva de dados apostados, 6 graus (d4 → d20), Trauma ao zerar PD, Forçar o Limite, Ruptura | Dado de sanidade ajustado à mão, Pavor (mesma regra de descarte), Vencendo/Abraçando o Pavor, lista fobia/mania/surto. Perguntas em aberto no próprio arquivo |
| Esperança | Não existe nos livros | Implementada (Codex Veritatis) |

## Como implementar uma regra daqui

1. Leia o arquivo do tema e confira a seção "Na ficha hoje".
2. Se a regra conflita com algo da tabela de divergências, pergunte ao autor qual versão vale.
3. Regra pura em `client/src/utils/` com teste; textos/tabelas estáticas em `client/src/data/` (exemplo: perfis → `data/profiles.ts` + `utils/profiles.ts`).
4. Ao terminar, atualize a seção "Na ficha hoje" do arquivo do tema **e** o índice acima, além de `CONTEXT.md §3`.
