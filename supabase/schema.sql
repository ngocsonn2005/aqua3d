-- Supabase Schema + RLS + Role Grants for Aquarium Pro 3D

create table if not exists public.user_tanks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  slot smallint not null check (slot between 1 and 3),
  title text not null default 'Hồ cá 3D',
  payload jsonb not null,
  updated_at timestamptz not null default now(),
  unique (user_id, slot)
);

alter table public.user_tanks enable row level security;

drop policy if exists "Users manage own tanks" on public.user_tanks;
create policy "Users manage own tanks"
on public.user_tanks for all to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create table if not exists public.public_gallery (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  author_name text not null default 'Aquascaper',
  title text not null,
  preset text default 'natural',
  eco_score smallint default 95,
  fish_count smallint default 0,
  payload jsonb not null,
  likes integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.public_gallery enable row level security;

drop policy if exists "Gallery readable by everyone" on public.public_gallery;
create policy "Gallery readable by everyone"
on public.public_gallery for select to anon, authenticated
using (true);

drop policy if exists "Authenticated users publish gallery" on public.public_gallery;
create policy "Authenticated users publish gallery"
on public.public_gallery for insert to authenticated
with check (auth.uid() = user_id);

drop policy if exists "Authors delete own gallery" on public.public_gallery;
create policy "Authors delete own gallery"
on public.public_gallery for delete to authenticated
using (auth.uid() = user_id);

create or replace function public.increment_gallery_like(row_id uuid)
returns integer
language plpgsql
security definer
as $$
declare new_likes integer;
begin
  update public.public_gallery
  set likes = likes + 1
  where id = row_id
  returning likes into new_likes;
  return coalesce(new_likes, 0);
end;
$$;

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.user_tanks to authenticated;
grant select on public.public_gallery to anon, authenticated;
grant insert, delete on public.public_gallery to authenticated;
grant execute on function public.increment_gallery_like(uuid) to anon, authenticated;
