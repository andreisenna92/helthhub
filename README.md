# Health Hub

Plataforma SaaS de saúde multi-tenant (profissionais independentes, clínicas, redes e pacientes), começando pela **Consultoria Alimentar**. A arquitetura e o plano por fases estão no documento de planejamento do projeto.

## Estado atual

Fase 0 (fundação) concluída. Detalhes em [`docs/fases/fase-0.md`](docs/fases/fase-0.md).

| Endereço | O que é |
| --- | --- |
| `/` | Site real (institucional). O cadastro abre na fase 1 |
| `/prototipo` | Protótipo visual com **dados de demonstração**. Cada tela sai daqui quando a versão real ficar pronta |

## Stack

React 19 + TypeScript + Vite + Tailwind CSS 4, React Router, Recharts, Lucide; Supabase (Postgres, Auth, Storage, Edge Functions) como backend. Identidade visual em `src/index.css` e `src/config/brand.ts`.

## Estrutura

```
src/
  App.tsx               rotas (o protótipo carrega em pacote separado)
  surfaces/public/      site real
  prototype/            protótipo visual (dados de demonstração)
  ui/                   componentes compartilhados
  lib/                  cliente Supabase, variáveis públicas, formatação
supabase/
  migrations/           SQL versionado
  tests/                testes pgTAP (RLS e regras do banco)
tests/e2e/              testes de interface (Playwright, computador e celular)
.github/workflows/      CI
```

## Comandos

```bash
npm install
cp .env.example .env.local   # URL e chave PUBLICÁVEL do Supabase (nunca a secreta)
npm run dev
npm run check                # lint + tipos + testes unitários + build
npm run test:e2e             # testes de interface
DATABASE_URL=postgres://... npm run test:db   # migrations + pgTAP num Postgres de teste
```

## Regras do projeto

- Toda tabela nova nasce com RLS ativado e forçado; o teste `000_foundation` falha se alguma não tiver.
- Chaves secretas (Supabase service role, pagamento, IA) só existem nos segredos das Edge Functions.
- Nada de dados fictícios fora de `/prototipo`, nem botões sem ação.
