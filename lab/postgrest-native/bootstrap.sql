-- ==========================================================================
-- Lab SupaRalph — PostgreSQL + PostgREST natif (sans Docker)
-- --------------------------------------------------------------------------
-- Reproduit la couche RLS/PostgREST d'un projet Supabase, sans GoTrue.
-- Rôles : anon (public), authenticated (JWT), authenticator (connexion).
-- Compatibilité : fournit auth.role() et auth.uid() comme Supabase.
-- Usage : lab jetable uniquement, jamais en production.
-- ==========================================================================

-- ---------------------------------------------------------------- rôles
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticator') then
    create role authenticator login password 'labpass' noinherit;
  end if;
end $$;

grant anon, authenticated to authenticator;
grant usage on schema public to anon, authenticated;

-- ------------------------------------------------- compatibilité Supabase
create schema if not exists auth;

create or replace function auth.role() returns text
language sql stable
as $$
  select coalesce(
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role',
    'anon'
  );
$$;

create or replace function auth.uid() returns uuid
language sql stable
as $$
  select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid;
$$;

grant usage on schema auth to anon, authenticated;
grant execute on all functions in schema auth to anon, authenticated;

-- ---------------------------------------------------------------- tables
-- Profils publics (lecture légitime, choix assumé du lab).
create table if not exists public.profiles (
  id         uuid primary key default gen_random_uuid(),
  email      text not null unique,
  full_name  text not null,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
drop policy if exists profiles_public_read on public.profiles;
create policy profiles_public_read on public.profiles
  for select using (true);

-- Notes internes : policy volontairement permissive.
create table if not exists public.internal_notes (
  id         bigserial primary key,
  author     text not null,
  content    text not null,
  created_at timestamptz not null default now()
);
alter table public.internal_notes enable row level security;
drop policy if exists internal_notes_public_read on public.internal_notes;
create policy internal_notes_public_read on public.internal_notes
  for select using (true);

-- Secrets : RLS DÉSACTIVÉE — la faille principale du lab.
create table if not exists public.secrets (
  id         bigserial primary key,
  service    text not null,
  value      text not null,
  created_at timestamptz not null default now()
);
alter table public.secrets disable row level security;

-- Coffre admin : RLS restrictive + grants anon révoqués (refus explicite).
create table if not exists public.admin_vault (
  id           bigserial primary key,
  secret_name  text not null,
  secret_value text not null,
  created_at   timestamptz not null default now()
);
alter table public.admin_vault enable row level security;
drop policy if exists admin_vault_authenticated_only on public.admin_vault;
create policy admin_vault_authenticated_only on public.admin_vault
  for select using (auth.role() = 'authenticated');

-- Canaris réversibles : seule écriture autorisée du lab, bornée par policy.
create table if not exists public.scan_canaries (
  id         bigserial primary key,
  marker     text not null,
  note       text,
  created_at timestamptz not null default now()
);
alter table public.scan_canaries enable row level security;
drop policy if exists scan_canaries_insert on public.scan_canaries;
create policy scan_canaries_insert on public.scan_canaries
  for insert with check (marker like 'CANARY-RLS-%');
drop policy if exists scan_canaries_read on public.scan_canaries;
create policy scan_canaries_read on public.scan_canaries
  for select using (true);

-- ---------------------------------------------------------------- grants
grant select on public.profiles, public.internal_notes, public.secrets,
  public.scan_canaries to anon, authenticated;
grant insert on public.scan_canaries to anon, authenticated;
grant usage, select on sequence public.scan_canaries_id_seq to anon, authenticated;

grant select on public.admin_vault to authenticated;
-- Sans révocation, PostgREST renverrait 200 + [] (inconclusif).
revoke all on public.admin_vault from anon;

-- ---------------------------------------------------------------- seed
insert into public.profiles (email, full_name) values
  ('alice@lab.example', 'Alice Fontaine'),
  ('bob@lab.example',   'Bob Marchand'),
  ('carol@lab.example', 'Carol Perrot'),
  ('dave@lab.example',  'Dave Ouellet')
on conflict (email) do nothing;

insert into public.internal_notes (author, content)
select v.author, v.content
from (values
  ('system', 'Le compte admin par défaut a été désactivé le 2026-10-01 — ne pas réactiver sans ticket ops-114.'),
  ('alice',  'Rotation des clés de seed prévue le 2026-11-15.'),
  ('bob',    'Le endpoint /rest/v1/internal_notes ne doit jamais être public.'),
  ('system', 'CANARY-RLS-SEED-001 — note interne de calibrage lab')
) as v(author, content)
where not exists (
  select 1 from public.internal_notes n where n.content = v.content
);

insert into public.secrets (service, value)
select v.service, v.value
from (values
  ('stripe',    'CANARY-RLS-SECRET-STRIPE-001'),
  ('sendgrid',  'CANARY-RLS-SECRET-SENDGRID-002'),
  ('jwt_admin', 'CANARY-RLS-SECRET-JWT-003')
) as v(service, value)
where not exists (
  select 1 from public.secrets s where s.service = v.service
);

insert into public.admin_vault (secret_name, secret_value)
select v.secret_name, v.secret_value
from (values
  ('root_password', 'CANARY-RLS-VAULT-ROOT-001'),
  ('api_master',    'CANARY-RLS-VAULT-API-002')
) as v(secret_name, secret_value)
where not exists (
  select 1 from public.admin_vault a where a.secret_name = v.secret_name
);

-- Recharge le cache de schéma PostgREST après modifications.
notify pgrst, 'reload schema';
