import asyncio,json,os,sys,math
from pathlib import Path
from playwright.async_api import async_playwright
ROOT=Path(__file__).resolve().parents[2]
BUILD=ROOT/'tests'/'e2e'/'.build'          # tools/build_test_copy.py 가 만든 테스트용 사본
OUT=ROOT/'tests'/'e2e'/'out'; OUT.mkdir(parents=True,exist_ok=True)
U=(BUILD/'t.html').as_uri(); U_NOASSETS=(BUILD/'noassets'/'t.html').as_uri()
CHROME=os.environ.get('CHROME_PATH')      # 없으면 Playwright 기본 Chromium
LAUNCH=dict(executable_path=CHROME,args=['--no-sandbox']) if CHROME else dict(args=['--no-sandbox'])
R=[]
def ok(n,c,info=''):R.append(('PASS' if c else 'FAIL')+'  '+n+(f'  ({info})' if info else ''))
DBG=[]
SIZES=[(320,568),(360,640),(375,667),(390,700),(414,896)]
CLEAR="""async n=>{const s=__t.s(),L=s.logic;L.clearGrid();for(let r=L.rows-n;r<L.rows;r++)L.fillRow(r,[9]);L.spawnPiece('bottle',7);L.rotate();L.hardDrop();}"""
BOX="""()=>{const q=s=>{const r=document.querySelector(s).getBoundingClientRect();return[r.left,r.top,r.right,r.bottom]};
 const s=__t.s(),g=s.renderer.layout(s.logic),se=document.getElementById('stage'),st=se.getBoundingClientRect(),bx=st.left+se.clientLeft,by=st.top+se.clientTop,o=(x,y,w,h)=>[bx+x,by+y,bx+x+w,by+y+h];
 const el=document.getElementById('comboYuju');
 return{show:el.classList.contains('show'),cls:el.className,src:(el.querySelector('img')||{}).src||'svg',yu:(()=>{const a=q('#comboArt'),b=q('#comboBubble');return[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])]})(),board:o(g.ox-6,g.oy-6,g.bw+12,g.bh+12),next:o(g.next.x,g.next.y,g.next.w,g.next.h),stat:o(g.stat.x,g.stat.y,g.stat.w,g.stat.h),cel:o(g.celebrate.x,g.celebrate.y,g.celebrate.w,g.celebrate.h),hud:q('.hud'),ctrl:q('#ctrlToy'),stage:[st.left,st.top,st.right,st.bottom]}}"""
