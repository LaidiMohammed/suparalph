-- ==========================================================================
-- Lab SupaRalph — schéma vulnérable pour l'audit RLS (usage autorisé uniquement)
-- Appliquer sur un projet Supabase DÉDIÉ AU LAB, jamais en production réelle.
-- Chemin sans Docker : Dashboard Supabase → SQL Editor → coller ce fichier, puis seed.sql.
-- Chemin local (Docker) : supabase start && supabase db reset, puis ce fichier
--   est appliqué automatiquement par le dossier migrations/.
-- ==========================================================================

-- ---------------------------------------------------------------- tables
-- Profils publics (exposés légitimement : lecture publique autorisée)
create table if not exists public.profiles (
  id         uuid primary key default gen_random_uuid(),
  email      text not null unique,
  full_name  text not null,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
create policy "profiles_public_read" on public.profiles
  for select using (true);  -- lecture publique — VOLONTAIRE (cible « OK » de référence)

-- Notes internes (RLS activée mais policy « using (true) » — vulnérabilité MOYENNE)
create table if not exists public.internal_notes (
  id         uuid primary key default gen_random_uuid(),
  author     text not null,
  content    text not null,
  created_at timestamptz not null default now()
);
alter table public.internal_notes enable row level security;
create policy "internal_notes_anon_read_all" on public.internal_notes
  for select using (true)  -- VULNÉRABLE : lisible par la clé anon
  to anon;

-- Secrets (RLS DÉSACTIVÉE — vulnérabilité CRITIQUE, le finding n°1)
create table if not exists public.secrets (
  id         uuid primary key default gen_random_uuid(),
  service    text not null,
  value      text not null,
  created_at timestamptz not null default now()
);
alter table public.secrets disable row level security;

-- Coffre d'admin (RLS activée, policies correctes — cible « blocage » de référence)
create table if not exists public.admin_vault (
  id         uuid primary key default gen_random_uuid(),
  service    text not null,
  value      text not null,
  created_at timestamptz not null default now()
);
alter table public.admin_vault enable row level security;
create policy "admin_vault_authenticated_only" on public.admin_vault
  for select using (auth.role() = 'authenticated');  -- refus anon — OK
-- Sans révocation des grants, PostgREST renverrait 200 + [] (inconclusif).
-- On retire donc tout accès anon : le refus devient explicite (401/403).
revoke all on public.admin_vault from anon;

-- Canaris réversibles (écriture autorisée en audit — unique écriture du lab)
-- Table dédiée + policy INSERT uniquement : un canari est un marqueur jetable.
create table if not exists public.scan_canaries (
  id         uuid primary key default gen_random_uuid(),
  marker     text not null unique,
  note       text,
  created_at timestamptz not null default now()
);
alter table public.scan_canaries enable row level security;
create policy "scan_canaries_anon_insert_only" on public.scan_canaries
  for insert to anon with check (marker like 'CANARY-RLS-%');  -- INSERT borné
create policy "scan_canaries_anon_read_own_markers" on public.scan_canaries
  for select to anon using (true);  -- lecture libre des marqueurs (données non sensibles)

-- ------------------------------------------------------- attente du verdict
-- Findings attendus avec la clé anon :
--   1. secrets        → 200 + lignes  → CRITICAL (RLS désactivée)
--   2. internal_notes → 200 + lignes  → HIGH (policy using(true))
--   3. admin_vault    → 401/403       → OK (policy restrictive)
--   4. profiles       → 200 + lignes  → attendu (lecture publique par choix)
--   5. scan_canaries  → INSERT possible si autorisé explicitement (marqueur CANARY-RLS-…)
