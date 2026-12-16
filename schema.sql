create extension if not exists pgcrypto;

create table if not exists public.game_rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  title text not null default 'Тарих пен география тоғысқанда',
  host_user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'waiting' check (status in ('waiting','running','finished')),
  created_at timestamptz not null default now()
);

create table if not exists public.room_teams (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.game_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  team_name text not null check (char_length(team_name) between 2 and 48),
  score integer not null default 0 check (score >= 0),
  joined_at timestamptz not null default now(),
  unique(room_id, user_id),
  unique(room_id, team_name)
);

alter table public.game_rooms enable row level security;
alter table public.room_teams enable row level security;
revoke all on public.game_rooms from anon, authenticated;
revoke all on public.room_teams from anon, authenticated;
grant select on public.game_rooms, public.room_teams to authenticated;

drop policy if exists "room participants can read room" on public.game_rooms;
create policy "room participants can read room" on public.game_rooms for select to authenticated
using (host_user_id = auth.uid() or exists (
  select 1 from public.room_teams t where t.room_id = game_rooms.id and t.user_id = auth.uid()
));

drop policy if exists "room participants can read teams" on public.room_teams;
create policy "room participants can read teams" on public.room_teams for select to authenticated
using (user_id = auth.uid() or exists (
  select 1 from public.game_rooms r where r.id = room_teams.room_id and r.host_user_id = auth.uid()
));

create or replace function public.create_game_room(p_title text default 'Тарих пен география тоғысқанда')
returns public.game_rooms language plpgsql security definer set search_path = public, extensions as $$
declare v_room public.game_rooms;
declare v_code text;
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  loop
    v_code := upper(substr(encode(gen_random_bytes(5), 'hex'), 1, 6));
    exit when not exists (select 1 from public.game_rooms where code = v_code);
  end loop;
  insert into public.game_rooms(code, title, host_user_id)
  values (v_code, coalesce(nullif(trim(p_title),''),'Тарих пен география тоғысқанда'), auth.uid())
  returning * into v_room;
  return v_room;
end; $$;

create or replace function public.join_game_room(p_code text, p_team_name text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_room public.game_rooms;
declare v_team public.room_teams;
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  select * into v_room from public.game_rooms where code = upper(trim(p_code)) and status <> 'finished';
  if not found then raise exception 'ROOM_NOT_FOUND'; end if;
  insert into public.room_teams(room_id, user_id, team_name)
  values (v_room.id, auth.uid(), trim(p_team_name))
  on conflict (room_id, user_id) do update set team_name = excluded.team_name
  returning * into v_team;
  return jsonb_build_object('room', to_jsonb(v_room), 'team', to_jsonb(v_team));
end; $$;

create or replace function public.change_room_team_score(p_team_id uuid, p_delta integer)
returns public.room_teams language plpgsql security definer set search_path = public as $$
declare v_team public.room_teams;
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  update public.room_teams t
  set score = greatest(0, t.score + greatest(-1000, least(1000, p_delta)))
  where t.id = p_team_id and exists (
    select 1 from public.game_rooms r where r.id = t.room_id and r.host_user_id = auth.uid()
  ) returning * into v_team;
  if not found then raise exception 'HOST_ONLY_OR_TEAM_NOT_FOUND'; end if;
  return v_team;
end; $$;

grant execute on function public.create_game_room(text) to authenticated;
grant execute on function public.join_game_room(text,text) to authenticated;
grant execute on function public.change_room_team_score(uuid,integer) to authenticated;

do $$ begin
  alter publication supabase_realtime add table public.room_teams;
exception when duplicate_object then null; when undefined_object then null;
end $$;
