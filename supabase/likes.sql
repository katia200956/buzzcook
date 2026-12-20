-- Buzzcook: how many people keep each recipe in "Збережене". Paste this whole file into Supabase → SQL Editor → Run.
-- The app only reads the counts and asks for +1 / -1 through the function below; it can't write the table directly.

create table if not exists public.recipe_likes (
  recipe text primary key check (char_length(recipe) between 1 and 80),
  n      integer not null default 0 check (n >= 0)
);

alter table public.recipe_likes enable row level security;

drop policy if exists "anyone can read likes" on public.recipe_likes;
create policy "anyone can read likes" on public.recipe_likes
  for select to anon, authenticated using (true);

grant select on public.recipe_likes to anon, authenticated;

-- One heart on or off: the count moves by one, never below zero. Returns the new count.
create or replace function public.bump_like(r text, d integer)
returns integer
language sql
security definer
set search_path = public
as $$
  insert into public.recipe_likes (recipe, n)
  values (r, greatest(0, sign(d)::integer))
  on conflict (recipe) do update set n = greatest(0, public.recipe_likes.n + sign(d)::integer)
  returning n;
$$;

revoke all on function public.bump_like(text, integer) from public;
grant execute on function public.bump_like(text, integer) to anon, authenticated;
