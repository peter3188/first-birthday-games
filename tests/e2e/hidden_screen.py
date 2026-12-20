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
    await pg.goto(U+'?r');await pg.wait_for_timeout(300)
    for sc in [11123,20607]:
      await pg.click('#cardToy');await pg.click('#btnStart');await pg.wait_for_timeout(4300)
      await pg.evaluate("(sc)=>{const L=__t.s().logic;L.update=function(dt){this.t+=dt;if(this.t>=this.cfg.timeLimit){this.t=this.cfg.timeLimit;this.ended=true;this.events.push({type:'end'});}};L.score=sc;L.t=L.cfg.timeLimit-0.2;}",sc)
      await pg.wait_for_timeout(2600);await pg.click('#gift');await pg.wait_for_timeout(900)
      print(sc,'|',(await pg.inner_text('#hTitle')).replace('\n',' '),'|',await pg.inner_text('#hDesc'),'|',await pg.inner_text('#giftCode'))
      await pg.screenshot(path=str(OUT)+f'/hid{sc}.png');await pg.click('#btnHiddenClose');await pg.wait_for_timeout(600)
      print('  등록:',(await pg.inner_text('#resRank')).split('\n')[0],'| 기록된 코드:',await pg.evaluate("Object.values(JSON.parse(localStorage.getItem('yuju1st.db.scores'))).map(s=>s.hiddenCode).join(',')"))
      await pg.click('#btnHome')
    print('errors',e);await b.close()
asyncio.run(main())
