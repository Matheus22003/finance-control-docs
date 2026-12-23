# Finance Control · estudo de identidade para o ícone

Data: 23/12/2026. Fontes somente leitura: `finance-control-frontend` (origin/main `79f8626`) e `finance-control-mobile` (origin/main `15cd15f7`). Nada foi alterado no app, no site nem no APK.

## O que o produto realmente usa

| Elemento | Evidência | Valor |
|---|---|---|
| Tipografia | `src/styles.scss` (`--font-sans`) e componentes Mobile (`Inter_700Bold`, `Inter_800ExtraBold`) | **Inter**, pesos 500 a 800; títulos ExtraBold com letter-spacing negativo (-0.035em a -0.055em) |
| Marca atual | `public/favicon.svg` e `.brand-mark` no sidebar/login | Tile teal arredondado com **duas linhas brancas de livro-caixa**; ponto na primeira linha à esquerda e na última à direita |
| Teal de ação | token `--action-primary` | `#087F73` (hover `#06685F`, soft `#E1F5F1`) |
| Teal do tile | `.brand-mark` (login) | `#18A897`, raio 12 em 38 px (proporção ~0.32) |
| Painel noturno | `.visual-panel` do login | `#071B26` com brilhos `rgba(45,212,191,.16)` e `rgba(125,211,252,.1)` |
| Aqua | `.brand strong`, `.eyebrow`, tema escuro `--action-primary` | `#2DD4BF` / `#5EEAD4` |
| Tema escuro | `:root[data-theme='dark']` | `#08111F`, superfície `#0F1B2D`, texto `#F1F5F9` |
| Superfícies claras | tokens light | `#F5F8FA`, `#FFFFFF`, `#EEF4F5`, texto `#132027` |
| Apoio | status tokens | coral `#E86452`, âmbar `#C47D13` (uso pontual, não como base da marca) |
| Geometria | tokens `--radius-*` | controles 10, cards 14, blocos 20, pílulas 999 |
| Ícone Android atual | `app.json` e `assets/images/icon.png` | ainda é o do template azul "A", fora da identidade |

## Leitura

- O site é **teal + tinta noturna + Inter**: calmo, preciso, com títulos grossos e cantos generosos.
- O sinal mais próprio já existente é o **livro-caixa de duas linhas com pontos alternados**, hoje usado no favicon e ao lado do nome no sidebar.
- As propostas antigas (escudo com barras e dourado, F creme/lime, carteira coral) não usavam nenhum desses três ativos: cor, tipografia ou símbolo geométrico.

## Nova direção (rascunhos)

1. **01 · Selo teal** — o livro-caixa da marca atual refinado: tile com gradiente `#18A897 → #06685F`, linhas brancas e furos reais (o gradiente aparece dentro dos pontos). Mesmo desenho do favicon, com acabamento de ícone.
2. **02 · Monograma FC** — as iniciais desenhadas com os contornos reais da **Inter ExtraBold 800** (arquivo do app), F em `#F8FAFC` e C em gradiente aqua `#8CF7E7 → #12A594`, sobre o painel noturno do login com o brilho aqua e aro de luz.
3. **03 · Controle noturno** — o mesmo livro-caixa virando **controles** no tema escuro: trilho de cima aceso em aqua com botão à esquerda, trilho de baixo em aqua suave com botão à direita (como os cartões de Receitas/Despesas e o tema escuro do Web).

Todas mantêm o miolo dentro da área segura do adaptive icon (círculo de ~61% do tile) e continuam legíveis a 24 px.

## Arquivos

- `finance-control-icone-proposta-01-selo-teal.svg` (+ `-512.png`)
- `finance-control-icone-proposta-02-monograma-fc.svg` (+ `-512.png`)
- `finance-control-icone-proposta-03-controle-noturno.svg` (+ `-512.png`)
- `finance-control-icone-previa-final.png` e `previa-nova-direcao-3-propostas.png`: prancha comparando fundo claro/escuro, tamanhos 96 a 24 px e máscara circular.

Nenhuma aplicação foi feita. A preparação dos arquivos finais (adaptive icon Android, favicon Web) continua dependendo da escolha do Matheus.
