"""Supabase 스키마·권한(RLS) 테스트 — 로컬 PostgreSQL 16 에서 실행.

준비: PostgreSQL 이 소켓 PGHOST(기본 /tmp/pgsock)로 떠 있고 postgres 슈퍼유저로 접속 가능해야 해요.
실행: python3 supabase/tests/rls_test.py
매번 yuju_rls_test 데이터베이스를 새로 만들어 supabase/migrations 의 SQL 을 차례로 모두 적용한 뒤 시나리오를 검사해요.
"""
import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
HOST = os.environ.get("PGHOST", "/tmp/pgsock")
DB = "yuju_rls_test"
A = "11111111-1111-1111-1111-111111111111"   # 하객 A
B = "22222222-2222-2222-2222-222222222222"   # 하객 B
ADM = "99999999-9999-9999-9999-999999999999"  # 관리자
results = []


def psql(sql, db=DB, role=None, uid=None):
    pre = ""
    if role:
        pre += f"set role {role};"
    if uid:
        pre += f"set request.jwt.claim.sub = '{uid}';"
    p = subprocess.run(["psql", "-h", HOST, "-U", "postgres", "-d", db, "-v", "ON_ERROR_STOP=1",
                        "-qAtX", "-c", pre + sql], capture_output=True, text=True)
    return p.returncode == 0, (p.stdout.strip() if p.returncode == 0 else p.stderr.strip())


def report():
    for st, n, info in results:
        print(f"{st}  {n}" + (f"  ({info})" if info and st == "FAIL" else ""))
    f = sum(r[0] == "FAIL" for r in results)
    print(f"\n통과 {len(results) - f} / 실패 {f}")
    sys.exit(1 if f or not results else 0)


def check(name, cond, info=""):
    results.append(("PASS" if cond else "FAIL", name, info))


def guest(sql, uid):
    return psql(sql, role="authenticated", uid=uid)


