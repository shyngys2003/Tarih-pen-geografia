-- Cloud multiplayer schema: rooms, teams, questions, live state and answers.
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

create table if not exists public.game_questions (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.game_rooms(id) on delete cascade,
  stage_index integer not null default 0,
  order_index integer not null default 0,
  question_type text not null default 'Сұрақ',
  prompt text not null,
  options jsonb not null,
  correct_option integer not null check (correct_option between 0 and 7),
  explanation text not null default '',
  points integer not null default 10 check (points between 1 and 1000),
  created_at timestamptz not null default now(),
  played boolean not null default false,
  check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) between 2 and 8),
  unique(room_id, stage_index, order_index)
);

create table if not exists public.room_game_state (
  room_id uuid primary key references public.game_rooms(id) on delete cascade,
  question_id uuid references public.game_questions(id) on delete set null,
  state text not null default 'waiting' check (state in ('waiting','active','closed')),
  deadline timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists public.team_answers (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.game_rooms(id) on delete cascade,
  question_id uuid not null references public.game_questions(id) on delete cascade,
  team_id uuid not null references public.room_teams(id) on delete cascade,
  selected_option integer not null check (selected_option between 0 and 7),
  is_correct boolean not null,
  awarded_points integer not null default 0,
  submitted_at timestamptz not null default now(),
  unique(question_id, team_id)
);

alter table public.game_questions add column if not exists played boolean not null default false;

create index if not exists game_questions_room_order_idx on public.game_questions(room_id, stage_index, order_index);
create index if not exists team_answers_room_question_idx on public.team_answers(room_id, question_id);

alter table public.game_rooms enable row level security;
alter table public.room_teams enable row level security;
alter table public.game_questions enable row level security;
alter table public.room_game_state enable row level security;
alter table public.team_answers enable row level security;

revoke all on public.game_rooms, public.room_teams, public.game_questions, public.room_game_state, public.team_answers from anon, authenticated;
grant select on public.game_rooms, public.room_teams, public.game_questions, public.room_game_state, public.team_answers to authenticated;

-- SECURITY DEFINER helpers prevent recursive RLS policy evaluation.
create or replace function public.is_room_host(p_room_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists(select 1 from public.game_rooms r where r.id = p_room_id and r.host_user_id = auth.uid());
$$;

create or replace function public.is_room_participant(p_room_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select public.is_room_host(p_room_id)
    or exists(select 1 from public.room_teams t where t.room_id = p_room_id and t.user_id = auth.uid());
$$;

-- Remove stale policies from earlier schema iterations before installing the current policy set.
do $$
declare p record;
begin
  for p in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname='public'
      and tablename in ('game_rooms','room_teams','game_questions','room_game_state','team_answers')
  loop
    execute format('drop policy if exists %I on %I.%I',p.policyname,p.schemaname,p.tablename);
  end loop;
end $$;

drop policy if exists "room participants can read room" on public.game_rooms;
drop policy if exists "room participants can read teams" on public.room_teams;
drop policy if exists "host can read questions" on public.game_questions;
drop policy if exists "room participants can read game state" on public.room_game_state;
drop policy if exists "host can read answers" on public.team_answers;

create policy "room participants can read room" on public.game_rooms for select to authenticated
using (public.is_room_participant(id));
create policy "room participants can read teams" on public.room_teams for select to authenticated
using (public.is_room_participant(room_id));
create policy "host can read questions" on public.game_questions for select to authenticated
using (public.is_room_host(room_id));
create policy "room participants can read game state" on public.room_game_state for select to authenticated
using (public.is_room_participant(room_id));
create policy "host can read answers" on public.team_answers for select to authenticated
using (public.is_room_host(room_id));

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
  insert into public.room_game_state(room_id) values (v_room.id);
  return v_room;
end; $$;

create or replace function public.join_game_room(p_code text, p_team_name text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_room public.game_rooms;
declare v_team public.room_teams;
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  if char_length(trim(coalesce(p_team_name,''))) not between 2 and 48 then raise exception 'INVALID_TEAM_NAME'; end if;
  select * into v_room from public.game_rooms where code = upper(trim(p_code)) and status <> 'finished';
  if not found then raise exception 'ROOM_NOT_FOUND'; end if;
  insert into public.room_teams(room_id, user_id, team_name)
  values (v_room.id, auth.uid(), trim(p_team_name))
  on conflict (room_id, user_id) do update set team_name = excluded.team_name
  returning * into v_team;
  return jsonb_build_object('room', to_jsonb(v_room), 'team', to_jsonb(v_team));
end; $$;

create or replace function public.publish_room_question(
  p_room_id uuid, p_stage_index integer, p_order_index integer, p_question_type text,
  p_prompt text, p_options jsonb, p_correct_option integer, p_explanation text, p_points integer, p_duration_seconds integer
) returns jsonb language plpgsql security definer set search_path = public as $$
declare v_question public.game_questions;
begin
  if not public.is_room_host(p_room_id) then raise exception 'HOST_ONLY'; end if;
  if trim(coalesce(p_prompt,'')) = '' or jsonb_typeof(p_options) <> 'array'
    or jsonb_array_length(p_options) not between 2 and 8
    or p_correct_option < 0 or p_correct_option >= jsonb_array_length(p_options)
    or p_duration_seconds not between 5 and 600 or p_points not between 1 and 1000 then
    raise exception 'INVALID_QUESTION';
  end if;
  insert into public.game_questions(room_id,stage_index,order_index,question_type,prompt,options,correct_option,explanation,points)
  values(p_room_id,p_stage_index,p_order_index,coalesce(nullif(trim(p_question_type),''),'Сұрақ'),trim(p_prompt),p_options,p_correct_option,coalesce(p_explanation,''),p_points)
  on conflict(room_id,stage_index,order_index) do update set
    question_type=excluded.question_type,prompt=excluded.prompt,options=excluded.options,
    correct_option=excluded.correct_option,explanation=excluded.explanation,points=excluded.points
  returning * into v_question;
  if v_question.played then raise exception 'QUESTION_ALREADY_PLAYED'; end if;
  update public.room_game_state set question_id=v_question.id,state='active',
    deadline=now()+make_interval(secs=>p_duration_seconds),updated_at=now() where room_id=p_room_id;
  update public.game_rooms set status='running' where id=p_room_id;
  return jsonb_build_object('question_id',v_question.id,'state','active','deadline',now()+make_interval(secs=>p_duration_seconds));
end; $$;

create or replace function public.get_live_room_question(p_room_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_state public.room_game_state;
declare v_question public.game_questions;
begin
  if not public.is_room_participant(p_room_id) then raise exception 'ROOM_ACCESS_DENIED'; end if;
  select * into v_state from public.room_game_state where room_id=p_room_id;
  if v_state.question_id is null then return jsonb_build_object('state',coalesce(v_state.state,'waiting')); end if;
  select * into v_question from public.game_questions where id=v_state.question_id;
  return jsonb_build_object(
    'state',v_state.state,'deadline',v_state.deadline,
    'question',jsonb_build_object('id',v_question.id,'stage_index',v_question.stage_index,
      'order_index',v_question.order_index,'question_type',v_question.question_type,
      'prompt',v_question.prompt,'options',v_question.options,'points',v_question.points)
  );
end; $$;

create or replace function public.submit_room_answer(p_room_id uuid,p_selected_option integer)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_state public.room_game_state;
declare v_question public.game_questions;
declare v_team public.room_teams;
begin
  select * into v_team from public.room_teams where room_id=p_room_id and user_id=auth.uid();
  if not found then raise exception 'TEAM_NOT_IN_ROOM'; end if;
  select * into v_state from public.room_game_state where room_id=p_room_id;
  if not found or v_state.state <> 'active' or v_state.deadline < now() then raise exception 'QUESTION_CLOSED'; end if;
  select * into v_question from public.game_questions where id=v_state.question_id;
  if p_selected_option < 0 or p_selected_option >= jsonb_array_length(v_question.options) then raise exception 'INVALID_OPTION'; end if;
  insert into public.team_answers(room_id,question_id,team_id,selected_option,is_correct,awarded_points)
  values(p_room_id,v_question.id,v_team.id,p_selected_option,p_selected_option=v_question.correct_option,
    case when p_selected_option=v_question.correct_option then v_question.points else 0 end)
  on conflict(question_id,team_id) do nothing;
  if not found then raise exception 'ANSWER_ALREADY_SUBMITTED'; end if;
  return jsonb_build_object('accepted',true,'message','Жауабыңыз қабылданды.');
end; $$;


create or replace function public.get_my_room_answer(p_room_id uuid,p_question_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_team_id uuid;
begin
  select id into v_team_id from public.room_teams where room_id=p_room_id and user_id=auth.uid();
  if v_team_id is null then raise exception 'TEAM_NOT_IN_ROOM'; end if;
  return jsonb_build_object('submitted',exists(select 1 from public.team_answers where room_id=p_room_id and question_id=p_question_id and team_id=v_team_id));
end; $$;

create or replace function public.finish_room_question(p_room_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_question_id uuid;
declare v_correct integer;
declare v_total integer;
declare v_state text;
begin
  if not public.is_room_host(p_room_id) then raise exception 'HOST_ONLY'; end if;
  select question_id,state into v_question_id,v_state from public.room_game_state where room_id=p_room_id for update;
  if v_question_id is null or v_state <> 'active' then raise exception 'NO_ACTIVE_QUESTION'; end if;
  update public.room_game_state set state='closed',deadline=null,updated_at=now() where room_id=p_room_id;
  update public.game_questions set played=true where id=v_question_id;
  update public.room_teams t set score=t.score+a.awarded_points
  from (select team_id,sum(awarded_points)::integer awarded_points from public.team_answers
        where question_id=v_question_id group by team_id) a
  where t.id=a.team_id;
  select count(*) filter(where is_correct),count(*) into v_correct,v_total
    from public.team_answers where question_id=v_question_id;
  return jsonb_build_object('state','closed','responses',v_total,'correct',v_correct);
end; $$;

create or replace function public.change_room_team_score(p_team_id uuid, p_delta integer)
returns public.room_teams language plpgsql security definer set search_path = public as $$
declare v_team public.room_teams;
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  update public.room_teams t set score=greatest(0,t.score+greatest(-1000,least(1000,p_delta)))
  where t.id=p_team_id and public.is_room_host(t.room_id) returning * into v_team;
  if not found then raise exception 'HOST_ONLY_OR_TEAM_NOT_FOUND'; end if;
  return v_team;
end; $$;

revoke all on function public.is_room_host(uuid) from public, anon;
revoke all on function public.is_room_participant(uuid) from public, anon;
grant execute on function public.is_room_host(uuid) to authenticated;
grant execute on function public.is_room_participant(uuid) to authenticated;

revoke all on function public.create_game_room(text) from public, anon;
revoke all on function public.join_game_room(text,text) from public, anon;
revoke all on function public.publish_room_question(uuid,integer,integer,text,text,jsonb,integer,text,integer,integer) from public, anon;
revoke all on function public.get_live_room_question(uuid) from public, anon;
revoke all on function public.submit_room_answer(uuid,integer) from public, anon;
revoke all on function public.get_my_room_answer(uuid,uuid) from public, anon;
revoke all on function public.finish_room_question(uuid) from public, anon;
revoke all on function public.change_room_team_score(uuid,integer) from public, anon;

grant execute on function public.create_game_room(text) to authenticated;
grant execute on function public.join_game_room(text,text) to authenticated;
grant execute on function public.publish_room_question(uuid,integer,integer,text,text,jsonb,integer,text,integer,integer) to authenticated;
grant execute on function public.get_live_room_question(uuid) to authenticated;
grant execute on function public.submit_room_answer(uuid,integer) to authenticated;
grant execute on function public.get_my_room_answer(uuid,uuid) to authenticated;
grant execute on function public.finish_room_question(uuid) to authenticated;
grant execute on function public.change_room_team_score(uuid,integer) to authenticated;

do $$ begin
  alter publication supabase_realtime add table public.room_teams;
exception when duplicate_object then null; when undefined_object then null;
end $$;
do $$ begin
  alter publication supabase_realtime add table public.room_game_state;
exception when duplicate_object then null; when undefined_object then null;
end $$;
do $$ begin
  alter publication supabase_realtime add table public.team_answers;
exception when duplicate_object then null; when undefined_object then null;
end $$;
