# Fase 0 — Fundação

Data: 08/12/2026

## Funcionalidades concluídas

- Rotas sem `#` (BrowserRouter) com reescrita na Vercel, para links diretos e compartilháveis.
- Protótipo movido para `/prototipo`, sem apagar nada; a faixa de aviso agora diz que alguns botões não têm ação e tem link de volta ao site.
- Site real em `/`: texto institucional, o que a plataforma oferece e aviso honesto de que o cadastro abre na próxima fase. Nenhum botão sem ação.
- Página "não encontrada" para endereços desconhecidos (incluindo os antigos com `#`).
- Divisão do pacote: o JavaScript inicial caiu de 779 KB para 265 KB; protótipo e gráficos carregam só quando abertos.
- Cliente Supabase (`src/lib/supabase.ts`) que só aceita a URL e a chave publicável e bloqueia chave secreta colocada por engano.
- Cabeçalhos de segurança na Vercel (`nosniff`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`).
- Schemas do banco (`core`, `nutrition`, `labs`, `billing`, `audit`, `analytics`, `private`) e o guarda que lista tabelas sem RLS forçado.
- CI no GitHub Actions: lint, tipos, testes unitários, build, testes de interface e testes de banco.

## Migrations

- `supabase/migrations/20261208120000_foundation.sql`

## Testes executados

| Suíte | Resultado |
| --- | --- |
| Lint (oxlint) | sem avisos |
| Tipos (tsc) | sem erros |
| Unitários (Vitest) | 4 de 4 |
| Interface (Playwright, computador e celular) | 12 de 12 |
| Banco (pgTAP em Postgres 16) | 9 de 9 |
| Build | ok |

## Pendências

- **Projeto Supabase em São Paulo ainda não criado**: a criação foi bloqueada pela permissão da sessão. Depois de criado, aplicar a migration e configurar `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` na Vercel.
- Ambiente de desenvolvimento separado do de produção (segundo projeto Supabase ou branches do Supabase).
- Primeira execução do CI no GitHub (roda no próximo push).
