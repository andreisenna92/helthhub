-- Testes de acesso e regras do Clinova (pgTAP). Rodar com: npm run test:db
begin;
create extension if not exists pgtap;
select plan(28);

-- Usuários de teste
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'prof@teste.dev', '{"full_name":"Profa. Teste"}'),
  ('00000000-0000-0000-0000-0000000000b1', 'aluno1@teste.dev', '{"full_name":"Aluno Um"}'),
  ('00000000-0000-0000-0000-0000000000b2', 'aluno2@teste.dev', '{"full_name":"Aluno Dois"}'),
  ('00000000-0000-0000-0000-0000000000b3', 'aluno3@teste.dev', '{"full_name":"Aluno Três"}'),
  ('00000000-0000-0000-0000-0000000000c1', 'fora@teste.dev', '{"full_name":"De Fora"}');

select is((select count(*)::int from public.profiles), 5, 'perfil criado automaticamente no cadastro');

create or replace function pg_temp.as_user(p uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', p::text, true);
  execute 'set local role authenticated';
end $$;
create or replace function pg_temp.as_admin() returns void language plpgsql as $$
begin execute 'reset role'; perform set_config('request.jwt.claim.sub', '', true); end $$;

-- Professor cria instituição + turma e dois casos prontos
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
create temp table ctx as select public.create_institution('Universidade Teste', 'Nutrição Clínica 2027.1') as class_id;
grant all on ctx to authenticated;
select isnt((select join_code from public.classes where id = (select class_id from ctx)), null, 'turma criada com código de entrada');

insert into public.cases (id, institution_id, class_id, created_by, status, difficulty, full_name, age, sex, height_cm, weight_kg)
select '11111111-1111-1111-1111-111111111111', c.institution_id, c.id, '00000000-0000-0000-0000-0000000000a1', 'ready', 'basic', 'Caso A', 40, 'female', 165, 82
from public.classes c where c.id = (select class_id from ctx);
insert into public.cases (id, institution_id, class_id, created_by, status, difficulty, full_name, age, sex, height_cm, weight_kg)
select '22222222-2222-2222-2222-222222222222', c.institution_id, c.id, '00000000-0000-0000-0000-0000000000a1', 'ready', 'advanced', 'Caso B', 55, 'male', 175, 95
from public.classes c where c.id = (select class_id from ctx);
insert into public.case_scripts (case_id, adherence_profile, barriers, teacher_notes) values
  ('11111111-1111-1111-1111-111111111111', 'high', '{}', 'roteiro secreto A'),
  ('22222222-2222-2222-2222-222222222222', 'low', '{financial}', 'roteiro secreto B');
select is((select count(*)::int from public.cases), 2, 'professor cria casos na própria instituição');

-- Estudantes entram pelo código e recebem pacientes diferentes
select pg_temp.as_admin();
create temp table code as select join_code from public.classes limit 1;
grant all on code to authenticated;

select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1');
select isnt((public.join_class((select join_code from code))->>'assignment_id'), null, 'aluno 1 recebe paciente ao entrar');
select is((select count(*)::int from public.cases), 1, 'aluno 1 vê só o próprio paciente');
select is((select count(*)::int from public.case_scripts), 0, 'aluno não vê o roteiro do caso');
select is((select count(*)::int from public.notifications where title like 'Você recebeu%'), 1, 'aluno recebe notificação de boas-vindas');
update public.cases set weight_kg = 50;
select is((select count(*)::int from public.cases where weight_kg = 50), 0, 'peso do caso continua o original');
select throws_ok($$ insert into public.assignments (class_id, case_id, student_id) select (select class_id from ctx), '22222222-2222-2222-2222-222222222222', auth.uid() $$,
  '42501', null, 'aluno não cria atribuição por conta própria');
select throws_ok($$ select public.reassign_patient((select id from public.assignments limit 1)) $$, 'P0001', 'Sem permissão', 'aluno não redistribui');

select pg_temp.as_user('00000000-0000-0000-0000-0000000000b2');
select lives_ok($$ select public.join_class((select join_code from code)) $$, 'aluno 2 entra na turma');
select pg_temp.as_admin();
select is((select count(distinct case_id)::int from public.assignments where status = 'active'), 2, 'dois alunos, dois pacientes diferentes');

select pg_temp.as_user('00000000-0000-0000-0000-0000000000b3');
select is((public.join_class((select join_code from code))->>'assignment_id'), null, 'sem paciente livre, aluno 3 fica sem atribuição');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select is((select count(*)::int from public.notifications where title = 'Faltam pacientes na turma'), 1, 'professor é avisado de que faltam pacientes');
select is((select count(*)::int from public.case_scripts), 2, 'professor vê os roteiros');
select is((select count(*)::int from public.assignments), 2, 'professor vê todas as atribuições da turma');

-- Usuário de fora não vê nada
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select is((select count(*)::int from public.cases) + (select count(*)::int from public.classes) + (select count(*)::int from public.simulations), 0, 'usuário de fora não vê turma, casos nem simulações');
select isnt((select count(*)::int from public.foods), 0, 'base de alimentos é pública para leitura');

-- Aluno 1: plano versionado e consulta
select pg_temp.as_admin();
create temp table sim1 as select s.id from public.simulations s join public.assignments a on a.id = s.assignment_id
  where a.student_id = '00000000-0000-0000-0000-0000000000b1';
grant all on sim1 to authenticated;

select pg_temp.as_user('00000000-0000-0000-0000-0000000000b2');
select throws_ok($$ insert into public.meal_plan_versions (simulation_id, meals, justification) values ((select id from sim1), '[]', 'tentativa de outro aluno') $$,
  '42501', null, 'aluno não cria plano no paciente de outro');
select is((select count(*)::int from public.monthly_evolutions where simulation_id = (select id from sim1)), 0, 'aluno não vê evolução de outro');

select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1');
insert into public.meal_plan_versions (simulation_id, meals, justification) values ((select id from sim1), '[{"name":"Almoço","items":[{"food_id":1,"grams":100}]}]', 'Plano inicial com foco em fibras');
insert into public.meal_plan_versions (simulation_id, meals, justification) values ((select id from sim1), '[]', 'Ajuste de porções após revisão');
select is((select array_agg(version order by version) from public.meal_plan_versions), array[1,2], 'versões numeradas no servidor, nenhuma apagada');
select throws_ok($$ update public.meal_plan_versions set justification = 'reescrita' $$, '42501', null, 'versão de plano não pode ser alterada');
insert into public.consultations (simulation_id, month, assessment, justification) values ((select id from sim1), 0, 'Avaliação inicial', 'Justificativa');
select throws_ok($$ update public.consultations set status = 'submitted' $$, 'P0001', null, 'aluno não marca a consulta como registrada sozinho');
select throws_ok($$ select public.apply_month_result((select id from sim1), auth.uid(), '{}'::jsonb) $$, '42501', null, 'aluno não grava resultado do motor');

-- Motor (service_role) aplica o mês
select pg_temp.as_admin();
select lives_ok($$ select public.apply_month_result((select id from sim1), '00000000-0000-0000-0000-0000000000b1',
  '{"adherence_pct": 82, "weight_kg": 80.9, "bmi": 29.7, "patient_report": "Consegui seguir quase tudo.", "alerts": []}'::jsonb) $$, 'motor grava o resultado do mês');
select is((select current_month from public.simulations where id = (select id from sim1)), 1::smallint, 'simulação avança um mês');
select throws_ok($$ update public.consultations set assessment = 'mudança' where month = 0 $$, 'P0001', null, 'consulta registrada fica imutável');

select is_empty('select * from private.tables_without_forced_rls()', 'todas as tabelas têm RLS ativado e forçado');

select * from finish();
rollback;
