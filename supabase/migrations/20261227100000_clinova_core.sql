-- =====================================================================
-- CLINOVA — núcleo acadêmico e simulação clínica (pacientes fictícios)
-- Perfis: administrador da plataforma, professor, estudante.
-- Regra: tudo protegido por RLS; o que não pode ser alterado pelo estudante
-- só muda por funções security definer ou pela Edge Function do motor.
-- =====================================================================

create extension if not exists pgcrypto;
create schema if not exists private;
revoke all on schema private from public;

-- ---------------------------------------------------------------------
-- Perfis e organização acadêmica
-- ---------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  is_platform_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.institutions (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 2 and 160),
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);

create table public.institution_members (
  institution_id uuid not null references public.institutions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('admin', 'teacher')),
  created_at timestamptz not null default now(),
  primary key (institution_id, user_id)
);

create table public.classes (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  name text not null check (length(trim(name)) between 2 and 120),
  term text,
  join_code text not null unique,
  total_months smallint not null default 12 check (total_months between 3 and 24),
  lab_months smallint[] not null default '{0,3,6,9,12}',
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);

create table public.class_members (
  class_id uuid not null references public.classes(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('teacher', 'student')),
  joined_at timestamptz not null default now(),
  primary key (class_id, user_id)
);
create index on public.class_members (user_id);

-- ---------------------------------------------------------------------
-- Casos clínicos (pacientes fictícios)
-- A parte visível ao estudante fica em `cases`; o que define o comportamento
-- e os eventos futuros fica em `case_scripts`, visível só a professores.
-- ---------------------------------------------------------------------
create table public.condition_catalog (
  code text primary key,
  category text not null,
  name text not null,
  sort smallint not null default 0
);

create table public.cases (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  class_id uuid references public.classes(id) on delete set null,
  created_by uuid not null references public.profiles(id),
  status text not null default 'draft' check (status in ('draft', 'ready', 'archived')),
  difficulty text not null default 'intermediate' check (difficulty in ('basic', 'intermediate', 'advanced')),
  -- identificação
  full_name text not null default '',
  age smallint check (age between 2 and 110),
  sex text check (sex in ('female', 'male')),
  gender_note text,
  occupation text,
  city text,
  marital_status text,
  work_routine text,
  socioeconomic text,
  activity_level text not null default 'light' check (activity_level in ('sedentary', 'light', 'moderate', 'active', 'very_active')),
  eating_habits text,
  avatar jsonb not null default '{}'::jsonb,
  -- avaliação corporal inicial
  height_cm numeric(5,1) check (height_cm between 80 and 230),
  weight_kg numeric(5,1) check (weight_kg between 10 and 350),
  waist_cm numeric(5,1),
  hip_cm numeric(5,1),
  arm_cm numeric(5,1),
  abdominal_cm numeric(5,1),
  body_fat_pct numeric(4,1) check (body_fat_pct between 2 and 75),
  muscle_mass_kg numeric(5,1),
  weight_history jsonb not null default '[]'::jsonb,  -- [{label, weight_kg}]
  -- anamnese e objetivos (visíveis ao estudante)
  anamnesis jsonb not null default '{}'::jsonb,
  primary_goal text,
  secondary_goals text[] not null default '{}',
  indicators text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.cases (class_id, status);

create table public.case_conditions (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  condition_code text not null references public.condition_catalog(code),
  custom_name text,
  severity text not null default 'moderate' check (severity in ('mild', 'moderate', 'severe')),
  since text,
  symptoms text,
  notes text,
  unique (case_id, condition_code, custom_name)
);

create table public.case_labs (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  analyte text not null,
  value numeric not null,
  unit text not null,
  ref_low numeric,
  ref_high numeric,
  ref_text text,
  collected_label text not null default 'Avaliação inicial'
);

create table public.case_scripts (
  case_id uuid primary key references public.cases(id) on delete cascade,
  adherence_profile text not null default 'moderate' check (adherence_profile in ('high', 'moderate', 'low')),
  barriers text[] not null default '{}',          -- códigos: financial, emotional_eating, no_time, resistance, exercise_difficulty, skips_meals, ultraprocessed, unguided_supplements, inappropriate_substances
  habitual_intake_factor numeric(3,2) not null default 1.10 check (habitual_intake_factor between 0.6 and 1.6),
  response_factor numeric(3,2) not null default 1.00 check (response_factor between 0.5 and 1.5),
  variability numeric(3,2) not null default 0.10 check (variability between 0 and 0.3),
  events jsonb not null default '[]'::jsonb,      -- [{month, type, title, report}]
  success_criteria text,
  intervention_criteria text,
  attention_points text,
  teacher_notes text
);

-- ---------------------------------------------------------------------
-- Atribuição e simulação
-- ---------------------------------------------------------------------
create table public.assignments (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  case_id uuid not null references public.cases(id) on delete restrict,
  student_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'reassigned', 'finished')),
  assigned_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);
