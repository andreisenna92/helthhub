-- Testes da fundação (pgTAP). Rodar com: npm run test:db
begin;
create extension if not exists pgtap;

select plan(9);

select has_schema('core');
select has_schema('nutrition');
select has_schema('labs');
select has_schema('billing');
select has_schema('audit');
select has_schema('analytics');
select has_schema('private');

-- Regra permanente: nenhuma tabela da aplicação sem RLS ativado e forçado.
select is_empty(
  'select * from private.tables_without_forced_rls()',
  'todas as tabelas da aplicação têm RLS ativado e forçado'
);

-- A verificação precisa realmente pegar uma tabela insegura (teste do próprio guarda).
create table core.__rls_probe (id int);
select results_eq(
  'select table_name from private.tables_without_forced_rls()',
  $$ values ('__rls_probe'::text) $$,
  'o guarda de RLS detecta tabela sem RLS'
);

select * from finish();
rollback;
