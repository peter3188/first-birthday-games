-- 로컬 PostgreSQL 에서 Supabase 와 같은 조건을 흉내 내는 준비 스크립트 (테스트 전용, Supabase 에서는 실행하지 마세요)
--   auth.users · auth.uid() · anon / authenticated 역할 · Supabase 기본 권한
create schema auth;
create table auth.users (id uuid primary key, email text, is_anonymous boolean not null default false);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
-- 역할은 서버 전체에 남으므로, 이미 있으면 건너뜀 (테스트를 여러 번 돌릴 수 있게)
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
end $$;
grant usage on schema public, auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
-- 실제 프로젝트(2026-12)와 같게: 새 표에 anon/authenticated 권한을 자동으로 주지 않아요.
-- 표 권한은 migrations/0003_api_grants.sql 이 직접 줘요. 함수 실행 권한은 Postgres 기본(PUBLIC)대로.
