"""서버(Supabase) 모드 화면 흐름 테스트 — 가짜 Supabase(fake_supabase.js)로 실행.
먼저 python3 tools/build_test_copy.py 로 tests/e2e/.build/server/ 사본을 만들어야 해요.
여기서 쓰는 관리자 계정·비밀번호는 fake_supabase.js 안의 테스트 전용 가짜 값이에요.
"""
import asyncio, os
from pathlib import Path
from playwright.async_api import async_playwright
ROOT = Path(__file__).resolve().parents[2]
U = (ROOT / 'tests' / 'e2e' / '.build' / 'server' / 't.html').as_uri()
OUT = ROOT / 'tests' / 'e2e' / 'out'; OUT.mkdir(parents=True, exist_ok=True)
CHROME = os.environ.get('CHROME_PATH')
LAUNCH = dict(executable_path=CHROME, args=['--no-sandbox']) if CHROME else dict(args=['--no-sandbox'])
TEST_PW = 'test-only-not-real'
R = []
def ok(n, c, info=''): R.append(('PASS' if c else 'FAIL') + '  ' + n + (f'  ({info})' if info and not c else ''))

async def end_game(pg):
    await pg.evaluate("__t.s().logic.t=__t.s().logic.cfg.timeLimit-0.2")
    await pg.wait_for_timeout(2800)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**LAUNCH)
        pg = await (await b.new_context(viewport={'width': 390, 'height': 700}, device_scale_factor=2)).new_page()
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        T = pg.evaluate
        await pg.goto(U); await T("localStorage.clear()"); await pg.goto(U + '?r'); await pg.wait_for_timeout(500)
        ok('서버 연결 정보가 있으면 Supabase 클라이언트 생성', await T("!!window.__fakeCreated&&window.__fakeCreated.url==='https://fake.supabase.test'"))
        uid = await T("JSON.parse(localStorage.getItem('fake.session')||'null')?.id||''")
        ok('하객은 자동으로 익명 로그인', len(uid) == 36, uid)
        await T("localStorage.setItem('yuju1st.tut.toy','true')")
        await pg.click('#cardToy'); await pg.click('#nickChips button'); await pg.fill('#hhInput', '김민수네'); await pg.click('#btnNickOk')
        pl = await T("JSON.parse(localStorage.getItem('yuju1st.player'))")
        ok('하객 번호 = 로그인 계정, #코드 = 계정 앞 4자리', pl['pid'] == uid and pl['tag'] == uid.replace('-', '')[:4].upper(), str(pl))
        await pg.click('#btnStart'); await pg.wait_for_timeout(4300)
        await T("__t.s().logic.score=4321"); await end_game(pg); await pg.wait_for_timeout(500)
        t = await pg.inner_text('#resRank')
        ok('정상 플레이: "행사 랭킹에 저장됨"', '랭킹 등록 완료' in t and '행사 랭킹에 저장됨' in t, t.replace('\n', ' / '))
        db = await T("JSON.parse(localStorage.getItem('fake.db')).t")
        ok('서버에 하객·가족 이름·기록·최고 기록 저장', any(x['pid'] == uid for x in db['players']) and db['player_private'][0]['household'] == '김민수네'
           and db['scores'][0]['score'] == 4321 and db['best'][0]['score'] == 4321, str({k: len(v) for k, v in db.items()}))
        await pg.screenshot(path=str(OUT / 'server_result.png'))
        # 한마디
        await pg.fill('#msgInput', '유주야 생일 축하해'); await pg.click('#btnMsgSend'); await pg.wait_for_timeout(600)
        ok('한마디 서버 저장', '전달됐어요' in await pg.inner_text('#msgStatus') and await T("JSON.parse(localStorage.getItem('fake.db')).t.messages.length") == 1)
        # 재도전(낮은 점수)
        await pg.click('#btnRetry'); await pg.wait_for_timeout(4300); await T("__t.s().logic.score=100"); await end_game(pg); await pg.wait_for_timeout(500)
        t = await pg.inner_text('#resRank')
        ok('재도전 낮은 점수: 최고 기록 4,321점 유지 안내', '4,321' in t and '랭킹 등록 완료' in t, t.replace('\n', ' / '))
        # 서버 끊김 → 실패 표시 → 다시 등록
        await pg.click('#btnRetry'); await pg.wait_for_timeout(4300)
        await T("localStorage.setItem('fake.offline','1');__t.s().logic.score=7777"); await end_game(pg); await pg.wait_for_timeout(800)
        t = await pg.inner_text('#resRank')
        ok('서버 끊김: "완료" 없이 실패 표시', '완료' not in t and '실패' in t, t.replace('\n', ' / '))
        ok('서버 끊김: 이 기기에 몰래 저장하지 않음 (기기 보관함에만 대기)', await T("__t.Outbox.all().length") == 1 and not await T("localStorage.getItem('yuju1st.db.scores')"))
        await pg.screenshot(path=str(OUT / 'server_offline.png'))
        await T("localStorage.removeItem('fake.offline')"); await pg.click('#btnReReg'); await pg.wait_for_timeout(900)
        t = await pg.inner_text('#resRank')
        ok('다시 등록하기 → 서버에 저장 완료', '행사 랭킹에 저장됨' in t and await T("__t.Outbox.all().length") == 0, t.replace('\n', ' / '))
        await pg.click('#btnResRank'); await pg.wait_for_timeout(700)
        ok('랭킹 화면: "행사 랭킹" 표시, 1인 1줄', '행사 랭킹' in await pg.inner_text('#rkSrc') and await T("document.querySelectorAll('#rkPodium .pod:not(.empty)').length") == 1)
        # 관리자
        await pg.goto(U + '#admin'); await pg.wait_for_timeout(800)
        ok('관리자 화면: 로그인 폼부터 (하객 계정으로는 안 열림)', await pg.is_visible('#admLoginForm'))
        await pg.fill('#admEmail', 'admin@example.test'); await pg.fill('#admPw', 'wrong-password'); await pg.click('#admLoginForm button'); await pg.wait_for_timeout(500)
        ok('관리자: 틀린 비밀번호 거절', '맞지 않아요' in await pg.inner_text('#admLoginMsg'))
        await pg.fill('#admEmail', 'member@example.test'); await pg.fill('#admPw', TEST_PW); await pg.click('#admLoginForm button'); await pg.wait_for_timeout(700)
        ok('관리자: 관리자로 등록 안 된 계정 거절', '등록되지 않은 계정' in await pg.inner_text('#admLoginMsg'))
        await pg.fill('#admEmail', 'admin@example.test'); await pg.fill('#admPw', TEST_PW); await pg.click('#admLoginForm button'); await pg.wait_for_timeout(1200)
        src = await pg.inner_text('#admSrc')
        ok('관리자 로그인 → 행사 서버 기록 3판·하객 1명', '행사 서버' in src and '기록 3판' in src and '플레이어 1명' in src, src)
        await pg.click('[data-t=msg]'); await pg.wait_for_timeout(200)
        ok('관리자: 서버에 모인 한마디', '유주야 생일 축하해' in await pg.inner_text('#admBody'))
        # 0004: 한마디는 숨기기만 (삭제 버튼 없음)
        ok('관리자: 한마디에 지우기 버튼 없음, 숨기기만', await T("!!document.querySelector('[data-mhide]')&&!document.querySelector('#admBody [data-delmsg]')"))
        await pg.click('[data-mhide]'); await pg.wait_for_timeout(900)
        body = await pg.inner_text('#admBody')
        ok('관리자: 한마디 숨기기 → 숨김 표시, 서버에는 남아 있음', '숨김 1' in body and '다시 보이기' in body
           and await T("JSON.parse(localStorage.getItem('fake.db')).t.messages.length") == 1
           and await T("JSON.parse(localStorage.getItem('fake.db')).t.messages[0].hidden") is True, body[:120])
        await pg.click('[data-mhide]'); await pg.wait_for_timeout(900)
        ok('관리자: 다시 보이기', await T("JSON.parse(localStorage.getItem('fake.db')).t.messages[0].hidden") is False)
        await pg.screenshot(path=str(OUT / 'server_admin_msg.png'))
        await pg.click('[data-t=set]'); await pg.wait_for_timeout(200); await pg.fill('#setMin', '1000'); await pg.click('#admSave'); await pg.wait_for_timeout(900)
        ok('관리자: 히든 최소 점수 서버에 저장', await T("JSON.parse(localStorage.getItem('fake.db')).t.settings[0].data.hiddenMinScore") == 1000)
        await pg.click('[data-t=awards]'); await pg.wait_for_timeout(200); await pg.click('#admConfirm'); await pg.wait_for_timeout(900); await pg.click('[data-rcv]'); await pg.wait_for_timeout(900)
        ok('관리자: 수상 확정·수령 확인 서버에 저장', await T("JSON.parse(localStorage.getItem('fake.db')).t.awards.some(a=>a.data.received)"))
        await pg.screenshot(path=str(OUT / 'server_admin.png'))
        # 0004: 관리자 기록 지우기 (확인 창 → 랭킹에서 빠짐)
        await pg.click('[data-t=rank]'); await pg.wait_for_timeout(200)
        await pg.click('[data-delpid][data-delgame=toy]'); await pg.wait_for_timeout(300)
        modal = await T("document.querySelector('.modal.show, #modal')?.innerText||document.body.innerText")
        ok('관리자: 기록 지우기 전 확인 창 (판 수·되돌릴 수 없음 안내)', '3판' in modal and '되돌릴 수 없어요' in modal, modal[-200:])
        await pg.get_by_role('button', name='지우기', exact=True).click(); await pg.wait_for_timeout(1200)
        db = await T("JSON.parse(localStorage.getItem('fake.db')).t")
        ok('관리자: 기록 지우기 → 기록·최고 기록 삭제, 한마디는 남음', len(db['scores']) == 0 and len(db['best']) == 0 and len(db['messages']) == 1, str({k: len(v) for k, v in db.items()}))
        ok('관리자: 지운 뒤 랭킹 탭에 "기록 없음"', '기록 없음' in await pg.inner_text('#admBody'))
        await pg.click('#admLogout'); await pg.wait_for_timeout(700)
        ok('관리자 로그아웃 → 다시 로그인 폼', await pg.is_visible('#admLoginForm'))
        ok('비밀번호 입력칸은 로그인 후 비워짐', await T("!document.getElementById('admPw')||document.getElementById('admPw').value===''"))
        # 개발 모드는 서버를 쓰지 않음
        before = await T("JSON.parse(localStorage.getItem('fake.db')).log.length")
        await pg.goto(U + '#dev'); await pg.wait_for_timeout(600)
        ok('개발 모드는 행사 서버에 접속하지 않음', await T("JSON.parse(localStorage.getItem('fake.db')).log.length") == before)
        ok('페이지 오류 없음', not errs, '; '.join(errs))
        await b.close()
    print('\n'.join(R)); f = sum(r.startswith('FAIL') for r in R); print(f'\n통과 {len(R) - f} / 실패 {f}')

asyncio.run(main())
