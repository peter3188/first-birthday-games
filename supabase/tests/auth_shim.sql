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
-- Supabase 는 public 스키마의 표·뷰·함수에 anon/authenticated 권한을 기본으로 줍니다 (실제 제한은 RLS 가 담당)
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on sequences to anon, authenticated;
alter default privileges in schema public grant execute on functions to anon, authenticated;
