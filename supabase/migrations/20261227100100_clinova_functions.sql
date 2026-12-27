-- Funções de negócio do Clinova (chamadas pelo app via RPC).
-- Todas validam o papel de quem chama; nenhuma confia no front-end.

create or replace function private.new_join_code() returns text language plpgsql as $$
declare v text;
begin
  loop
    v := upper(substr(translate(encode(gen_random_bytes(8), 'base64'), '+/=0O1IL', ''), 1, 6));
    exit when length(v) = 6 and not exists (select 1 from public.classes where join_code = v);
  end loop;
  return v;
end $$;

create or replace function private.log(p_action text, p_entity text, p_id uuid, p_class uuid, p_details jsonb default '{}')
returns void language sql security definer set search_path = public as $$
  insert into activity_log (actor_id, action, entity, entity_id, class_id, details) values (auth.uid(), p_action, p_entity, p_id, p_class, p_details)
$$;

-- Professor cria a instituição (vira administrador dela) e a primeira turma.
create or replace function public.create_institution(p_name text, p_class_name text, p_term text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_inst uuid; v_class uuid;
begin
  if auth.uid() is null then raise exception 'Faça login'; end if;
  insert into institutions (name, created_by) values (trim(p_name), auth.uid()) returning id into v_inst;
  insert into institution_members (institution_id, user_id, role) values (v_inst, auth.uid(), 'admin');
  insert into classes (institution_id, name, term, join_code, created_by)
    values (v_inst, trim(p_class_name), nullif(trim(p_term), ''), private.new_join_code(), auth.uid()) returning id into v_class;
  insert into class_members (class_id, user_id, role) values (v_class, auth.uid(), 'teacher');
  perform private.log('create', 'institution', v_inst, v_class);
  return v_class;
end $$;

create or replace function public.create_class(p_institution uuid, p_name text, p_term text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_class uuid;
begin
  if not private.is_institution_teacher(p_institution) then raise exception 'Sem permissão nesta instituição'; end if;
  insert into classes (institution_id, name, term, join_code, created_by)
    values (p_institution, trim(p_name), nullif(trim(p_term), ''), private.new_join_code(), auth.uid()) returning id into v_class;
  insert into class_members (class_id, user_id, role) values (v_class, auth.uid(), 'teacher');
  perform private.log('create', 'class', v_class, v_class);
  return v_class;
end $$;

-- Sorteia um paciente pronto e livre na turma, equilibrando o nível de dificuldade.
create or replace function private.assign_patient(p_class uuid, p_student uuid, p_by uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_case uuid; v_assign uuid; v_sim uuid; t record;
begin
  perform pg_advisory_xact_lock(hashtext(p_class::text));
  if exists (select 1 from assignments where class_id = p_class and student_id = p_student and status = 'active') then
    return null;
  end if;
  select c.id into v_case
  from cases c
  where c.status = 'ready' and (c.class_id = p_class or c.class_id is null)
    and c.institution_id = (select institution_id from classes where id = p_class)
    and not exists (select 1 from assignments a where a.case_id = c.id and a.class_id = p_class and a.status = 'active')
    and exists (select 1 from case_scripts s where s.case_id = c.id)
  order by (select count(*) from assignments a join cases c2 on c2.id = a.case_id
            where a.class_id = p_class and a.status = 'active' and c2.difficulty = c.difficulty),
           (c.class_id is null), random()
  limit 1;

  if v_case is null then
    for t in select user_id from class_members where class_id = p_class and role = 'teacher' loop
      insert into notifications (user_id, title, body, link)
      values (t.user_id, 'Faltam pacientes na turma', 'Um estudante entrou na turma, mas não há paciente pronto e livre para atribuir. Crie ou libere um caso.', '/app/pacientes');
    end loop;
    return null;
  end if;

  insert into assignments (class_id, case_id, student_id, assigned_by) values (p_class, v_case, p_student, p_by) returning id into v_assign;
  insert into simulations (assignment_id) values (v_assign) returning id into v_sim;
  insert into notifications (user_id, title, body, link) values (p_student, 'Você recebeu um novo paciente!',
    'Sua missão começa agora. Conheça sua história, entenda suas necessidades e conduza seu acompanhamento nutricional durante os próximos 12 meses.', '/app');
  insert into activity_log (actor_id, action, entity, entity_id, class_id, details)
    values (p_by, 'assign', 'assignment', v_assign, p_class, jsonb_build_object('case_id', v_case, 'student_id', p_student));
  return v_assign;
end $$;

-- Estudante entra na turma pelo código e já recebe o paciente.
create or replace function public.join_class(p_code text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_class uuid; v_assign uuid;
begin
  if auth.uid() is null then raise exception 'Faça login'; end if;
  select id into v_class from classes where join_code = upper(trim(p_code));
  if v_class is null then raise exception 'Código de turma não encontrado'; end if;
  if exists (select 1 from class_members where class_id = v_class and user_id = auth.uid() and role = 'teacher') then
    raise exception 'Você já é professor desta turma';
  end if;
  insert into class_members (class_id, user_id, role) values (v_class, auth.uid(), 'student') on conflict do nothing;
  v_assign := private.assign_patient(v_class, auth.uid(), auth.uid());
  return jsonb_build_object('class_id', v_class, 'assignment_id', v_assign);
end $$;

-- Estudante sem paciente pede de novo (ex.: o professor acabou de liberar casos).
create or replace function public.request_patient(p_class uuid)
returns uuid language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from class_members where class_id = p_class and user_id = auth.uid() and role = 'student') then
    raise exception 'Você não é estudante desta turma';
  end if;
  return private.assign_patient(p_class, auth.uid(), auth.uid());
end $$;

-- Professor: atribuir pendentes, redistribuir e controlar a simulação.
create or replace function public.assign_pending(p_class uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare s record; n int := 0;
begin
  if not private.is_class_teacher(p_class) then raise exception 'Sem permissão'; end if;
  for s in select cm.user_id from class_members cm where cm.class_id = p_class and cm.role = 'student'
           and not exists (select 1 from assignments a where a.class_id = p_class and a.student_id = cm.user_id and a.status = 'active') loop
    if private.assign_patient(p_class, s.user_id, auth.uid()) is not null then n := n + 1; end if;
  end loop;
  return n;
end $$;

create or replace function public.reassign_patient(p_assignment uuid, p_case uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare a record; v_new uuid; v_sim uuid;
begin
  select * into a from assignments where id = p_assignment;
  if a is null or not private.is_class_teacher(a.class_id) then raise exception 'Sem permissão'; end if;
  update assignments set status = 'reassigned' where id = p_assignment;
  update simulations set status = 'finished', finished_at = now() where assignment_id = p_assignment and status <> 'finished';
  if p_case is null then
    return private.assign_patient(a.class_id, a.student_id, auth.uid());
  end if;
  if not exists (select 1 from cases where id = p_case and status = 'ready' and private.can_manage_case(id)) then raise exception 'Caso indisponível'; end if;
  if exists (select 1 from assignments where class_id = a.class_id and case_id = p_case and status = 'active') then raise exception 'Este paciente já está com outro estudante'; end if;
  insert into assignments (class_id, case_id, student_id, assigned_by) values (a.class_id, p_case, a.student_id, auth.uid()) returning id into v_new;
  insert into simulations (assignment_id) values (v_new) returning id into v_sim;
  insert into notifications (user_id, title, body, link) values (a.student_id, 'Seu paciente foi alterado', 'O professor atribuiu um novo paciente a você.', '/app');
  perform private.log('reassign', 'assignment', v_new, a.class_id, jsonb_build_object('from', p_assignment));
  return v_new;
end $$;

create or replace function public.set_simulation_status(p_sim uuid, p_action text)
returns void language plpgsql security definer set search_path = public as $$
declare v_class uuid := private.simulation_class(p_sim);
begin
  if not private.is_class_teacher(v_class) then raise exception 'Sem permissão'; end if;
  if p_action = 'pause' then update simulations set status = 'paused' where id = p_sim and status = 'active';
  elsif p_action = 'resume' then update simulations set status = 'active' where id = p_sim and status = 'paused';
  elsif p_action = 'finish' then update simulations set status = 'finished', finished_at = now() where id = p_sim;
  elsif p_action = 'restart' then
    delete from monthly_evolutions where simulation_id = p_sim;
    delete from consultations where simulation_id = p_sim;
    delete from meal_plan_versions where simulation_id = p_sim;
    update simulations set status = 'active', current_month = 0, state = '{}'::jsonb, finished_at = null,
      seed = (floor(random() * 2147483647))::int where id = p_sim;
  else raise exception 'Ação inválida'; end if;
  perform private.log(p_action, 'simulation', p_sim, v_class);
end $$;

create or replace function public.duplicate_case(p_case uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_new uuid;
begin
  if not private.can_manage_case(p_case) then raise exception 'Sem permissão'; end if;
  insert into cases (institution_id, class_id, created_by, status, difficulty, full_name, age, sex, gender_note, occupation, city, marital_status,
    work_routine, socioeconomic, activity_level, eating_habits, avatar, height_cm, weight_kg, waist_cm, hip_cm, arm_cm, abdominal_cm,
    body_fat_pct, muscle_mass_kg, weight_history, anamnesis, primary_goal, secondary_goals, indicators)
  select institution_id, class_id, auth.uid(), 'draft', difficulty, full_name || ' (cópia)', age, sex, gender_note, occupation, city, marital_status,
    work_routine, socioeconomic, activity_level, eating_habits, avatar, height_cm, weight_kg, waist_cm, hip_cm, arm_cm, abdominal_cm,
    body_fat_pct, muscle_mass_kg, weight_history, anamnesis, primary_goal, secondary_goals, indicators
  from cases where id = p_case returning id into v_new;
  insert into case_conditions (case_id, condition_code, custom_name, severity, since, symptoms, notes)
    select v_new, condition_code, custom_name, severity, since, symptoms, notes from case_conditions where case_id = p_case;
  insert into case_labs (case_id, analyte, value, unit, ref_low, ref_high, ref_text, collected_label)
    select v_new, analyte, value, unit, ref_low, ref_high, ref_text, collected_label from case_labs where case_id = p_case;
  insert into case_scripts select v_new, adherence_profile, barriers, habitual_intake_factor, response_factor, variability, events,
    success_criteria, intervention_criteria, attention_points, teacher_notes from case_scripts where case_id = p_case;
  return v_new;
end $$;

-- Dados que o motor precisa (inclui o roteiro, que o estudante não vê). Só o service_role chama.
create or replace function public.engine_context(p_sim uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'simulation', to_jsonb(s),
    'assignment', to_jsonb(a),
    'class', jsonb_build_object('total_months', cl.total_months, 'lab_months', cl.lab_months),
    'case', to_jsonb(c),
    'conditions', coalesce((select jsonb_agg(to_jsonb(cc)) from case_conditions cc where cc.case_id = c.id), '[]'),
    'labs', coalesce((select jsonb_agg(to_jsonb(l)) from case_labs l where l.case_id = c.id), '[]'),
    'script', (select to_jsonb(sc) from case_scripts sc where sc.case_id = c.id),
    'evolutions', coalesce((select jsonb_agg(to_jsonb(e) order by e.month) from monthly_evolutions e where e.simulation_id = s.id), '[]'),
    'consultation', (select to_jsonb(co) from consultations co where co.simulation_id = s.id and co.month = s.current_month),
    'plan', (select to_jsonb(p) from meal_plan_versions p where p.simulation_id = s.id order by p.version desc limit 1)
  )
  from simulations s join assignments a on a.id = s.assignment_id join cases c on c.id = a.case_id join classes cl on cl.id = a.class_id
  where s.id = p_sim
$$;

-- Grava o resultado do mês calculado pelo motor e avança a simulação, numa transação.
create or replace function public.apply_month_result(p_sim uuid, p_student uuid, p_result jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare s record; v_total smallint; v_next smallint; v_consult uuid; v_plan uuid; t record;
begin
  select sim.*, a.student_id, a.class_id into s from simulations sim join assignments a on a.id = sim.assignment_id where sim.id = p_sim for update of sim;
  if s is null or s.student_id <> p_student then raise exception 'Simulação não pertence ao estudante'; end if;
  if s.status <> 'active' then raise exception 'Simulação pausada ou encerrada'; end if;
  select total_months into v_total from classes where id = s.class_id;
  select id into v_plan from meal_plan_versions where simulation_id = p_sim order by version desc limit 1;
  if v_plan is null then raise exception 'Crie um plano alimentar antes de finalizar o mês'; end if;
  select id into v_consult from consultations where simulation_id = p_sim and month = s.current_month and status = 'draft';
  if v_consult is null then raise exception 'Registre a consulta deste mês antes de finalizar'; end if;

  perform set_config('clinova.via_engine', 'on', true);
  update consultations set status = 'submitted', submitted_at = now(), plan_version_id = v_plan where id = v_consult;

  v_next := s.current_month + 1;
  insert into monthly_evolutions (simulation_id, month, adherence_pct, weight_kg, bmi, waist_cm, body_fat_pct, muscle_mass_kg, systolic_bp,
    labs, patient_report, events, alerts, trace)
  values (p_sim, v_next, (p_result->>'adherence_pct')::smallint, (p_result->>'weight_kg')::numeric, (p_result->>'bmi')::numeric,
    (p_result->>'waist_cm')::numeric, (p_result->>'body_fat_pct')::numeric, (p_result->>'muscle_mass_kg')::numeric,
    (p_result->>'systolic_bp')::smallint, coalesce(p_result->'labs', '[]'), p_result->>'patient_report',
    coalesce(p_result->'events', '[]'), coalesce(p_result->'alerts', '[]'), coalesce(p_result->'trace', '{}'));

  update simulations set current_month = v_next, state = coalesce(p_result->'state', state),
    status = case when v_next >= v_total then 'finished' else status end,
    finished_at = case when v_next >= v_total then now() else finished_at end
  where id = p_sim;

  if v_next >= v_total then
    insert into notifications (user_id, title, body, link) values (p_student, 'Acompanhamento concluído', 'Os 12 meses terminaram. Seu relatório final está pronto.', '/app/relatorio');
    for t in select user_id from class_members where class_id = s.class_id and role = 'teacher' loop
      insert into notifications (user_id, title, body, link) values (t.user_id, 'Simulação concluída', 'Um estudante terminou o acompanhamento e aguarda avaliação.', '/app/turma');
    end loop;
  elsif jsonb_array_length(coalesce(p_result->'alerts', '[]')) > 0 then
    for t in select user_id from class_members where class_id = s.class_id and role = 'teacher' loop
      insert into notifications (user_id, title, body, link) values (t.user_id, 'Alerta clínico em simulação', p_result->'alerts'->0->>'title', '/app/turma');
    end loop;
  end if;
  insert into activity_log (actor_id, action, entity, entity_id, class_id, details)
    values (p_student, 'finish_month', 'simulation', p_sim, s.class_id, jsonb_build_object('month', v_next));
end $$;

revoke execute on function public.engine_context(uuid) from public, anon, authenticated;
revoke execute on function public.apply_month_result(uuid, uuid, jsonb) from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.engine_context(uuid) to service_role;
    grant execute on function public.apply_month_result(uuid, uuid, jsonb) to service_role;
  end if;
end $$;
revoke execute on all functions in schema private from public, anon;
grant usage on schema private to authenticated;
grant execute on all functions in schema private to authenticated;

-- Funções internas que não devem ser chamadas diretamente por usuários.
revoke execute on function private.assign_patient(uuid, uuid, uuid) from authenticated;
revoke execute on function private.log(text, text, uuid, uuid, jsonb) from authenticated;
revoke execute on function private.new_join_code() from authenticated;