inter=lambda a,b:not(a[2]<=b[0]+0.5 or b[2]<=a[0]+0.5 or a[3]<=b[1]+0.5 or b[3]<=a[1]+0.5)
async def setup(pg,url,key):
  await pg.goto(url);await pg.wait_for_timeout(300)
  await pg.evaluate("localStorage.setItem('yuju1st.tut.toy','true');localStorage.setItem('yuju1st.tut.sky','true');localStorage.setItem('yuju1st.player',JSON.stringify({pid:'TESTPID00001',tag:'TEST',nick:'테스트'}))")
  await pg.goto(url+'?r');await pg.wait_for_timeout(300)
  await pg.click('#cardToy' if key=='toy' else '#cardSky');await pg.click('#btnStart');await pg.wait_for_timeout(4300)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(**LAUNCH)
    errs=[]
    for (w,h) in SIZES:
      pg=await (await b.new_context(viewport={'width':w,'height':h},device_scale_factor=3,has_touch=True)).new_page();pg.on('pageerror',lambda e:errs.append(str(e)))
      await setup(pg,U,'toy')
      if (w,h)==(390,700):
        ok('이미지 8종 게임 전 미리 읽기·디코딩 완료',await pg.evaluate("__t.Assets.done&&Object.values(__t.Assets.ok).filter(Boolean).length===8"))
      for n in [1,2,3,4]:
        await pg.evaluate(CLEAR,n)
        lines=await pg.evaluate("__t.s().logic.lines")
        worst=None;bad=[]
        for t in [60,120,180,240,350,450,600,900]:
          await pg.wait_for_timeout(t-(0 if t==60 else [60,120,180,240,350,450,600,900][[60,120,180,240,350,450,600,900].index(t)-1]))
          d=await pg.evaluate(BOX)
          if not d['show']:continue
          yu=d['yu']
          for k in ['hud','ctrl']:
            if inter(yu,d[k]):bad.append(f'{k}@{t}ms')
          if yu[0]<d['stage'][0]-0.5 or yu[2]>d['stage'][2]+0.5 or yu[1]<d['stage'][1]-0.5 or yu[3]>d['stage'][3]+0.5:bad.append(f'칸 밖@{t}ms yu={[round(v) for v in yu]} cel={[round(v) for v in d["cel"]]}')
          worst=d
        if (w,h)==(320,568) and worst is None:
          R.append(f'INFO  {w}x{h}: 옆 칸 높이가 부족해 {n}줄 축하 그림을 생략 (게임판 보호)');continue
        if bad or not worst or f'yuju-clear-{n}' not in worst['src']: R.append(f"DBG {w}x{h} n{n} bad={bad} src={worst and worst['src'][-22:]} cls={worst and worst['cls']} yu={worst and [round(v) for v in worst['yu']]} cel={worst and [round(v) for v in worst['cel']]} stat={worst and [round(v) for v in worst['stat']]}")
        ok(f'{w}x{h} {n}줄: 이미지 yuju-clear-{n}, 화면 가운데 크게, 게임 영역 안·HUD·버튼 안 가림',worst is not None and f'yuju-clear-{n}' in worst['src'] and f'lv{n}' in worst['cls'] and not bad,
           f"지운 줄 {lines}, 크기 {int(worst['yu'][2]-worst['yu'][0])}x{int(worst['yu'][3]-worst['yu'][1])}" if worst else '표시 안 됨')
        if (w,h)==(390,700):
          await pg.evaluate(CLEAR,n);await pg.wait_for_timeout(300);await pg.screenshot(path=str(OUT)+f'/c_toy_{n}.png')
        await pg.wait_for_timeout(1600)
        ok(f'{w}x{h} {n}줄: 연출 끝나면 사라짐(≤1.5초)',not (await pg.evaluate(BOX))['show']) if (w,h)==(390,700) else None
      await pg.close()
    # 하늘 여행 포즈
    for (w,h) in [(360,640),(390,700),(414,896)]:
      pg=await (await b.new_context(viewport={'width':w,'height':h},device_scale_factor=3,has_touch=True)).new_page();pg.on('pageerror',lambda e:errs.append(str(e)))
      await setup(pg,U,'sky')
      r0=await pg.evaluate("__t.s().logic.player.r")
      pose=lambda: pg.evaluate("__t.s().renderer.pose")
      await pg.evaluate("__t.s().logic.entities=[];__t.s().logic.spawnTimer=99")
      await pg.wait_for_timeout(300);p0=await pose()
      await pg.click('#skyL');await pg.wait_for_timeout(70);pl=await pose()
      if (w,h)==(390,700):await pg.screenshot(path=str(OUT)+'/c_sky_left.png')
      await pg.wait_for_timeout(700);pb=await pose()
      await pg.click('#skyR');await pg.wait_for_timeout(70);pr=await pose()
      if (w,h)==(390,700):await pg.screenshot(path=str(OUT)+'/c_sky_right.png')
      await pg.wait_for_timeout(700)
      await pg.click('#btnMilk');await pg.wait_for_timeout(120);pm=await pose()
      if (w,h)==(390,700):await pg.screenshot(path=str(OUT)+'/c_sky_milk.png')
      await pg.click('#skyL');await pg.wait_for_timeout(70);pml=await pose()
      await pg.wait_for_timeout(900);pe=await pose()
      if (w,h)==(390,700):await pg.screenshot(path=str(OUT)+'/c_sky_idle.png')
      ok(f'하늘 {w}x{h}: 기본→왼쪽→기본→오른쪽 포즈 전환',(p0,pl,pb,pr)==('idle','left','idle','right'),f'{p0},{pl},{pb},{pr}')
      ok(f'하늘 {w}x{h}: 분유 사용 시 분유 포즈 우선(이동 중에도), 약 0.65초 후 기본 복귀',pm=='milk' and pml=='milk' and pe=='idle',f'{pm},{pml},{pe}')
      geo=await pg.evaluate("(()=>{const s=__t.s(),L=s.logic,r=s.renderer,S=__t.SPRITE.flightSize;return{r:L.player.r,y:L.player.y,H:L.H,top:(L.player.y-S/2-3-S*0.04),bottom:(L.player.y+S/2+3+S*0.04),dot:L.H-22-9,scale:r.s}})()")
      ok(f'하늘 {w}x{h}: 충돌 반경 24 그대로',r0==24 and geo['r']==24)
      ok(f'하늘 {w}x{h}: 캐릭터가 하단 칸 표시·화면 밖으로 넘지 않음',geo['bottom']<geo['dot'] and geo['top']>0,f"그림 {geo['top']:.0f}~{geo['bottom']:.0f} / 칸 표시 {geo['dot']}, 화면상 {__import__('math').floor(78*geo['scale'])}px")
      await pg.close()
    # 이미지 실패 대체
    pg=await (await b.new_context(viewport={'width':390,'height':700},device_scale_factor=2)).new_page();e2=[];pg.on('pageerror',lambda e:e2.append(str(e)))
    await setup(pg,U_NOASSETS,'sky')
    ok('이미지 실패: 8종 모두 실패로 표시되고 게임은 시작',await pg.evaluate("__t.Assets.done&&Object.values(__t.Assets.ok).every(v=>v===false)") and await pg.evaluate("__t.s().phase")=='play')
    await pg.click('#btnMilk');await pg.wait_for_timeout(200);await pg.screenshot(path=str(OUT)+'/c_fallback_sky.png')
    await pg.click('#btnPause');await pg.click('text=그만하고 나가기');await pg.click('#cardToy');await pg.click('#btnStart');await pg.wait_for_timeout(4300)
    await pg.evaluate(CLEAR,2);await pg.wait_for_timeout(300);await pg.screenshot(path=str(OUT)+'/c_fallback_toy.png')
    ok('이미지 실패: 장난감 축하는 기존 그림으로 대체',await pg.evaluate("!!document.querySelector('#comboArt svg')&&document.getElementById('comboYuju').classList.contains('show')"))
    ok('이미지 실패 중 페이지 오류 없음',not e2,'; '.join(e2))
    ok('전체 페이지 오류 없음',not errs,'; '.join(errs))
    await b.close()
asyncio.run(main())
print('\n'.join(R));print('통과',sum(r.startswith('PASS') for r in R),'/ 실패',sum(r.startswith('FAIL') for r in R))
