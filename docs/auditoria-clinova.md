# Auditoria antes da mudança para o Clinova (27/12/2026)

## O que existia
- Repositório `andreisenna92/helthhub`, publicado na Vercel (projeto renomeado para `clinova`, https://clinova-neon.vercel.app).
- O site publicado ainda era o **Health Hub** (título "Health Hub · Protótipo"): página institucional e um protótipo visual em `/prototipo` com dados de demonstração.
- Fase 0 (commit `239de35`): React 19 + TypeScript + Vite + Tailwind 4, rotas com carregamento sob demanda, cliente Supabase com chave pública, testes (Vitest, Playwright, pgTAP) e CI.
- Não havia banco do Clinova. Os dois projetos Supabase antigos da conta (fomorush, Andreisenna) estavam inativos e não foram usados.

## O que foi reaproveitado
- Toda a base técnica da fase 0: build, CI, verificação de variáveis públicas (recusa chaves secretas no navegador), Playwright desktop + celular, scripts de teste de banco.
- Cabeçalhos de segurança e reescrita SPA do `vercel.json`.

## O que foi substituído ou removido
- Identidade Health Hub (sálvia/íris, Bricolage/Instrument) → identidade Clinova (roxo, lavanda, azul clínico; Sora + Figtree; nova marca).
- Protótipo `/prototipo` com dados fictícios: removido (continua no histórico do git, commit `239de35`).
- Migração de fundação do Health Hub: substituída pelo esquema do Clinova.
