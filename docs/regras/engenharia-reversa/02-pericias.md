# Perícias

> **Fonte: autor** (vigente). `Pericias.pdf`, página 99 do livro, fornecida pelo autor em 2026-12-09 e transcrita abaixo.
> Substitui a lista de perícias da engenharia reversa (guardada no fim deste arquivo só como referência). A escala de treino (d4 destreinado … d12 grão-mestre) e as regras de pontos de perícia continuam as de `01-criacao-de-personagem.md` e `03-niveis-e-progressao.md` até o autor dizer o contrário.

## Mudanças do autor (2026-12-09)

Sobre a lista do PDF (texto original abaixo), o autor pediu:
1. **Aptidão** passa a ter os campos Artes, Atualidades, Burocracia, Exatas, Humanas e Tática (texto novo logo abaixo; substitui Artes/Erudição/Folclore/Guerra/Nobreza/Religião).
2. **Inspecionar** vira **Pesquisar**.
3. **Bruxaria** vira **Ocultismo**.
4. Entra **Tecnologia**.
5. **Aptidão e Ofício: cada personagem tem UM campo** (não todos). Na ficha ele escolhe o campo e os outros não aparecem.

> Texto novo de Aptidão, fornecido pelo autor:
>
> APTIDÃO. Conhecimento em um campo específico (veja a seguir). Mente
> • ARTES. Formas de arte, como música, dança, escrita, pintura, atuação e outras.
> • ATUALIDADES. Assuntos gerais, como esporte, entretenimento e cultura popular.
> • BUROCRACIA. Direito, política, economia, contabilidade e estruturas governamentais e corporativas.
> • EXATAS. Ciências exatas, como matemática, física, química, biologia, astronomia e geologia.
> • HUMANAS. Ciências humanas, como história, geografia, filosofia, sociologia, teologia e linguística.
> • TÁTICA. Educação militar e estratégica.

## Resumo para implementação

21 perícias, cada uma com um **atributo-base** fixo (usado nos testes dela; o mestre pode pedir outro atributo numa ação específica).

| Perícia | Atributo-base | Campos (escolhe um) |
|---|---|---|
| Acrobacia | Físico | |
| Animais | Emoção | |
| Aptidão | Mente | Artes, Atualidades, Burocracia, Exatas, Humanas, Tática |
| Atletismo | Físico | |
| Crime | Físico | |
| Disciplina | Emoção | |
| Enganação | Emoção | |
| Furtividade | Físico | |
| Intimidar | Emoção | |
| Intuição | Emoção | |
| Luta | Físico | |
| Medicina | Mente | |
| Ocultismo | Mente | |
| Ofício | Mente | Alquimia, Carpintaria, Metalurgia (exemplos) |
| Percepção | Mente | |
| Persuasão | Emoção | |
| Pesquisar | Mente | |
| Pontaria | Físico | |
| Sobrevivência | Mente | |
| Tecnologia | **Mente (provisório — o autor não informou)** | |
| Vigor | Físico | |

- A regra de alfabetização (Erudição d6+) saiu junto com Erudição.
- Descrições ainda do PDF: Pesquisar ("pesquisar selos e pergaminhos"), Crime ("falsificar pergaminhos"), Sobrevivência ("guiar-se pelas estrelas"), Medicina ("ervas curativas"). A descrição de Tecnologia veio da engenharia reversa ("operar dispositivos tecnológicos, hackear redes"). Revisar com o autor se o cenário for moderno.

## Na ficha hoje

- **Implementado**: lista fixa em `client/src/data/pericias.ts` (21 linhas), regras em `client/src/utils/pericias.ts`, painel `components/Pericias.tsx`. Atributo-base aparece na linha e é o botão destacado ao rolar. Editáveis: o dado de treino e, em Aptidão/Ofício, o campo (seletor na própria linha; o teste sai como "Aptidão (Exatas)").
- Decisão do autor: Bloqueio usa **Vigor**, Esquiva usa **Acrobacia** (antes Fortitude/Reflexos). Rituais e conjuração usam **Ocultismo**.
- Fichas antigas: treino passa por nome (Bruxaria → Ocultismo, Inspecionar → Pesquisar, Guerra → Aptidão (Tática); várias linhas de campos viram uma só, a de maior treino). Perícias sem equivalente ficam guardadas em `legacyPericias`.
- Ainda não: limite de treino por patamar, contagem de pontos de perícia, campos livres em Ofício (hoje só os 3 exemplos).
- O atributo se chama `mental` no código; o livro diz "Mente".

---

## Texto original (PDF, antes das mudanças acima)

**Lista de Perícias**

**Atributo-base.** Cada perícia possui um atributo listado em itálico após sua descrição. Este é o atributo-base da perícia, usado em testes dela. O mestre pode julgar que determinadas ações usam outro atributo.

**Acrobacia.** Movimentos ágeis, piruetas, equilibrar-se. *Físico*

