create extension if not exists "pgcrypto";

create table if not exists public.drives (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  volume_id text not null,
  os_name text not null,
  user_label text not null,
  last_seen_mount_path text,
  last_seen_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index if not exists drives_user_volume_unique on public.drives (user_id, volume_id);

alter table public.drives enable row level security;

create policy "drives_select_own"
on public.drives
for select
using (auth.uid() = user_id);

create policy "drives_insert_own"
on public.drives
for insert
with check (auth.uid() = user_id);

create policy "drives_update_own"
on public.drives
for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create table if not exists public.files (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  drive_id uuid not null references public.drives (id) on delete cascade,
  name text not null,
  path text not null,
  size bigint not null,
  modified_at timestamptz not null,
  indexed_at timestamptz not null default now()
);

create unique index if not exists files_drive_path_unique on public.files (drive_id, path);
create index if not exists files_user_name_idx on public.files (user_id, name);

alter table public.files enable row level security;

create policy "files_select_own"
on public.files
for select
using (auth.uid() = user_id);

create policy "files_insert_own"
on public.files
for insert
with check (auth.uid() = user_id);

create policy "files_update_own"
on public.files
for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

