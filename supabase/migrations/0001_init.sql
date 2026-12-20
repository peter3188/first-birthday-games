-- =====================================================================
-- 유주의 첫 돌 놀이터 · Supabase 초기 스키마
-- Supabase 대시보드 > SQL Editor 에 통째로 붙여 넣고 실행하세요.
--
-- 누가 무엇을 할 수 있나
--   하객(익명 로그인)  : 자기 닉네임·기록·한마디만 쓰기. 랭킹(최고 기록)과 운영 설정은 읽기
--   로그인 안 한 사람  : 랭킹과 운영 설정만 읽기
--   관리자(admins 표)  : 전부 읽기, 운영 설정·가정 지정·시상·추첨 쓰기
-- 최고 기록(best)은 서버 트리거만 갱신해요. 하객이 직접 고칠 수 없어요.
-- =====================================================================

-- ---------- 관리자 ----------
create table public.admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  note       text not null default '',
  created_at timestamptz not null default now()
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid())
$$;

-- ---------- 하객 ----------
create table public.players (
  pid        uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  nick       text not null check (char_length(nick) between 1 and 8),
  tag        text not null check (char_length(tag) between 1 and 4),
  updated_at timestamptz not null default now()
);

-- 가족 이름은 랭킹에 공개하지 않도록 따로 보관 (본인·관리자만 읽기)
create table public.player_private (
  pid        uuid primary key default auth.uid() references public.players(pid) on delete cascade,
  household  text not null default '' check (char_length(household) <= 10),
  updated_at timestamptz not null default now()
);

-- ---------- 모든 판 기록 ----------
create table public.scores (
  id                 text primary key check (id ~ '^[A-Za-z0-9_-]{1,40}$'),
  pid                uuid not null default auth.uid() references public.players(pid) on delete cascade,
  game               text not null check (game in ('sky', 'toy')),
  score              integer not null check (score >= 0),
  max_combo          integer not null default 0 check (max_combo between 0 and 10000),
  hidden_at_play     boolean not null default false,
  hidden_code        text not null default '' check (char_length(hidden_code) <= 4),
  hidden_min_at_play integer not null default 0 check (hidden_min_at_play >= 0),
  created_at         timestamptz not null default now(),
  -- 정상 플레이로 나오기 어려운 점수는 거절 (봇 9만 판 최고점: 하늘 약 1.5만, 장난감(60초) 약 2.7만 → 3배 이상 여유)
  constraint score_cap check ((game = 'sky' and score <= 50000) or (game = 'toy' and score <= 150000))
);
create index scores_game_score_idx on public.scores (game, score desc);
create index scores_pid_idx on public.scores (pid);

-- 기록 시각은 서버 시계로만 (같은 점수면 먼저 낸 사람이 위)
create or replace function public.stamp_created_at() returns trigger
language plpgsql as $$
begin
  new.created_at := now();
  return new;
end $$;
create trigger scores_stamp before insert on public.scores
  for each row execute function public.stamp_created_at();

-- ---------- 사람·게임별 최고 기록 (서버 트리거만 갱신) ----------
create table public.best (
  pid         uuid not null references public.players(pid) on delete cascade,
  game        text not null check (game in ('sky', 'toy')),
  score       integer not null,
  score_id    text not null references public.scores(id) on delete cascade,
  achieved_at timestamptz not null,
  primary key (pid, game)
);

create or replace function public.update_best() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.best (pid, game, score, score_id, achieved_at)
  values (new.pid, new.game, new.score, new.id, new.created_at)
  on conflict (pid, game) do update
    set score = excluded.score, score_id = excluded.score_id, achieved_at = excluded.achieved_at
    where excluded.score > best.score;
  return new;
end $$;
create trigger scores_update_best after insert on public.scores
  for each row execute function public.update_best();

-- 랭킹: 최고 기록 + 닉네임 (가족 이름 없음)
create view public.leaderboard with (security_invoker = true) as
  select b.game, b.pid, p.nick, p.tag, b.score, b.score_id, b.achieved_at
  from public.best b join public.players p using (pid);

