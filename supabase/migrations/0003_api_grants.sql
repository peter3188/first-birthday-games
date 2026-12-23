-- =====================================================================
-- 웹(API) 역할에 표 사용 권한 주기
-- 새 Supabase 프로젝트는 public 표에 anon·authenticated 권한을 자동으로 주지 않아요.
-- (0001 만 적용한 실제 프로젝트에서 하객 저장이 "권한 없음"으로 거절됨 → 2026-12-23 발견)
-- 여기서는 필요한 동작만 열고, 누가 어느 줄을 쓰는지는 0001 의 RLS 정책이 그대로 막아요.
-- =====================================================================

-- 로그인 안 한 사람: 랭킹·운영 설정 읽기만
grant select on public.players, public.best, public.settings, public.leaderboard to anon;

-- 로그인한 사람(하객 익명 로그인 · 관리자)
grant select on public.admins, public.players, public.player_private, public.scores, public.best,
                public.leaderboard, public.messages, public.settings, public.households,
                public.awards, public.draws to authenticated;

grant insert, update on public.players, public.player_private to authenticated;   -- 본인 줄만 (RLS)
grant insert, delete on public.scores, public.messages       to authenticated;   -- 쓰기는 본인, 지우기는 관리자 (RLS)
grant insert, update, delete on public.settings, public.households,
                               public.awards, public.draws    to authenticated;   -- 관리자만 (RLS)
-- best 와 admins 는 쓰기 권한 없음 (best 는 서버 트리거만, admins 는 SQL Editor 에서만)
