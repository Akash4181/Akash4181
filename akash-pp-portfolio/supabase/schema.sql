create table if not exists public.contact_submissions (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  email text not null check (
    char_length(btrim(email)) between 3 and 120
    and btrim(email) ~* '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'
  ),
  message text not null check (char_length(btrim(message)) between 1 and 1500),
  consented_at timestamptz not null default now()
);

create index if not exists contact_submissions_created_at_idx
  on public.contact_submissions (created_at desc);

create table if not exists public.contact_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.contact_rate_limits (
  visitor_hash text primary key check (visitor_hash ~ '^[0-9a-f]{64}$'),
  window_started_at timestamptz not null default now(),
  request_count integer not null default 1 check (request_count > 0)
);

alter table public.contact_submissions enable row level security;
alter table public.contact_admins enable row level security;
alter table public.contact_rate_limits enable row level security;

revoke all privileges on public.contact_submissions from anon, authenticated;
revoke insert (name, email, message) on public.contact_submissions from anon, authenticated;
revoke all privileges on public.contact_admins from anon, authenticated;
revoke all privileges on public.contact_rate_limits from anon, authenticated;
grant select (id, name, email, message, created_at) on public.contact_submissions to authenticated;
grant select (user_id) on public.contact_admins to authenticated;
grant all privileges on public.contact_rate_limits to service_role;

drop policy if exists "Anyone can submit a contact message" on public.contact_submissions;
drop policy if exists "Owners can read contact messages" on public.contact_submissions;
create policy "Owners can read contact messages"
  on public.contact_submissions
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.contact_admins as admin
      where admin.user_id = (select auth.uid())
    )
  );

drop policy if exists "Owners can read their own inbox access" on public.contact_admins;
create policy "Owners can read their own inbox access"
  on public.contact_admins
  for select
  to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.consume_contact_rate_limit(p_visitor_hash text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  permitted boolean;
begin
  if p_visitor_hash is null
    or pg_catalog.char_length(p_visitor_hash) <> 64
    or p_visitor_hash !~ '^[0-9a-f]{64}$' then
    return false;
  end if;

  insert into public.contact_rate_limits (visitor_hash, window_started_at, request_count)
  values (p_visitor_hash, pg_catalog.now(), 1)
  on conflict (visitor_hash) do update
  set window_started_at = case
        when public.contact_rate_limits.window_started_at <= pg_catalog.now() - interval '1 hour'
          then pg_catalog.now()
        else public.contact_rate_limits.window_started_at
      end,
      request_count = case
        when public.contact_rate_limits.window_started_at <= pg_catalog.now() - interval '1 hour'
          then 1
        else public.contact_rate_limits.request_count + 1
      end
  returning request_count <= 5 into permitted;

  delete from public.contact_rate_limits
  where window_started_at < pg_catalog.now() - interval '2 days';

  return permitted;
end;
$function$;

revoke execute on function public.consume_contact_rate_limit(text) from public, anon, authenticated;
grant execute on function public.consume_contact_rate_limit(text) to service_role;
