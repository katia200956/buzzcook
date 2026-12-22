-- Menu photos sent by people from the map (button «Додати фото меню» on a place card).
-- Run once in Supabase: SQL Editor, paste, Run. The app can only ADD photos and rows; it can never
-- read, change or delete them, so nothing shows on the map until we look at a photo ourselves.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('menus', 'menus', false, 4194304, array['image/jpeg'])
on conflict (id) do nothing;

drop policy if exists "menus: anyone can add a photo" on storage.objects;
create policy "menus: anyone can add a photo" on storage.objects
  for insert to anon, authenticated with check (bucket_id = 'menus');

create table if not exists public.menu_photos (
  id bigint generated always as identity primary key,
  place_id text not null check (char_length(place_id) <= 80),
  place_name text not null check (char_length(place_name) <= 200),
  photo text not null check (char_length(photo) <= 200),
  created_at timestamptz not null default now()
);
alter table public.menu_photos enable row level security;
drop policy if exists "menu_photos: anyone can add" on public.menu_photos;
create policy "menu_photos: anyone can add" on public.menu_photos
  for insert to anon, authenticated with check (true);

-- What bills taught us: a dish we did not have on a place's menu, or a price that changed
-- (the person photographed a bill in «Я тут їм»). Add-only, like the photos; we check before the shared menu changes.
create table if not exists public.menu_fixes (
  id bigint generated always as identity primary key,
  place_id text not null check (char_length(place_id) <= 80),
  place_name text not null check (char_length(place_name) <= 200),
  dish text not null check (char_length(dish) between 1 and 200),
  price integer not null check (price between 1 and 100000),
  was integer,
  created_at timestamptz not null default now()
);
alter table public.menu_fixes enable row level security;
drop policy if exists "menu_fixes: anyone can add" on public.menu_fixes;
create policy "menu_fixes: anyone can add" on public.menu_fixes
  for insert to anon, authenticated with check (true);