-- ---------- 유주에게 한마디 ----------
create table public.messages (
  id         text primary key check (id ~ '^[A-Za-z0-9_-]{1,40}$'),
  pid        uuid not null default auth.uid() references public.players(pid) on delete cascade,
  msg        text not null check (char_length(btrim(msg)) between 1 and 80),
  game       text not null default '' check (game in ('', 'sky', 'toy')),
  created_at timestamptz not null default now()
);
create trigger messages_stamp before insert on public.messages
  for each row execute function public.stamp_created_at();

-- ---------- 운영 (관리자) ----------
create table public.settings (
  key        text primary key,
  data       jsonb not null,
  updated_at timestamptz not null default now()
);
-- 히든 최소 점수는 아직 미확정 → 관리자 화면에서 바꿀 수 있어요
insert into public.settings (key, data) values
  ('event', '{"hiddenMinScore":10000,"awardsPerGame":3,"maxAwardsPerHousehold":1,"awardOrder":["hidden","sky","toy"]}');

create table public.households (
  pid        uuid primary key references public.players(pid) on delete cascade,
  household  text not null default '' check (char_length(household) <= 10),
  updated_at timestamptz not null default now()
);

create table public.awards (
  key        text primary key check (key ~ '^[A-Za-z0-9_:-]{1,60}$'),
  data       jsonb not null,
  updated_at timestamptz not null default now()
);

create table public.draws (
  id         text primary key check (id ~ '^[A-Za-z0-9_-]{1,40}$'),
  data       jsonb not null,
  created_at timestamptz not null default now()
);

-- =====================================================================
-- 권한 (Row Level Security)
-- =====================================================================
alter table public.admins         enable row level security;
alter table public.players        enable row level security;
alter table public.player_private enable row level security;
alter table public.scores         enable row level security;
alter table public.best           enable row level security;
alter table public.messages       enable row level security;
alter table public.settings       enable row level security;
alter table public.households     enable row level security;
alter table public.awards         enable row level security;
alter table public.draws          enable row level security;

-- 관리자 표: 자기 줄만 확인 가능, 추가·삭제는 SQL Editor 에서만
create policy admins_read on public.admins for select using (user_id = auth.uid() or public.is_admin());

-- 하객
create policy players_read   on public.players for select using (true);
create policy players_insert on public.players for insert with check (pid = auth.uid());
create policy players_update on public.players for update using (pid = auth.uid()) with check (pid = auth.uid());

create policy private_read   on public.player_private for select using (pid = auth.uid() or public.is_admin());
create policy private_insert on public.player_private for insert with check (pid = auth.uid());
create policy private_update on public.player_private for update using (pid = auth.uid()) with check (pid = auth.uid());

-- 기록: 자기 것만 쓰기(고치기·지우기 불가), 읽기는 본인·관리자
create policy scores_read   on public.scores for select using (pid = auth.uid() or public.is_admin());
create policy scores_insert on public.scores for insert with check (pid = auth.uid());
create policy scores_admin_delete on public.scores for delete using (public.is_admin());

-- 최고 기록: 누구나 읽기, 쓰기 정책 없음(트리거만)
create policy best_read on public.best for select using (true);

-- 한마디: 자기 것만 쓰기, 읽기는 본인·관리자
create policy messages_read   on public.messages for select using (pid = auth.uid() or public.is_admin());
create policy messages_insert on public.messages for insert with check (pid = auth.uid());
create policy messages_admin_delete on public.messages for delete using (public.is_admin());

-- 운영 설정: 누구나 읽기(게임이 히든 최소 점수를 알아야 함), 쓰기는 관리자
create policy settings_read  on public.settings for select using (true);
create policy settings_write on public.settings for all using (public.is_admin()) with check (public.is_admin());

-- 가정 지정 · 시상 · 추첨: 관리자만
create policy households_admin on public.households for all using (public.is_admin()) with check (public.is_admin());
create policy awards_admin     on public.awards     for all using (public.is_admin()) with check (public.is_admin());
create policy draws_admin      on public.draws      for all using (public.is_admin()) with check (public.is_admin());

-- 함수 실행 권한
revoke all on function public.update_best() from public;
revoke all on function public.stamp_created_at() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- =====================================================================
-- 관리자 지정 (관리자 계정을 만든 뒤 한 번 실행)
--   insert into public.admins (user_id, note)
--   select id, '관리자' from auth.users where email = '관리자@이메일';
-- =====================================================================
