-- Histórico da Eva (pgTAP).
begin;
create extension if not exists pgtap;
select plan(5);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000b1', 'a1@teste.dev', '{"full_name":"Aluno Um"}'),
  ('00000000-0000-0000-0000-0000000000b2', 'a2@teste.dev', '{"full_name":"Aluno Dois"}');
insert into public.eva_messages (user_id, role, content, mode) values
  ('00000000-0000-0000-0000-0000000000b1', 'user', 'Oi Eva', 'ai'),
  ('00000000-0000-0000-0000-0000000000b1', 'assistant', 'Olá!', 'notice'),
  ('00000000-0000-0000-0000-0000000000b2', 'user', 'mensagem do aluno 2', 'ai');

create or replace function pg_temp.as_user(p uuid) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', p::text, true); execute 'set local role authenticated'; end $$;

select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1');
select is((select count(*)::int from public.eva_messages), 2, 'cada pessoa vê só o próprio histórico');
select throws_ok($$ insert into public.eva_messages (user_id, role, content) values (auth.uid(), 'assistant', 'resposta forjada') $$, '42501', null, 'usuário não grava mensagens da assistente');
select throws_ok($$ update public.eva_messages set content = 'x' $$, '42501', null, 'histórico não pode ser editado');
delete from public.eva_messages where user_id = '00000000-0000-0000-0000-0000000000b2';
delete from public.eva_messages;
select is((select count(*)::int from public.eva_messages), 0, 'usuário apaga o próprio histórico');
reset role;
select is((select count(*)::int from public.eva_messages), 1, 'histórico de outra pessoa continua intacto');

select * from finish();
rollback;
