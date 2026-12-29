"""배경음악: 게임 중에만 흐르고, 멈춤·소리 끄기·게임 끝에서 멈추는지"""
import asyncio, os
from pathlib import Path
from playwright.async_api import async_playwright
ROOT = Path(__file__).resolve().parents[2]
U = (ROOT / 'tests' / 'e2e' / '.build' / 't.html').as_uri()
CHROME = os.environ.get('CHROME_PATH')
LAUNCH = dict(executable_path=CHROME, args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required']) if CHROME \
    else dict(args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required'])
res = []
def ok(name, cond, info=''):
    res.append(bool(cond)); print(('PASS ' if cond else 'FAIL ') + name + (f'  ({info})' if info and not cond else ''))

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**LAUNCH)
        pg = await (await b.new_context(viewport={'width': 390, 'height': 760})).new_page()
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        T = pg.evaluate
        await pg.goto(U); await pg.wait_for_timeout(200)
        await T("localStorage.clear();localStorage.setItem('yuju1st.tut.sky','true');localStorage.setItem('yuju1st.tut.toy','true');"
                "localStorage.setItem('yuju1st.player',JSON.stringify({pid:'PBGM00000001',tag:'PBGM',nick:'음악'}))")
        await pg.goto(U + '?r'); await pg.wait_for_timeout(400)
        ok('홈 화면에서는 배경음악 없음', await T("__t.Music.track") is None)

        for key, card, name in (('toy', '#cardToy', '장난감 정리'), ('sky', '#cardSky', '하늘 여행')):
            await pg.click(card); await pg.wait_for_timeout(250); await pg.click('#btnStart')
            await pg.wait_for_timeout(1500)
            ok(f'{name}: 카운트다운 중에는 아직 없음', await T("__t.Music.track") is None)
            await pg.wait_for_timeout(3000)
            ok(f'{name}: 게임이 시작되면 배경음악', await T("__t.Music.track") == key, await T("__t.Music.track"))
            p0 = await T("__t.Music.pos"); await pg.wait_for_timeout(1200)
            ok(f'{name}: 음표가 이어서 연주됨', await T("__t.Music.pos") != p0)
            await pg.click('#btnPause'); await pg.wait_for_timeout(200)
            ok(f'{name}: 멈추면 배경음악도 멈춤', await T("__t.Music.track") is None)
            await pg.click('text=계속하기'); await pg.wait_for_timeout(300)
            ok(f'{name}: 계속하면 다시 흐름', await T("__t.Music.track") == key)
            await T("__t.s().logic.t=__t.s().logic.cfg.timeLimit-0.2"); await pg.wait_for_timeout(700)
            ok(f'{name}: 시간이 끝나면 배경음악 멈춤', await T("__t.Music.track") is None)
            await pg.wait_for_timeout(1500)
            await pg.click('text=처음'); await pg.wait_for_timeout(300)

        # 소리 끄기
        await pg.click('#btnSound'); await pg.wait_for_timeout(100)
        await pg.click('#cardToy'); await pg.wait_for_timeout(250); await pg.click('#btnStart'); await pg.wait_for_timeout(4600)
        ok('소리 꺼짐이면 게임 중에도 배경음악 없음', await T("__t.Music.track") is None)
        ok('오류 없음', not errs, errs)
        await b.close()
    print(f'통과 {sum(res)} / 실패 {len(res) - sum(res)}')
    raise SystemExit(0 if all(res) else 1)

asyncio.run(main())
