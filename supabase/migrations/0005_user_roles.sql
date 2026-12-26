-- Medi Lexi · what a signed-in account may do.
--
-- Accounts themselves live in Supabase Auth (auth.users), created on the first
-- Google sign-in. This table only says who has extra permission. Today that is
-- the reviewer role, one row per language. A paid unlock is a purchase, not a
-- role, so it should get its own table keyed on the same user_id.
--
-- Run once in the Supabase SQL editor (Dashboard -> SQL -> New query), after
-- 0001-0004.

create table if not exists public.user_roles (
  user_id     uuid        not null references auth.users (id) on delete cascade,
  role        text        not null check (role in ('reviewer')),
  lang        text        not null check (lang in ('fr', 'ko', 'es', 'ja')),
  created_at  timestamptz not null default now(),
  primary key (user_id, role, lang)
);

comment on table public.user_roles is
  'Extra permissions per account. Server-only: read with the service-role key.';

-- Deny-all RLS with zero policies, same posture as every other table. This
-- matters more now that people can sign in: without it, a signed-in user could
-- grant themselves a role through the public API.
alter table public.user_roles enable row level security;

-- Explicit, so the server can read it even on projects that don't expose new
-- tables to the API by default.
grant select on public.user_roles to service_role;

-- To make someone a reviewer (they must have signed in once), run:
--
--   insert into public.user_roles (user_id, role, lang)
--   select id, 'reviewer', 'ko' from auth.users where email = 'name@example.com'
--   on conflict do nothing;
--
-- To take it away:
--
--   delete from public.user_roles
--   where role = 'reviewer' and lang = 'ko'
--     and user_id = (select id from auth.users where email = 'name@example.com');
