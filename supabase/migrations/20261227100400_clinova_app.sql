-- Clinova · funções de apoio às telas, notificações automáticas e armazenamento de fotos dos casos.

-- Visão da turma para o professor (uma linha por estudante).
create or replace function public.class_overview(p_class uuid)
returns table (
  student_id uuid, student_name text, assignment_id uuid, case_id uuid, case_name text, difficulty text,
  simulation_id uuid, current_month smallint, sim_status text, last_adherence smallint, initial_weight numeric,
  last_weight numeric, alerts_last int, plan_versions int, grade numeric, last_activity timestamptz, joined_at timestamptz
)
language plpgsql stable security definer set search_path = public, private as $$
begin
  if not (private.is_class_teacher(p_class) or private.is_platform_admin()) then
    raise exception 'Apenas professores da turma' using errcode = '42501';
  end if;
  return query
  select cm.user_id, p.full_name, a.id, c.id, c.full_name, c.difficulty,
         s.id, s.current_month, s.status,
         le.adherence_pct, c.weight_kg, le.weight_kg, coalesce(jsonb_array_length(le.alerts), 0),
         (select count(*)::int from meal_plan_versions v where v.simulation_id = s.id),
         ev.grade,
         greatest(le.created_at, (select max(v.created_at) from meal_plan_versions v where v.simulation_id = s.id), cm.joined_at),
         cm.joined_at
  from class_members cm
  join profiles p on p.id = cm.user_id
  left join assignments a on a.class_id = cm.class_id and a.student_id = cm.user_id and a.status = 'active'
  left join cases c on c.id = a.case_id
  left join simulations s on s.assignment_id = a.id
  left join lateral (select * from monthly_evolutions e where e.simulation_id = s.id order by e.month desc limit 1) le on true
  left join evaluations ev on ev.simulation_id = s.id
  where cm.class_id = p_class and cm.role = 'student'
  order by p.full_name;
end $$;

-- Administrador da instituição adiciona um professor que já tem conta.
create or replace function public.add_teacher(p_institution uuid, p_email text, p_class uuid default null)
returns uuid language plpgsql security definer set search_path = public, private as $$
declare v_user uuid;
begin
  if not private.is_institution_admin(p_institution) then
    raise exception 'Apenas administradores da instituição' using errcode = '42501';
  end if;
  select id into v_user from auth.users where lower(email) = lower(trim(p_email));
  if v_user is null then raise exception 'Nenhuma conta com esse e-mail. Peça para a pessoa criar a conta primeiro.'; end if;
  insert into institution_members (institution_id, user_id, role) values (p_institution, v_user, 'teacher')
    on conflict do nothing;
  if p_class is not null then
    if not exists (select 1 from classes where id = p_class and institution_id = p_institution) then
      raise exception 'Turma de outra instituição';
    end if;
    insert into class_members (class_id, user_id, role) values (p_class, v_user, 'teacher') on conflict do nothing;
  end if;
  insert into notifications (user_id, title, body, link)
    values (v_user, 'Você foi adicionado como professor', 'Agora você pode criar pacientes e acompanhar turmas desta instituição.', '/app');
  perform private.log('add_teacher', 'institution', p_institution, p_class, jsonb_build_object('user', v_user));
  return v_user;
end $$;

-- Comentários avisam a outra parte.
create or replace function private.notify_comment() returns trigger
language plpgsql security definer set search_path = public, private as $$
declare v_student uuid; v_class uuid;
begin
  select a.student_id, a.class_id into v_student, v_class
  from simulations s join assignments a on a.id = s.assignment_id where s.id = new.simulation_id;
  if new.author_id = v_student then
    insert into notifications (user_id, title, body, link)
    select cm.user_id, 'Nova mensagem de estudante', left(new.body, 140), '/app/acompanhamento/' || new.simulation_id
    from class_members cm where cm.class_id = v_class and cm.role = 'teacher';
  else
    insert into notifications (user_id, title, body, link)
    values (v_student, 'Novo comentário do professor', left(new.body, 140), '/app/evolucao');
  end if;
  return new;
end $$;
create trigger comments_notify after insert on public.comments for each row execute function private.notify_comment();

create or replace function private.notify_evaluation() returns trigger
language plpgsql security definer set search_path = public, private as $$
begin
  insert into notifications (user_id, title, body, link)
  select a.student_id, 'Avaliação atualizada',
         case when new.grade is not null then 'Nota ' || new.grade || '. Veja o feedback do professor.' else 'Veja o feedback do professor.' end,
         '/app/desempenho'
  from simulations s join assignments a on a.id = s.assignment_id where s.id = new.simulation_id;
  return new;
end $$;
create trigger evaluations_notify after insert or update of grade, feedback on public.evaluations
  for each row execute function private.notify_evaluation();

revoke execute on function public.class_overview(uuid), public.add_teacher(uuid, text, uuid) from public, anon;
grant execute on function public.class_overview(uuid), public.add_teacher(uuid, text, uuid) to authenticated;

-- Fotos opcionais dos casos (bucket privado; caminho = <case_id>/<arquivo>).
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'buckets') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
      values ('case-media', 'case-media', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
      on conflict (id) do nothing;
    execute $p$create policy case_media_read on storage.objects for select to authenticated using (
      bucket_id = 'case-media' and (private.can_manage_case(((storage.foldername(name))[1])::uuid)
        or private.is_assigned_student(((storage.foldername(name))[1])::uuid)))$p$;
    execute $p$create policy case_media_write on storage.objects for insert to authenticated with check (
      bucket_id = 'case-media' and private.can_manage_case(((storage.foldername(name))[1])::uuid))$p$;
    execute $p$create policy case_media_update on storage.objects for update to authenticated using (
      bucket_id = 'case-media' and private.can_manage_case(((storage.foldername(name))[1])::uuid))$p$;
    execute $p$create policy case_media_delete on storage.objects for delete to authenticated using (
      bucket_id = 'case-media' and private.can_manage_case(((storage.foldername(name))[1])::uuid))$p$;
  end if;
end $$;
