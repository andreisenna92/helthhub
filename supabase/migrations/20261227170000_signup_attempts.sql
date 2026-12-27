-- Tentativas de cadastro pela função signup (limite por origem). Só a função (chave de serviço) acessa.
create table public.signup_attempts (
  id bigint generated always as identity primary key,
  origin_hash text not null,
  ok boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.signup_attempts (origin_hash, created_at desc);
alter table public.signup_attempts enable row level security;
alter table public.signup_attempts force row level security;
revoke all on public.signup_attempts from anon, authenticated;
grant all on public.signup_attempts to service_role;
