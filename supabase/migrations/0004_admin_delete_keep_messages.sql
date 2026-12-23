-- =====================================================================
-- 지우기는 관리자만, 한마디는 지우지 않고 숨기기만
--   1) 기록(scores): 관리자가 지우면 그 사람·게임의 최고 기록(best)을 남은 기록으로 다시 계산
--   2) 한마디(messages): 누구도 완전히 지울 수 없음. 관리자가 숨기기/다시 보이기만 가능
--      하객 계정이 지워져도 한마디는 남도록 닉네임·태그를 함께 보관하고 연결만 끊음
-- 하객은 여전히 아무것도 지울 수 없어요 (0001·0003 그대로).
-- =====================================================================

-- ---------- 1) 기록 지우기 → 최고 기록 다시 계산 ----------
create or replace function public.recompute_best() returns trigger
language plpgsql security definer set search_path = public as $$
declare top public.scores%rowtype;
begin
  -- 지운 기록이 최고 기록이었으면 best 줄은 외래 키(cascade)로 이미 사라진 상태
  if exists (select 1 from public.best where pid = old.pid and game = old.game) then
    return null;
  end if;
  select * into top from public.scores
   where pid = old.pid and game = old.game
   order by score desc, created_at asc limit 1;
  if found then
    insert into public.best (pid, game, score, score_id, achieved_at)
    values (top.pid, top.game, top.score, top.id, top.created_at)
    on conflict (pid, game) do nothing;
  end if;
  return null;
end $$;
revoke all on function public.recompute_best() from public;
-- 이름이 RI_ 로 시작하는 외래 키 트리거보다 뒤에 실행됨 (같은 AFTER 트리거는 이름순)
create trigger scores_recompute_best after delete on public.scores
  for each row execute function public.recompute_best();

-- ---------- 2) 한마디는 지우지 않음 ----------
alter table public.messages
  add column nick   text    not null default '',
  add column tag    text    not null default '',
  add column hidden boolean not null default false;

-- 쓸 때의 닉네임·태그를 함께 보관 (하객 계정이 지워져도 누가 남겼는지 보이도록)
create or replace function public.messages_snapshot() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  select p.nick, p.tag into new.nick, new.tag from public.players p where p.pid = new.pid;
  new.nick := coalesce(new.nick, ''); new.tag := coalesce(new.tag, '');
  new.hidden := false;
  return new;
end $$;
revoke all on function public.messages_snapshot() from public;
create trigger messages_snapshot before insert on public.messages
  for each row execute function public.messages_snapshot();
update public.messages m set nick = p.nick, tag = p.tag from public.players p where p.pid = m.pid and m.nick = '';

-- 하객 계정이 지워지면 연결만 끊고 한마디는 남김
alter table public.messages alter column pid drop not null;
alter table public.messages drop constraint messages_pid_fkey;
alter table public.messages add constraint messages_pid_fkey
  foreign key (pid) references public.players(pid) on delete set null;

-- 관리자도 완전 삭제는 불가 → 숨기기(hidden)만 바꿀 수 있음
drop policy if exists messages_admin_delete on public.messages;
revoke delete on public.messages from authenticated;
create policy messages_admin_hide on public.messages for update
  using (public.is_admin()) with check (public.is_admin());
grant update (hidden) on public.messages to authenticated;