create unique index assignments_one_case_per_class on public.assignments (class_id, case_id) where status = 'active';
create unique index assignments_one_patient_per_student on public.assignments (class_id, student_id) where status = 'active';

create table public.simulations (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null unique references public.assignments(id) on delete cascade,
  current_month smallint not null default 0 check (current_month between 0 and 24),
  status text not null default 'active' check (status in ('active', 'paused', 'finished')),
  seed integer not null default (floor(random() * 2147483647))::int,
  state jsonb not null default '{}'::jsonb,
  started_at timestamptz not null default now(),
  finished_at timestamptz
);

create table public.monthly_evolutions (
  id uuid primary key default gen_random_uuid(),
  simulation_id uuid not null references public.simulations(id) on delete cascade,
  month smallint not null,
  adherence_pct smallint,
  weight_kg numeric(5,1),
  bmi numeric(4,1),
  waist_cm numeric(5,1),
  body_fat_pct numeric(4,1),
  muscle_mass_kg numeric(5,1),
  systolic_bp smallint,
  labs jsonb not null default '[]'::jsonb,
  patient_report text,
  events jsonb not null default '[]'::jsonb,
  alerts jsonb not null default '[]'::jsonb,
  trace jsonb not null default '{}'::jsonb,       -- explicação das regras aplicadas (para o professor)
  created_at timestamptz not null default now(),
  unique (simulation_id, month)
);

-- ---------------------------------------------------------------------
-- Alimentos (TACO) e planos alimentares versionados
-- ---------------------------------------------------------------------
create table public.food_categories (
  id smallint primary key,
  name text not null
);

create table public.foods (
  id integer primary key,
  source text not null default 'TACO 4ª ed. (NEPA/UNICAMP, 2011)',
  category_id smallint references public.food_categories(id),
  name text not null,
  kcal numeric, protein_g numeric, carbs_g numeric, fat_g numeric, sat_fat_g numeric,
  fiber_g numeric, sodium_mg numeric, calcium_mg numeric, iron_mg numeric, potassium_mg numeric,
  vitamin_c_mg numeric, cholesterol_mg numeric,
  search tsvector generated always as (to_tsvector('simple', name)) stored
);
create index foods_search_idx on public.foods using gin (search);

create table public.meal_plan_versions (
  id uuid primary key default gen_random_uuid(),
  simulation_id uuid not null references public.simulations(id) on delete cascade,
  version integer not null,
  month smallint not null,
  meals jsonb not null,             -- [{name, time, items:[{food_id, grams}]}]
  totals jsonb not null default '{}'::jsonb,
  kcal_target integer,
  justification text not null check (length(trim(justification)) >= 10),
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  unique (simulation_id, version)
);

-- ---------------------------------------------------------------------
-- Consultas, avaliação acadêmica, comentários, notificações, atividades
-- ---------------------------------------------------------------------
create table public.consultations (
  id uuid primary key default gen_random_uuid(),
  simulation_id uuid not null references public.simulations(id) on delete cascade,
  month smallint not null,
  status text not null default 'draft' check (status in ('draft', 'submitted')),
  assessment text,
  problems text,
  goals text,
  strategies text[] not null default '{}',
  referral boolean not null default false,
  referral_to text,
  incident_notes text,
  justification text,
  plan_version_id uuid references public.meal_plan_versions(id),
  submitted_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (simulation_id, month)
);

create table public.evaluations (
  id uuid primary key default gen_random_uuid(),
  simulation_id uuid not null unique references public.simulations(id) on delete cascade,
  teacher_id uuid not null references public.profiles(id),
  scores jsonb not null default '{}'::jsonb,       -- critério -> 0..10
  grade numeric(4,1) check (grade between 0 and 10),
  strengths text, improvements text, feedback text,
  updated_at timestamptz not null default now()
);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  simulation_id uuid not null references public.simulations(id) on delete cascade,
  month smallint,
  author_id uuid not null references public.profiles(id),
  body text not null check (length(trim(body)) between 1 and 4000),
  created_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text,
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.notifications (user_id, created_at desc);

create table public.activity_log (
  id bigint generated always as identity primary key,
  actor_id uuid,
  action text not null,
  entity text not null,
  entity_id uuid,
  class_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index on public.activity_log (class_id, created_at desc);

-- ---------------------------------------------------------------------
-- Funções auxiliares de autorização
-- ---------------------------------------------------------------------
create or replace function private.is_platform_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_platform_admin from profiles where id = auth.uid()), false)
$$;