**Animais.** Manejar animais, acalmar feras, cavalgar. *Emoção*

**Aptidão.** Conhecimento em um campo específico (veja a seguir). *Mente*

- **Artes.** Formas de arte, como música, poesia, dança, pintura, atuação e outras.
- **Erudição.** Conhecimento formal, como aritmética, geometria e astronomia — a aptidão que um estudioso teria. Um personagem com d6 ou mais nesta Aptidão é alfabetizado. Caso contrário, é analfabeto.
- **Folclore.** Costumes, tradições dos clãs, ciclos da vida.
- **Guerra.** Educação militar e estratégica.
- **Nobreza.** Etiqueta, leis, heráldica, linhagens.
- **Religião.** Deuses antigos, santos, mitos, profecias, cerimônias.

**Atletismo.** Correr, escalar, nadar, remar, saltar. *Físico*

**Bruxaria.** Conhecimento sobre magia e o paranormal. *Mente*

**Crime.** Furtar objetos, abrir fechaduras, falsificar pergaminhos. *Físico*

**Disciplina.** Estudar, meditar, resistir a traumas e sustos. *Emoção*

**Enganação.** Mentir, disfarçar-se, espalhar boatos, seduzir. *Emoção*

**Furtividade.** Esconder-se, andar sem ser visto ou ouvido, preparar emboscadas. *Físico*

**Inspecionar.** Pesquisar selos e pergaminhos, analisar evidências. *Mente*

**Intimidar.** Assustar pessoas, coagi-las a fazerem o que você quer. *Emoção*

**Intuição.** "Sexto sentido" para analisar pessoas e ambientes. *Emoção*

**Luta.** Atacar desarmado ou com armas corpo a corpo. *Físico*

**Medicina.** Primeiros socorros, conhecimento de ervas curativas, tratamentos. *Mente*

**Ofício.** Técnicas específicas para fabricar e consertar itens (exemplos a seguir). *Mente*

- **Alquimia.** Produção de poções, óleos e elixires.
- **Carpintaria.** Produção e reparo de objetos de madeira.
- **Metalurgia.** Produção de objetos de metal.

**Percepção.** Notar coisas através de visão, audição e olfato, revistar lugares. *Mente*

**Persuasão.** Convencer pessoas com retórica e argumentos. *Emoção*

**Pontaria.** Atacar com armas de arremesso ou de disparo. *Físico*

**Sobrevivência.** Montar acampamento, rastrear presas, guiar-se pelas estrelas. *Mente*

**Vigor.** Manter o fôlego, resistir a venenos, suportar ferimentos. *Físico*

---

## Lista antiga da engenharia reversa (substituída)

> Linhas 96–143 do livro original. Não vale mais; mantida só para comparação.

**– LISTA DE PERÍCIAS –**

**Acrobacia**. Movimentos de ginástica e parkour, andar de skate ou patins.

**Aptidão**. Conhecimento em um campo específico (veja a seguir).

* **ARTES**. Formas de arte, como música, dança, escrita, pintura, atuação e outras.   
* **ATUALIDADES**. Assuntos gerais, como esporte, entretenimento e cultura popular.   
* **EXATAS**. Ciências exatas, como matemática, física, química, biologia, astronomia e geologia.   
* **HUMANAS**. Ciências humanas, como história, geografia, filosofia, sociologia, teologia e linguística.   
* **RELIGIÃO**. Deuses, mitos, profecias e cerimônias.  
* **TÁTICA.** Educação militar e estratégica.


**Atletismo**. Correr, saltar, escalar, nadar, remar.

**Carisma**. Convencer pessoas com argumentos ou lábia.

**Crime**. Furtar objetos, abrir fechaduras, falsificar documentos

**Disciplina**. Estudar, meditar, resistir a traumas e sustos.

**Enganação**. Mentir, disfarçar-se, seduzir.

**Furtividade**. Esconder-se, andar sem ser visto ou ouvido.  
**Intimidar**. Assustar pessoas, coagi-las a fazerem o que você quer.

**Intuição**. “Sexto sentido” para analisar pessoas e ambientes.

**Inspecionar**. Pesquisar documentos e bancos de dados, analisar evidências.

**Luta**. Atacar desarmado ou com armas corpo-a-corpo.

**Máquinas**. Operar e consertar máquinas, dirigir veículos motorizados.

**Medicina**. Primeiros socorros, tratamentos.

**Ocultismo**. Conhecimento sobre o paranormal.

**Percepção**. Notar coisas através de visão, audição e olfato, revistar lugares.

**Pontaria**. Atacar com armas de arremesso ou de disparo

**Tecnologia**. Operar dispositivos tecnológicos, hackear redes.

**Sobrevivência**. Montar acampamento, rastrear, acalmar animais ferozes.

**Vigor**. Manter o fôlego, resistir a venenos, suportar ferimentos.
