# Itens e artes

Como o catálogo de itens funciona e como acrescentar um item novo com arte.

## Onde fica cada coisa

| Caminho | O que é |
|---|---|
| `assets/itens/<categoria>/<id>.png` | Arte **original** do item (PNG, WebP ou JPG; de preferência com fundo transparente). Não é servida ao navegador. |
| `scripts/itens/recortar.py` | Gera o recorte de papel de cada arte original. |
| `client/public/itens/<categoria>/<id>.webp` | Arte **gerada**: o item sobre um pedaço de papel rasgado, com sombra. É o que a ficha mostra. Não edite à mão; gere de novo. |
| `client/src/data/items.ts` | O catálogo: nome, categoria, descrição, tamanho no grid e, para armas e proteção, os valores da regra. |
| `client/src/utils/items.ts` | Conversão de um item do catálogo para a ficha (item do inventário e arma). |
| `client/src/components/equipment/ItemCatalog.tsx` | A tela do catálogo (botão "+ Adicionar" do inventário). |

O `id` do item é o nome do arquivo sem extensão, e a pasta é a categoria. O item `sabre` da categoria `armas` usa `assets/itens/armas/sabre.png` → `client/public/itens/armas/sabre.webp`.

Nomes de arquivo: minúsculas, sem acento, palavras separadas por hífen (`pe-de-cabra`, `kit-medico`).

## Categorias

`armas`, `protecao`, `vestimentas`, `ferramentas`, `medicina`, `ocultismo`, `comunicacao`, `arremessaveis`, `itens-chave`, `diversos`, `extras`, `mochilas`.

A ordem das abas e o nome mostrado estão em `ITEM_CATEGORIES` (`data/items.ts`). Para criar uma categoria nova: acrescente o id ao tipo `ItemCategory` e a `ITEM_CATEGORIES`, e crie a pasta `assets/itens/<categoria>/`.

## Adicionar um item novo

1. **Arte original.** Coloque o arquivo em `assets/itens/<categoria>/<id>.png`. Fundo transparente é o ideal. Se a arte tiver fundo liso (preto, por exemplo), o script apaga o fundo a partir dos cantos.
2. **Gere o recorte.**
   ```bash
   pnpm itens:arte                  # todas as artes
   pnpm itens:arte armas/sabre      # só as que contêm esse trecho
   ```
   Precisa de Python 3 com Pillow e numpy (`pip install pillow numpy`). O rasgo do papel usa o caminho do arquivo como semente: gerar de novo dá sempre o mesmo resultado.
3. **Entrada no catálogo.** Em `client/src/data/items.ts`, acrescente uma linha em `ITEM_CATALOG`:
   ```ts
   item('ferramentas', 'lanterna', 'Lanterna', SIZE, 'Lanterna de mão com alça.'),
   ```
   - Por enquanto **todo item ocupa 2×2** (`SIZE`, decisão do autor em 2026-12-12). Quando cada item tiver seu tamanho, troque `SIZE` pela forma dele.
   - `shape` é a forma no grid: uma string por linha, `#` ocupa a célula e `.` fica vazia (`['##', '#.']` é um L).
   - **Arma:** passe `{ weapon: melee(grupo, custo, bônus, traços) }` ou `{ weapon: firearm(grupo, custo, bônus, alcance, traços) }`. Ao entrar no inventário vira uma arma da ficha com esses traços (a lógica de traços e traços especiais é a de `utils/weapons.ts`). `firearm` já acrescenta "Requer munição".
   - **Munição:** `{ ammo: true }`. O item passa a representar o Dado de Munição na mochila (`utils/ammo.ts`).
   - **Proteção:** `{ armor: { part: 'corpo' | 'cabeca' | 'escudo', points, traits } }`. Os pontos só contam com o item equipado no slot da parte (`utils/armor.ts`).
   - **Mochila:** `{ container: 'mochila_simples' | 'mochila_tatica' | 'mala' }`. Em vez de entrar no grid, troca a mochila principal.
4. **Teste.** `pnpm test` confere que todo item do catálogo tem arte gerada, que toda arte original tem entrada no catálogo, que os ids são únicos e que as formas são retangulares.

## Trocar a arte de um item

Substitua o arquivo em `assets/itens/<categoria>/<id>.png` e rode `pnpm itens:arte <categoria>/<id>`. Fichas que já têm o item continuam apontando para o mesmo caminho e passam a mostrar a arte nova.

## O que fica salvo na ficha

Um item do inventário guarda `icon` (o caminho de `client/public/itens/...`) e `catalogId` (o `id` do catálogo). As fichas não guardam a arte em si. Se um arquivo for renomeado ou mudar de categoria, acrescente o caminho antigo → novo em `MOVED_ART` (`utils/items.ts`), que `dropLegacyItemArt` aplica ao carregar (disco, maço de cigarros e sanduíche passaram de `diversos/` para `extras/` em 2026-12-13). Item removido do catálogo (ex.: revólver de cano longo) mantém o `.webp` em `client/public/itens/` para as fichas que já o têm. Artes de slot que não são itens (o caderno do investigador) ficam em `assets/itens/equipamento/` e saem em `client/public/itens/equipamento/` com `pnpm itens:arte equipamento`; o teste do catálogo pula essa pasta e só confere que o recorte existe. Para tirar um item só por um tempo, marque `hidden: true` na entrada do catálogo: ele some da janela, mas a arte e os dados ficam (a espingarda está assim desde 2026-12-13). `large` e `small` só mudam o tamanho do recorte na janela.

## Mochila livre e contorno da arte

Na mochila livre (modo padrão do inventário) o item colide pelo contorno convexo dos pixels opacos da arte, calculado no navegador (`components/equipment/artShape.ts`). Por isso a arte precisa ter fundo transparente e nada solto em volta (sombras, respingos): tudo que tiver alfa entra no contorno e ocupa espaço na mochila. O tamanho do item no quadro é o da forma (`SIZE`, hoje 2×2 unidades).

## Equipar

Arrastar um item do grid para um slot do corpo equipa o item (regras em `client/src/utils/equipment.ts`). O slot de uso de um item comum vem da categoria do catálogo (`WORN_BY_CATEGORY`): vestimentas → Vestimenta; ferramentas, medicina e comunicação → Ferramenta; o resto → Acessório. Para mudar onde uma categoria é usada, edite essa tabela.

## Ainda não existe

- Efeitos dos itens (medicina, ocultismo, comunicação etc.): por enquanto são só nome, arte, descrição e tamanho.
- Slots de vestimenta, ferramenta e acessório: são só visuais no painel.
- Faltam artes de colete tático com placas, capacete balístico e escudo tático.
