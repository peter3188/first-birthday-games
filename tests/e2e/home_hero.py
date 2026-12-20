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
    for (w,h,u,n) in [(390,700,'t.html','h1'),(320,568,'t.html','h2'),(390,700,'noassets/t.html','h3')]:
      pg=await (await b.new_context(viewport={'width':w,'height':h},device_scale_factor=2)).new_page();e=[];pg.on('pageerror',lambda x:e.append(str(x)))
      await pg.goto((BUILD/u).as_uri());await pg.wait_for_timeout(600)
      r=await pg.evaluate("(()=>{const a=document.getElementById('heroArt').getBoundingClientRect(),t=document.querySelector('.homeTop h1').getBoundingClientRect(),i=document.getElementById('heroImg');return{img:!!i&&i.naturalWidth,svg:!!document.querySelector('#heroArt svg'),heroRight:a.right,titleLeft:t.left,titleRight:t.right,vw:innerWidth}})()")
      print(n,w,h,r,'errors',e);await pg.screenshot(path=str(OUT)+f'/{n}.png')
    await b.close()
asyncio.run(main())
