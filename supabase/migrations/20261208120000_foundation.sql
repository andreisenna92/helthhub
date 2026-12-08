-- Fase 0 — Fundação
-- Cria os schemas da arquitetura e a verificação que impede tabela sem RLS.
-- Nenhuma tabela de negócio nasce aqui: elas entram a partir da fase 1.

create schema if not exists core;       -- núcleo multi-tenant (Workspaces, pacientes, agenda, prontuário)
create schema if not exists nutrition;  -- módulo Consultoria Alimentar
create schema if not exists labs;       -- exames laboratoriais (compartilhado entre especialidades)
create schema if not exists billing;    -- planos, assinaturas, faturas
create schema if not exists audit;      -- trilha de auditoria (somente inserção)
create schema if not exists analytics;  -- visões do painel comercial (sem dados clínicos)
create schema if not exists private;    -- funções de autorização; nunca exposto pela API

comment on schema private is 'Funções security definer de autorização. Não expor na API do Supabase.';

-- Ninguém além do dono do banco usa o schema private diretamente.
revoke all on schema private from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on schema private from anon, authenticated';
  end if;
end $$;

-- Lista toda tabela dos schemas da aplicação que não tenha RLS ativado E forçado.
-- Usada pelos testes e pelo CI: o resultado precisa ser sempre vazio.
create or replace function private.tables_without_forced_rls()
returns table (schema_name text, table_name text)
language sql stable
set search_path = pg_catalog
as $$
  select n.nspname::text, c.relname::text
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where c.relkind in ('r', 'p')
    and n.nspname in ('public', 'core', 'nutrition', 'labs', 'billing', 'audit', 'analytics')
    and not (c.relrowsecurity and c.relforcerowsecurity)
  order by 1, 2
$$;
