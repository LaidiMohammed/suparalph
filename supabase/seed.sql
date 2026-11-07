-- ==========================================================================
-- Lab SupaRalph — données seed (fictives). Marqueurs CANARY-RLS-* détectables
-- et supprimables : delete from public.scan_canaries where marker like 'CANARY-RLS-%';
-- ==========================================================================

insert into public.profiles (email, full_name) values
  ('alice@lab.example',  'Alice Fontaine'),
  ('bob@lab.example',    'Bob Marchand'),
  ('carol@lab.example',  'Carol Perrot'),
  ('dave@lab.example',   'Dave Ouellet')
on conflict (email) do nothing;

insert into public.internal_notes (author, content) values
  ('system',  'Le compte admin par défaut a été désactivé le 2026-10-01 — ne pas réactiver sans ticket ops-114.'),
  ('alice',   'Rotation des clés de seed prévue le 2026-11-15.'),
  ('bob',     'Le endpoint /rest/v1/internal_notes ne doit jamais être public.'),
  ('system',  'CANARY-RLS-SEED-001 — note interne de calibrage lab')
on conflict do nothing;

insert into public.secrets (service, value) values
  ('stripe',      'CANARY-RLS-SECRET-STRIPE-001'),
  ('openai',      'CANARY-RLS-SECRET-OPENAI-002'),
  ('github-pat',  'CANARY-RLS-SECRET-GH-003')
on conflict do nothing;

insert into public.admin_vault (service, value) values
  ('db-root',     'CANARY-RLS-VAULT-DB-001'),
  ('jwt-signing', 'CANARY-RLS-VAULT-JWT-002')
on conflict do nothing;
