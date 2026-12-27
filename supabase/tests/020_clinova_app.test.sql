-- Funções de apoio às telas (pgTAP).
begin;
create extension if not exists pgtap;
select plan(7);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'prof@teste.dev', '{"full_name":"Profa. Teste"}'),
  ('00000000-0000-0000-0000-0000000000a2', 'prof2@teste.dev', '{"full_name":"Prof. Dois"}'),
  ('00000000-0000-0000-0000-0000000000b1', 'aluno1@teste.dev', '{"full_name":"Aluno Um"}');

create or replace function pg_temp.as_user(p uuid) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', p::text, true); execute 'set local role authenticated'; end $$;
create or replace function pg_temp.as_admin() returns void language plpgsql as $$
begin execute 'reset role'; perform set_config('request.jwt.claim.sub', '', true); end $$;

select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
create temp table ctx as select public.create_institution('Uni', 'Turma') as class_id;
grant all on ctx to authenticated;
insert into public.cases (id, institution_id, class_id, created_by, status, full_name, age, sex, height_cm, weight_kg)
select '11111111-1111-1111-1111-111111111111', c.institution_id, c.id, auth.uid(), 'ready', 'Caso A', 40, 'female', 165, 82 from public.classes c;
insert into public.case_scripts (case_id) values ('11111111-1111-1111-1111-111111111111');

select pg_temp.as_admin();
create temp table code as select join_code from public.classes limit 1;
grant all on code to authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1');
select public.join_class((select join_code from code));
select throws_ok($$ select * from public.class_overview((select class_id from ctx)) $$, '42501', null, 'aluno não acessa a visão da turma');

select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select is((select case_name from public.class_overview((select class_id from ctx))), 'Caso A', 'professor vê estudante e paciente na visão da turma');

-- comentário do professor notifica o aluno
insert into public.comments (simulation_id, author_id, body) select id, auth.uid(), 'Reveja a proteína.' from public.simulations;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1');
select is((select count(*)::int from public.notifications where title = 'Novo comentário do professor'), 1, 'comentário do professor notifica o aluno');

-- avaliação notifica o aluno
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
insert into public.evaluations (simulation_id, teacher_id, grade, feedback) select id, auth.uid(), 8.5, 'Bom raciocínio' from public.simulations;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1');
select is((select count(*)::int from public.notifications where title = 'Avaliação atualizada'), 1, 'avaliação notifica o aluno');
select throws_ok($$ select public.add_teacher((select institution_id from public.classes limit 1), 'prof2@teste.dev') $$, null, null, 'aluno não adiciona professor');

select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select lives_ok($$ select public.add_teacher((select institution_id from public.classes limit 1), 'prof2@teste.dev', (select class_id from ctx)) $$, 'admin da instituição adiciona professor');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a2');
select is((select count(*)::int from public.class_overview((select class_id from ctx))), 1, 'novo professor acompanha a turma');

select * from finish();
rollback;
