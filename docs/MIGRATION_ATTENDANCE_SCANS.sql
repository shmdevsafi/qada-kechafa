-- Passages de badge horodatés, sans séance.
-- À exécuter une fois dans Supabase (SQL Editor). Le serveur écrit avec la
-- clé service_role, donc aucune politique n'est ouverte aux clients anon/authenticated.

create table if not exists public.attendance_scans (
  id uuid primary key default gen_random_uuid(),
  client_op_id uuid not null unique,
  member_id text not null,
  scanned_at timestamptz not null,
  received_at timestamptz not null default now(),
  scanned_by_chef_id text,
  device_id text,
  auth_mode text not null default 'unknown'
);

create index if not exists attendance_scans_scanned_at_idx
  on public.attendance_scans (scanned_at);

create index if not exists attendance_scans_member_scanned_idx
  on public.attendance_scans (member_id, scanned_at);

alter table public.attendance_scans enable row level security;
