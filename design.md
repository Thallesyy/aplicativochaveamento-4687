# Chaveamento — Design

App web (pt-BR) para montar e gerenciar chaves de torneio estilo Copa do Mundo / Champions League:
fase de grupos, mata-mata (64/32/16/8 times), repescagem, disputa de 3º lugar, exportação e link
público de leitura. Visual dark "noite de decisão": azul-noite profundo, acento ciano elétrico e
dourado de troféu, tipografia condensada para placares.

## Brand & Colors

Tokens CSS em `packages/web/src/web/styles.css` (app é dark-only por decisão de design).

| Token | Valor | Uso |
|-------|-------|-----|
| background | #05070F | Fundo da página |
| surface / card | #0B1020 | Cards, painéis, partidas |
| surface-2 | #121A31 | Hover, inputs, linhas alternadas |
| border | #1E2A47 | Hairlines, conectores do bracket |
| foreground | #EEF2FF | Texto principal |
| muted | #8494B8 | Texto secundário, labels |
| primary (ciano) | #22D3EE | Ações, vencedor, destaque de linha |
| gold | #F5C542 | Campeão, troféu, 1º lugar |
| silver | #C7CEDB | Vice / 2º lugar |
| bronze | #C97B3C | 3º lugar |
| destructive | #F04E4E | Resetar, excluir |

Gradiente de fundo: mesh radial azul (#0F1B3D) + ruído sutil; linhas do bracket em `border`,
acesas em `primary` quando o caminho tem vencedor definido.

## Typography

- Display: **Archivo** (700/800, `tracking-tight`, uppercase em títulos de fase e placares).
- Corpo: **Poppins** (400/500/600).
- Placares em `tabular-nums`, tamanho grande, peso 800.
- Fontes via Google Fonts no `index.html`.

## Pages

- **`/`** (`pages/index.tsx`) — hero + explicação; deslogado mostra CTA de login, logado lista os
  torneios do usuário com ações (abrir, duplicar link, excluir).
- **`/entrar`** (`pages/login.tsx`) — Google + e-mail/senha (abas Entrar / Criar conta).
- **`/novo`** (`pages/new.tsx`) — wizard: dados do torneio → configuração (nº de times, grupos,
  repescagem, 3º lugar) → times (nome, cor, escudo) → sorteio ou ordem manual.
- **`/t/:slug`** (`pages/tournament.tsx`) — abas Grupos / Chave / Classificação final. Bracket
  interativo, modal de edição de partida, exportar PNG/PDF, compartilhar, resetar.

## Key Flows

1. Login → `/novo` → define formato → cadastra times → gera chave.
2. Clica numa partida → modal com placar, prorrogação, pênaltis, decisão manual (W.O./desclassificação),
   data/hora e local → salva → chave recalcula em cascata em tempo real.
3. Grupos: placares dos jogos → tabela de classificação (P, J, V, E, D, GP, GC, SG) → classificados
   entram automaticamente no mata-mata em cruzamento olímpico (A1×B2, B1×A2, ...).
4. Repescagem: perdedores da 1ª rodada do mata-mata jogam uma chave paralela; o campeão da
   repescagem disputa o **Playoff da Repescagem** contra o último vencedor das quartas e o vencedor
   assume a vaga na semifinal.
5. Compartilhar: qualquer pessoa abre `/t/:slug` em modo leitura; só o dono edita.

## Architecture

- **Engine puro** em `src/api/lib/bracket.ts`: estrutura das rodadas e resolução de participantes
  derivadas de config + resultados (nada de ponteiros salvos, então nunca há link quebrado).
- **API** oRPC em `src/api/routes/tournaments.ts` e `uploads.ts`; auth Better Auth (managed Google +
  e-mail/senha) em `src/api/auth.ts`.
- **Estado** TanStack Query, hooks em `src/web/queries/`, atualização otimista no salvamento de placar.
- **Export** `html-to-image` + `jspdf` no cliente.
