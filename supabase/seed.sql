-- ==========================================================================
-- Lab SupaRalph - donnees seed (fictives). Marqueurs CANARY-RLS-* detectables
-- et supprimables : delete from public.scan_canaries where marker like 'CANARY-RLS-%';
-- ==========================================================================

insert into public.profiles (email, full_name) values
  ('alice@lab.example',  'Alice Fontaine'),
  ('bob@lab.example',    'Bob Marchand'),
  ('carol@lab.example',  'Carol Perrot'),
  ('dave@lab.example',   'Dave Ouellet')
on conflict (email) do nothing;

insert into public.internal_notes (author, content) values
  ('system',  'Le compte admin par defaut a ete desactive le 2026-10-01 - ne pas reactiver sans ticket ops-114.'),
  ('alice',   'Rotation des cles de seed prevue le 2026-11-15.'),
  ('bob',     'Le endpoint /rest/v1/internal_notes ne doit jamais etre public.'),
  ('system',  'CANARY-RLS-SEED-001 - note interne de calibrage lab')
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
