# Regras adicionais: duas armas e interlúdios

> **Fonte: engenharia reversa.** Parte do livro "A engenharia reversa definitiva do Ordem 2" (linhas 585–612 do arquivo original na raiz do repositório).
> O texto em "Texto original" é cópia literal. Os resumos e a situação na ficha foram escritos para orientar a implementação; se divergirem do texto original, **vale o texto original** — e se divergirem do código, pergunte ao autor (ver `../README.md`).

## Resumo para implementação

- **Duas armas**: uma ação → dois ataques, cada um com dano usando **RB** em vez de RA.
- **Interlúdio**: cada personagem faz **duas** ações entre: Descansar (recupera PV = nível × condição: precária ½, normal 1, confortável 2, luxuosa 3), Relaxar (PD do mesmo jeito, +1 PD por outro personagem que também relaxar), Consertar item (recupera PA), Exercitar-se (+1d6 num teste de Físico na missão), Ler (+1d6 num teste de Mente na missão).

## Na ficha hoje

- Não implementado. Depende de nível (ver `03`).

---

## Texto original

# Regras adicionais

**Combater com duas armas:**  
Se você gastar sua ação pra fazer um ataque e tiver duas armas empunhadas, uma em cada mão, você pode fazer dois ataques na mesma ação. Porém, se fizer isso, você soma sua RB ao invés de RA no dano de ambos os ataques.

**Interlúdios:**  
Interlúdios são cenas em que os personagens descansam seus corpos e suas mentes e servem como um intervalo entre investigações e combates.

Em cada cena de interlúdio, os personagens podem fazer duas das ações a seguir:

**Descansar:**   
Você recupera PV baseado na sua condição de descanso:  
Normal: Você recupera PV igual ao seu nível.  
Precária: Você recupera PV igual à metade do seu nível.  
Confortável: Você recupera PV igual ao dobro do seu nível.  
Luxuosa: Você recupera PV igual ao triplo do seu nível.

**Relaxar:**  
Você recupera PD baseado na sua condição de descanso, igual à ação descansar. Além disso, pra cada personagem que realizar essa ação no mesmo interlúdio, todos que realizaram a ação recupera \+1 PD por personagem.

**Consertar item:**  
Você conserta um item quebrado ou uma armadura, que recupera todos os seus pontos de armadura..

**Exercitar-se:**   
Você recebe 1d6 pra usar em um teste de físico até o fim da missão.

**Ler:**   
Você recebe 1d6 pra usar em um teste de mente até o fim da missão.
