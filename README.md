# Clinova

Plataforma educacional de simulação clínica em nutrição. Professores criam pacientes **fictícios**, estudantes recebem um paciente ao entrar na turma, montam planos alimentares com a tabela TACO e conduzem 12 meses de acompanhamento simulado por regras.

Produção: https://clinova-neon.vercel.app

## Arquitetura
- **App**: React 19, TypeScript, Vite, Tailwind CSS 4, React Router, Recharts. PWA (manifesto + service worker da casca).
- **Banco**: Supabase (Postgres) com RLS ativado e forçado em todas as tabelas; regras de negócio em funções `security definer` que verificam o papel de quem chama.
- **Motor de simulação**: TypeScript puro em `supabase/functions/_shared/engine`, determinístico (semente por simulação + mês), sem IA. Roda na Edge Function `advance-month`, que usa a chave de serviço **só no servidor**. O mesmo código de nutrição é usado no navegador para os cálculos em tempo real do construtor de dietas.
- **Alimentos**: TACO 4ª ed. (NEPA/UNICAMP, 2011), 597 itens.

## Pastas
- `src/surfaces/public` — site, login/cadastro, design system (`/design`)
- `src/surfaces/teacher` — painel, turma, galeria e construtor de pacientes (7 etapas), acompanhamento e avaliação
- `src/surfaces/student` — início, paciente, dieta, consulta, evolução, desempenho
- `src/surfaces/shared` — gráficos, linha do tempo, relatório final (PDF pela impressão)
- `supabase/migrations` — esquema, funções, catálogos e políticas
- `supabase/tests` — testes pgTAP de permissões e regras

## Comandos
```
npm run dev        # desenvolvimento
npm run check      # lint + tipos + testes unitários + build
npm run test:e2e   # Playwright (desktop e celular)
npm run test:db    # pgTAP num Postgres local (DATABASE_URL)
```

A URL do Supabase e a chave **publicável** ficam no código como padrão (são públicas; quem protege os dados é o RLS). Chaves secretas nunca vão para o navegador.