create or replace function private.is_class_teacher(p_class uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from class_members where class_id = p_class and user_id = auth.uid() and role = 'teacher')
$$;

create or replace function private.is_class_member(p_class uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from class_members where class_id = p_class and user_id = auth.uid())
$$;

create or replace function private.is_institution_teacher(p_inst uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from institution_members where institution_id = p_inst and user_id = auth.uid())
$$;

create or replace function private.is_institution_admin(p_inst uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from institution_members where institution_id = p_inst and user_id = auth.uid() and role = 'admin')
$$;

-- Professor pode ver/editar um caso se for professor da instituição dele.
create or replace function private.can_manage_case(p_case uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from cases c where c.id = p_case and private.is_institution_teacher(c.institution_id))
$$;

-- Estudante vê o caso só se estiver atribuído a ele.
create or replace function private.is_assigned_student(p_case uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from assignments a where a.case_id = p_case and a.student_id = auth.uid() and a.status in ('active', 'finished'))
$$;

create or replace function private.simulation_owner(p_sim uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select a.student_id from simulations s join assignments a on a.id = s.assignment_id where s.id = p_sim
$$;

create or replace function private.simulation_class(p_sim uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select a.class_id from simulations s join assignments a on a.id = s.assignment_id where s.id = p_sim
$$;

create or replace function private.can_view_simulation(p_sim uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select private.simulation_owner(p_sim) = auth.uid() or private.is_class_teacher(private.simulation_class(p_sim))
$$;

create or replace function private.tables_without_forced_rls()
returns table (table_name text) language sql stable set search_path = pg_catalog as $$
  select c.relname::text from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r', 'p') and not (c.relrowsecurity and c.relforcerowsecurity)
  order by 1
$$;

-- ---------------------------------------------------------------------
-- Gatilhos
-- ---------------------------------------------------------------------
create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name)
  values (new.id, coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''), split_part(new.email, '@', 1)));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

create or replace function private.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger cases_touch before update on public.cases for each row execute function private.touch_updated_at();
create trigger consultations_touch before update on public.consultations for each row execute function private.touch_updated_at();
create trigger evaluations_touch before update on public.evaluations for each row execute function private.touch_updated_at();

-- Consulta enviada não muda mais; perfil não promove a si mesmo.
create or replace function private.guard_consultation() returns trigger language plpgsql as $$
begin
  if old.status = 'submitted' then raise exception 'Consulta já registrada não pode ser alterada'; end if;
  if new.status = 'submitted' and old.status <> 'submitted' and current_setting('clinova.via_engine', true) is distinct from 'on' then
    raise exception 'A consulta é registrada pela finalização do mês';
  end if;
  return new;
end $$;
create trigger consultations_guard before update on public.consultations for each row execute function private.guard_consultation();

create or replace function private.guard_profile() returns trigger language plpgsql as $$
begin
  if new.is_platform_admin is distinct from old.is_platform_admin and not private.is_platform_admin() then
    raise exception 'Somente administradores alteram esse campo';
  end if;
  return new;
end $$;
create trigger profiles_guard before update on public.profiles for each row execute function private.guard_profile();

-- Nova versão de plano: número sequencial e mês atual, sempre no servidor.
create or replace function private.prepare_plan_version() returns trigger language plpgsql security definer set search_path = public as $$
declare v_month smallint; v_status text;
begin
  select current_month, status into v_month, v_status from simulations where id = new.simulation_id;
  if v_status <> 'active' then raise exception 'Simulação não está ativa'; end if;
  new.month := v_month;
  new.created_by := auth.uid();
  select coalesce(max(version), 0) + 1 into new.version from meal_plan_versions where simulation_id = new.simulation_id;
  return new;
end $$;
create trigger plan_versions_prepare before insert on public.meal_plan_versions for each row execute function private.prepare_plan_version();

-- ---------------------------------------------------------------------
-- RLS — ativado e forçado em todas as tabelas
-- ---------------------------------------------------------------------
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
  end loop;
end $$;

create policy profiles_read on public.profiles for select using (
  id = auth.uid() or private.is_platform_admin()
  or exists (select 1 from class_members me join class_members other on other.class_id = me.class_id
             where me.user_id = auth.uid() and other.user_id = profiles.id)
  or exists (select 1 from institution_members me join institution_members other on other.institution_id = me.institution_id
             where me.user_id = auth.uid() and other.user_id = profiles.id)
);
create policy profiles_update_self on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

