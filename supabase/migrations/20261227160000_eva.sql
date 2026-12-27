-- Eva · histórico de conversa com a assistente. Cada pessoa só lê e apaga o próprio histórico.
-- Mensagens são gravadas apenas pela Edge Function eva-chat (chave de serviço no servidor),
-- para que ninguém forje respostas da assistente.
create table public.eva_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (length(content) between 1 and 8000),
  mode text not null default 'ai' check (mode in ('ai', 'guide', 'notice')),  -- ai: provedor de IA; guide: resumo por regras; notice: aviso do sistema
  route text,
  created_at timestamptz not null default now()
);
create index on public.eva_messages (user_id, created_at desc);

alter table public.eva_messages enable row level security;
alter table public.eva_messages force row level security;
create policy eva_messages_read_own on public.eva_messages for select using (user_id = auth.uid());
create policy eva_messages_delete_own on public.eva_messages for delete using (user_id = auth.uid());

revoke all on public.eva_messages from anon, authenticated;
grant select, delete on public.eva_messages to authenticated;
grant all on public.eva_messages to service_role;
