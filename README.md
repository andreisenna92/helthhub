# Health Hub — protótipo visual

Plataforma SaaS de saúde (multi-tenant) começando pela **Consultoria Alimentar**.
Este repositório contém, por enquanto, o **protótipo visual navegável** do front-end. Todas as pessoas, valores e números são de demonstração; nada está ligado ao banco de dados ainda.

A arquitetura aprovada fica no documento de planejamento do projeto. A implementação real segue as etapas descritas lá (núcleo multi-tenant, entitlements, autenticação etc.).

## Telas do protótipo

| Interface | Rota | O que mostra |
| --- | --- | --- |
| Site | `#/` | Página da Consultoria Alimentar, como funciona, planos |
| Paciente | `#/app` | Hoje: refeições (marcáveis), água, peso com períodos, metas, próxima consulta |
| Profissional | `#/pro` | Painel, pacientes, ficha do paciente, criador de planos alimentares com totais ao vivo |
| Gestão | `#/workspace` | Visão da clínica, equipe, assinatura, uso do plano, faturas |
| Comercial | `#/comercial` | MRR, ARR, churn, conversão de testes; edição de planos e limites |

## Stack

React 19 + TypeScript + Vite + Tailwind CSS 4, Recharts, Lucide. Fontes: Bricolage Grotesque (títulos) e Instrument Sans (texto), empacotadas via Fontsource.

A identidade visual está em `src/index.css` (tokens `@theme`) e o nome do produto em `src/config/brand.ts`.

## Rodar localmente

```bash
npm install
npm run dev
```

## Publicar na Vercel

Importe o repositório em https://vercel.com/new. A Vercel detecta Vite sozinha (build `npm run build`, saída `dist`). Cada push na branch principal gera um novo deploy.