create policy institutions_read on public.institutions for select using (private.is_institution_teacher(id) or private.is_platform_admin());
create policy institutions_update on public.institutions for update using (private.is_institution_admin(id)) with check (private.is_institution_admin(id));
create policy inst_members_read on public.institution_members for select using (private.is_institution_teacher(institution_id) or private.is_platform_admin());

create policy classes_read on public.classes for select using (private.is_class_member(id) or private.is_institution_teacher(institution_id) or private.is_platform_admin());
create policy classes_update on public.classes for update using (private.is_class_teacher(id)) with check (private.is_class_teacher(id));
create policy class_members_read on public.class_members for select using (private.is_class_member(class_id) or private.is_platform_admin());
create policy class_members_remove on public.class_members for delete using (private.is_class_teacher(class_id) and role = 'student');

create policy condition_catalog_read on public.condition_catalog for select using (auth.uid() is not null);

create policy cases_read on public.cases for select using (private.is_institution_teacher(institution_id) or private.is_assigned_student(id) or private.is_platform_admin());
create policy cases_insert on public.cases for insert with check (private.is_institution_teacher(institution_id) and created_by = auth.uid());
create policy cases_update on public.cases for update using (private.is_institution_teacher(institution_id)) with check (private.is_institution_teacher(institution_id));
create policy cases_delete on public.cases for delete using (private.is_institution_teacher(institution_id) and not exists (select 1 from assignments a where a.case_id = cases.id));

create policy case_conditions_read on public.case_conditions for select using (private.can_manage_case(case_id) or private.is_assigned_student(case_id));
create policy case_conditions_write on public.case_conditions for all using (private.can_manage_case(case_id)) with check (private.can_manage_case(case_id));
create policy case_labs_read on public.case_labs for select using (private.can_manage_case(case_id) or private.is_assigned_student(case_id));
create policy case_labs_write on public.case_labs for all using (private.can_manage_case(case_id)) with check (private.can_manage_case(case_id));
-- Roteiro do caso: só professores (o estudante não pode ver o que vai acontecer).
create policy case_scripts_teacher on public.case_scripts for all using (private.can_manage_case(case_id)) with check (private.can_manage_case(case_id));

create policy assignments_read on public.assignments for select using (student_id = auth.uid() or private.is_class_teacher(class_id) or private.is_platform_admin());
create policy simulations_read on public.simulations for select using (private.can_view_simulation(id) or private.is_platform_admin());
create policy evolutions_read on public.monthly_evolutions for select using (private.can_view_simulation(simulation_id));

create policy food_categories_read on public.food_categories for select using (true);
create policy foods_read on public.foods for select using (true);

create policy plans_read on public.meal_plan_versions for select using (private.can_view_simulation(simulation_id));
create policy plans_insert on public.meal_plan_versions for insert with check (private.simulation_owner(simulation_id) = auth.uid());

create policy consultations_read on public.consultations for select using (private.can_view_simulation(simulation_id));
create policy consultations_insert on public.consultations for insert with check (
  private.simulation_owner(simulation_id) = auth.uid() and status = 'draft'
  and month = (select current_month from simulations where id = simulation_id)
);
create policy consultations_update on public.consultations for update using (private.simulation_owner(simulation_id) = auth.uid() and status = 'draft')
  with check (private.simulation_owner(simulation_id) = auth.uid());

create policy evaluations_read on public.evaluations for select using (private.can_view_simulation(simulation_id));
create policy evaluations_write on public.evaluations for all using (private.is_class_teacher(private.simulation_class(simulation_id)))
  with check (private.is_class_teacher(private.simulation_class(simulation_id)) and teacher_id = auth.uid());

create policy comments_read on public.comments for select using (private.can_view_simulation(simulation_id));
create policy comments_insert on public.comments for insert with check (private.can_view_simulation(simulation_id) and author_id = auth.uid());

create policy notifications_own on public.notifications for select using (user_id = auth.uid());
create policy notifications_mark on public.notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy activity_read on public.activity_log for select using (private.is_class_teacher(class_id) or private.is_platform_admin() or actor_id = auth.uid());

-- Privilégios de tabela: o RLS decide as linhas; aqui só o que cada papel pode tentar.
grant usage on schema public to anon, authenticated;
revoke all on all tables in schema public from anon;
grant select on public.foods, public.food_categories to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke insert, update, delete on public.assignments, public.simulations, public.monthly_evolutions, public.class_members,
  public.institution_members, public.institutions, public.classes, public.notifications, public.activity_log,
  public.foods, public.food_categories, public.condition_catalog from authenticated;
grant update on public.classes, public.institutions, public.notifications to authenticated;
grant delete on public.class_members to authenticated;
revoke update, delete on public.meal_plan_versions, public.comments from authenticated;
