import asyncio,json,os,sys,math
from pathlib import Path
from playwright.async_api import async_playwright
ROOT=Path(__file__).resolve().parents[2]
BUILD=ROOT/'tests'/'e2e'/'.build'          # tools/build_test_copy.py 가 만든 테스트용 사본
OUT=ROOT/'tests'/'e2e'/'out'; OUT.mkdir(parents=True,exist_ok=True)
U=(BUILD/'t.html').as_uri(); U_NOASSETS=(BUILD/'noassets'/'t.html').as_uri()
CHROME=os.environ.get('CHROME_PATH')      # 없으면 Playwright 기본 Chromium
LAUNCH=dict(executable_path=CHROME,args=['--no-sandbox']) if CHROME else dict(args=['--no-sandbox'])
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(**LAUNCH)
    pg=await (await b.new_context(viewport={'width':390,'height':700},device_scale_factor=2)).new_page();e=[];pg.on('pageerror',lambda x:e.append(str(x)))
    await pg.goto(U);await pg.wait_for_timeout(300)
    await pg.evaluate("localStorage.setItem('yuju1st.tut.toy','true');localStorage.setItem('yuju1st.player',JSON.stringify({pid:'TESTPID00001',tag:'TEST',nick:'유주아빠'}))")
    await pg.goto(U+'?r');await pg.wait_for_timeout(500);await pg.screenshot(path=str(OUT)+'/t1.png')
    await pg.click('#cardToy');await pg.wait_for_timeout(300);await pg.screenshot(path=str(OUT)+'/t2.png')
    await pg.click('#btnStart');await pg.wait_for_timeout(4400)
    print('장난감 시작 직후 남은 시간:',await pg.inner_text('#hudTime'),'| 로직 제한',await pg.evaluate("__t.s().logic.cfg.timeLimit"));await pg.screenshot(path=str(OUT)+'/t3.png')
    await pg.click('#btnPause');await pg.click('text=그만하고 나가기');await pg.click('#cardSky');await pg.wait_for_timeout(300)
    print('하늘 설명:',await pg.inner_text('#introTime'),'| errors',e);await b.close()
asyncio.run(main())
