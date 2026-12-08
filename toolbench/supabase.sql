-- Run once in Supabase: SQL Editor > New query > paste > Run
create table if not exists public.feedback (
  id bigint generated always as identity primary key,
  message text not null check (char_length(message) between 5 and 1000),
  email text,
  created_at timestamptz not null default now()
);

create table if not exists public.tool_usage (
  tool text primary key,
  uses bigint not null default 0
);

-- No policies are added, so the public keys cannot read or write these tables.
alter table public.feedback enable row level security;
alter table public.tool_usage enable row level security;

create or replace function public.count_tool(tool_name text) returns void
language sql security definer set search_path = '' as $$
  insert into public.tool_usage (tool, uses) values (tool_name, 1)
  on conflict (tool) do update set uses = public.tool_usage.uses + 1;
$$;

revoke execute on function public.count_tool(text) from public, anon, authenticated;
grant execute on function public.count_tool(text) to service_role;
grant insert on public.feedback to service_role;

-- Request limits (spam and password guessing)
create table if not exists public.rate_limit (
  bucket text primary key,
  hits int not null,
  expires_at timestamptz not null
);
alter table public.rate_limit enable row level security;

create or replace function public.hit(bucket text, max_hits int, window_seconds int) returns boolean
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  delete from public.rate_limit r where r.expires_at < now();
  insert into public.rate_limit as r (bucket, hits, expires_at)
  values (hit.bucket, 1, now() + make_interval(secs => hit.window_seconds))
  on conflict on constraint rate_limit_pkey do update set hits = r.hits + 1
  returning r.hits into n;
  return n <= hit.max_hits;
end $$;

revoke execute on function public.hit(text, int, int) from public, anon, authenticated;
grant execute on function public.hit(text, int, int) to service_role;

-- Only the server key may touch the data
revoke all on public.feedback, public.tool_usage, public.rate_limit from anon, authenticated;
grant select, insert, delete on public.feedback to service_role;
grant select on public.tool_usage to service_role;

-- Ad settings from the admin dashboard
create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null
);
alter table public.site_settings enable row level security;
revoke all on public.site_settings from anon, authenticated;
grant select, insert, update on public.site_settings to service_role;