def main():
    psql(f"drop database if exists {DB}", db="postgres")
    ok, out = psql(f"create database {DB}", db="postgres")
    assert ok, out
    for f in ["supabase/tests/auth_shim.sql"] + sorted(str(x.relative_to(ROOT)) for x in (ROOT / "supabase/migrations").glob("*.sql")):
        p = subprocess.run(["psql", "-h", HOST, "-U", "postgres", "-d", DB, "-v", "ON_ERROR_STOP=1", "-q", "-f", str(ROOT / f)],
                           capture_output=True, text=True)
        check(f"SQL 적용: {f}", p.returncode == 0, p.stderr.strip()[:300])
        if p.returncode:
            report()  # 준비 단계 실패도 반드시 실패로 보고

    psql(f"insert into auth.users(id,email,is_anonymous) values ('{A}',null,true),('{B}',null,true),('{ADM}','admin@example.com',false);"
         f"insert into public.admins(user_id,note) values ('{ADM}','test');")

    # 하객 등록
    ok, _ = guest(f"insert into players(nick,tag) values ('이모','1111')", A)
    check("하객 A: 자기 닉네임 등록", ok)
    ok, _ = guest(f"insert into players(pid,nick,tag) values ('{B}','사칭','2222')", A)
    check("하객 A: 다른 사람(B) 이름으로 등록 불가", not ok)
    guest("insert into players(nick,tag) values ('삼촌','2222')", B)
    ok, _ = guest("insert into player_private(household) values ('김민수네')", A)
    check("하객 A: 가족 이름 저장", ok)

    # 기록과 최고 기록
    ok, out = guest("insert into scores(id,game,score,max_combo) values ('s1','sky',5000,3)", A)
    check("하객 A: 자기 기록 등록", ok, out)
    guest("insert into scores(id,game,score) values ('s2','sky',3000)", A)
    ok, best = psql(f"select score||':'||score_id from best where pid='{A}' and game='sky'")
    check("최고 기록: 낮은 점수(3,000)는 최고 기록(5,000)을 덮지 않음", best == "5000:s1", best)
    guest("insert into scores(id,game,score) values ('s3','sky',9000)", A)
    ok, best = psql(f"select score||':'||score_id from best where pid='{A}' and game='sky'")
    check("최고 기록: 더 높은 점수(9,000)로 자동 갱신", best == "9000:s3", best)
    ok, out = guest("insert into scores(id,game,score) values ('s3','sky',9000) on conflict (id) do nothing", A)
    ok2, n = psql(f"select count(*) from scores where pid='{A}'")
    check("중복: 같은 기록 id 를 다시 보내도 1건 (재전송 안전)", ok and n == "3", f"{out} / {n}건")
    ok, _ = guest(f"insert into scores(id,pid,game,score) values ('x1','{B}','sky',100)", A)
    check("하객 A: B 이름으로 기록 등록 불가", not ok)
    caps = [guest(q, A)[0] for q in ["insert into scores(id,game,score) values ('c1','sky',50001)",
                                     "insert into scores(id,game,score) values ('c2','toy',150001)",
                                     "insert into scores(id,game,score) values ('c3','sky',-1)",
                                     "insert into scores(id,game,score) values ('c4','golf',10)",
                                     "insert into scores(id,game,score) values ('bad id!','sky',10)"]]
    check("점수 상한·음수·없는 게임·잘못된 id 거절", not any(caps), str(caps))
    guest("insert into scores(id,game,score,created_at) values ('t1','toy',777,'2000-01-01')", A)
    ok, y = psql("select extract(year from created_at) from scores where id='t1'")
    check("기록 시각은 서버 시계로 (2000년으로 위조 불가)", y not in ("2000", ""), y)
    guest("update scores set score=99999 where id='s1'", A)
    guest("delete from scores where id='s1'", A)
    ok, s1 = psql("select score from scores where id='s1'")
    check("하객: 이미 낸 기록 고치기·지우기 불가", s1 == "5000", s1)
    ok, _ = guest(f"insert into best(pid,game,score,score_id,achieved_at) values ('{A}','toy',99999,'s1',now())", A)
    check("하객: 최고 기록 표에 직접 쓰기 불가", not ok)

    # 읽기 권한
    ok, rows = psql("select count(*) from leaderboard", role="anon")
    check("로그인 안 한 사람: 랭킹 읽기 가능", ok and int(rows) >= 1, rows)
    ok, cols = psql("select string_agg(column_name,',' order by ordinal_position) from information_schema.columns where table_name='leaderboard'")
    check("랭킹에 가족 이름 없음", "household" not in cols, cols)
    ok, _ = psql("insert into scores(id,game,score) values ('anon1','sky',10)", role="anon")
    check("로그인 안 한 사람: 기록 등록 불가", not ok)
    ok, n = guest("select count(*) from scores", B)
    check("하객 B: A 의 개별 기록은 안 보임", n == "0", n)
    ok, n = guest("select count(*) from player_private", B)
    check("하객 B: A 의 가족 이름 안 보임", n == "0", n)
    ok, n = guest("select count(*) from scores", ADM)
    check("관리자: 모든 기록 보임", n == "4", n)
    ok, n = guest("select count(*) from player_private", ADM)
    check("관리자: 가족 이름 보임", n == "1", n)

    # 한마디
    ok, _ = guest("insert into messages(id,msg,game) values ('m1','유주야 축하해','sky')", A)
    check("하객 A: 한마디 남기기", ok)
    ok, _ = guest("insert into messages(id,msg) values ('m2','   ')", A)
    check("빈 한마디 거절", not ok)
    ok, n = guest("select count(*) from messages", B)
    check("하객 B: 남의 한마디 안 보임", n == "0", n)
    ok, n = guest("select count(*) from messages", ADM)
    check("관리자: 한마디 모아 보기", n == "1", n)

    # 지우기는 관리자만 · 한마디는 숨기기만 (0004)
    ok, _ = guest("delete from messages where id='m1'", A)
    ok2, n = psql("select count(*) from messages where id='m1'")
    check("하객: 자기 한마디도 지우기 불가", n == "1", n)
    ok, out = guest("delete from messages where id='m1'", ADM)
    ok2, n = psql("select count(*) from messages where id='m1'")
    check("관리자: 한마디 완전 삭제 불가", n == "1", f"{out} / {n}")
    ok, nt = psql("select nick||'#'||tag from messages where id='m1'")
    check("한마디에 쓸 때의 닉네임·태그 보관", nt == "이모#1111", nt)
    guest("update messages set hidden=true where id='m1'", A)
    ok, h = psql("select hidden from messages where id='m1'")
    check("하객: 한마디 숨기기 불가", h == "f", h)
    ok, out = guest("update messages set msg='바꿈' where id='m1'", ADM)
    ok2, m = psql("select msg from messages where id='m1'")
    check("관리자: 한마디 내용 고치기 불가", m == "유주야 축하해", f"{out} / {m}")
    ok, out = guest("update messages set hidden=true where id='m1'", ADM)
    ok2, h = psql("select hidden from messages where id='m1'")
    check("관리자: 한마디 숨기기", ok and h == "t", f"{out} / {h}")
    guest("update messages set hidden=false where id='m1'", ADM)
    ok, h = psql("select hidden from messages where id='m1'")
    check("관리자: 숨긴 한마디 다시 보이기", h == "f", h)

    # 관리자 기록 지우기 → 최고 기록 다시 계산 (A: sky 5000·3000·9000, toy 777)
    ok, out = guest("delete from scores where id='s3'", ADM)
    ok2, best = psql(f"select score||':'||score_id from best where pid='{A}' and game='sky'")
    check("관리자: 최고 기록(9,000)을 지우면 다음 최고(5,000)로 자동 정리", ok and best == "5000:s1", f"{out} / {best}")
    guest("delete from scores where id='s2'", ADM)
    ok, best = psql(f"select score||':'||score_id from best where pid='{A}' and game='sky'")
    check("관리자: 최고 기록이 아닌 기록을 지워도 최고 기록 유지", best == "5000:s1", best)
    guest("insert into scores(id,game,score) values ('s3','sky',9000)", A)

    # 하객 계정이 지워져도 한마디는 남음 (테스트 하객 C)
    C = "00000000-0000-0000-0000-00000000000c"
    psql(f"insert into auth.users(id,email,is_anonymous) values ('{C}',null,true)")
    guest("insert into players(nick,tag) values ('테스트','CCCC')", C)
    guest("insert into scores(id,game,score) values ('sc','toy',100)", C)
    guest("insert into messages(id,msg) values ('mc','테스트 한마디')", C)
    psql(f"delete from auth.users where id='{C}'")
    ok, r = psql("select coalesce(pid::text,'null')||'|'||nick||'#'||tag||'|'||msg from messages where id='mc'")
    ok2, n = psql("select count(*) from scores where id='sc'")
    check("하객 계정을 지우면 기록은 사라지고 한마디는 닉네임과 함께 남음", r == "null|테스트#CCCC|테스트 한마디" and n == "0", f"{r} / 기록 {n}")
    ok, n = guest("select count(*) from messages", ADM)
    check("관리자: 계정이 지워진 하객의 한마디도 보임", n == "2", n)

    # 운영
    ok, d = psql("select data->>'hiddenMinScore' from settings where key='event'", role="anon")
    check("운영 설정(히든 최소 점수): 누구나 읽기", d == "10000", d)
    guest("update settings set data=jsonb_set(data,'{hiddenMinScore}','0') where key='event'", A)
    ok, d = psql("select data->>'hiddenMinScore' from settings where key='event'")
    check("하객: 운영 설정 변경 불가", d == "10000", d)
    ok, _ = guest("update settings set data=jsonb_set(data,'{hiddenMinScore}','1000') where key='event'", ADM)
    ok2, d = psql("select data->>'hiddenMinScore' from settings where key='event'")
    check("관리자: 히든 최소 점수 변경", ok and d == "1000", d)
    bad = [guest(q, A)[0] for q in [f"insert into awards(key,data) values ('sky-1','{{}}')",
                                    f"insert into households(pid,household) values ('{A}','우리집')",
                                    "insert into draws(id,data) values ('d1','{}')"]]
    check("하객: 시상·가정 지정·추첨 쓰기 불가", not any(bad), str(bad))
    good = [guest(q, ADM)[0] for q in [f"insert into awards(key,data) values ('sky-1','{{\"pid\":\"{A}\",\"received\":false}}')",
                                       f"insert into households(pid,household) values ('{B}','김민수네')",
                                       "insert into draws(id,data) values ('d1','{\"poolSize\":3}')",
                                       "update awards set data=jsonb_set(data,'{received}','true') where key='sky-1'"]]
    check("관리자: 시상 확정·수령 확인·가정 지정·추첨 기록", all(good), str(good))
    ok, n = guest("select count(*) from awards", A)
    check("하객: 시상 명단 안 보임", n == "0", n)
    ok, a = guest("select public.is_admin()", A)
    ok2, b = guest("select public.is_admin()", ADM)
    check("관리자 판별 함수", a == "f" and b == "t", f"{a}/{b}")
    ok, _ = guest(f"insert into admins(user_id) values ('{A}')", A)
    check("하객: 스스로 관리자 되기 불가", not ok)

    # 같은 점수면 먼저 낸 사람이 위
    guest("insert into scores(id,game,score) values ('bt','sky',9000)", B)
    ok, order = psql("select string_agg(nick,',' order by score desc, achieved_at asc) from leaderboard where game='sky'")
    check("같은 점수면 먼저 낸 사람이 위", order == "이모,삼촌", order)

    report()


if __name__ == "__main__":
    main()
