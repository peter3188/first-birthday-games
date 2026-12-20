-- =====================================================================
-- Supabase 보안·성능 점검(advisors) 지적 보완
--   1) stamp_created_at: 검색 경로(search_path) 고정
--   2) 외래 키 색인 2개 추가 (best.score_id, messages.pid)
-- is_admin() 을 누구나 호출할 수 있다는 경고는 의도된 것이에요.
-- (호출한 사람 자신이 관리자인지 true/false 만 알려 줌)
-- =====================================================================

alter function public.stamp_created_at() set search_path = public;

create index if not exists best_score_id_idx on public.best (score_id);
create index if not exists messages_pid_idx  on public.messages (pid);
