# Chaveamento — status

## Concluído
- App no template gerenciado (Bun + Vite + React + Hono + Drizzle/Turso), UI pt-BR, tema dark.
- Auth: Google gerenciado + e-mail/senha. Criar/editar exige login; `/t/:slug` é público (somente leitura).
- Formatos 8/16/32/64, fase de grupos opcional (grupos de 4, 2 classificados, cruzamento olímpico),
  repescagem opcional (>= 8 no mata-mata) com playoff de volta à semifinal, disputa de 3º lugar.
- Engine puro no servidor: banco guarda só resultados; participantes derivados por `resolveTournament`.
- Edição de partida: placar, prorrogação, pênaltis, decisão manual (W.O./desclassificação), data/hora, local, limpar.
- Bracket visual com conectores SVG, responsivo/zoom; tabelas de grupos (P/J/V/E/D/GP/GC/SG); pódio 1º–4º.
- Export PNG e PDF, link de compartilhamento, upload de escudo (proxy same-origin `/api/files/*`).
- Reset por partida e reset geral; sorteio de ordem e ordem manual.

## Verificações
- `bun run lint` (konsistent + oxlint): 0 erros.
  (oxlint dava panic no sandbox; resolvido com `sysctl vm.overcommit_memory=1`.)
- `bun run typecheck`: 3/3 ok. `bun run build`: 2/2 ok.
- Engine testado em 9 configurações (8/16/32/64 × grupos × repescagem): sem vencedor faltando/duplicado.
- E2E via HTTP: criação, preenchimento em cascata, classificação final coerente (com e sem grupos).
- UI conferida em desktop e mobile: home, /entrar, /novo (3 passos), grupos, chave, repescagem, classificação, modais.
- Export verificado no browser: PNG (dataURL ~376 KB) e PDF (blob ~5,3 MB) gerados sem erro.
