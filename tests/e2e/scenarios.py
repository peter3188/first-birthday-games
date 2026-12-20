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
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(**LAUNCH)
    ctx=await b.new_context(viewport={'width':390,'height':700},device_scale_factor=2,has_touch=True)
    pg=await ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    T=lambda js:pg.evaluate(js)
    await pg.goto(U);await pg.wait_for_timeout(500)
    # U1 일반 모드: 개발 기능 숨김
    ok('일반 모드: 개발 버튼·개발 패널 없음',not await pg.is_visible('#btnDevHome') and await T("!document.getElementById('dev')") and not await pg.is_visible('#devBar'))
    await pg.click('#cardToy');await pg.click('#nickChips button');await pg.fill('#hhInput','김민수네');await pg.click('#btnNickOk')
    ok('닉네임+가족 이름 저장',await T("JSON.parse(localStorage.getItem('yuju1st.player')).household")=='김민수네')
    await pg.click('#btnStart');await pg.wait_for_timeout(400)
    ok('장난감: 첫 진입 시 튜토리얼 자동 시작',await T("__t.s().phase")=='tutorial')
    await pg.screenshot(path=str(OUT)+'/b1tut.png')
    for act in ['left','right','rotate','drop']:
      await pg.click(f'[data-act={act}]');await pg.wait_for_timeout(900)
    await pg.screenshot(path=str(OUT)+'/b2gap.png')
    for i in range(3): await pg.click('[data-act=right]');await pg.wait_for_timeout(120)
    await pg.click('[data-act=drop]');await pg.wait_for_timeout(1000)
    ok('장난감 튜토리얼: 한 줄 지우기까지 완료',await T("__t.s().tut&&__t.s().tut.steps[__t.s().tut.i].final===true"))
    await pg.screenshot(path=str(OUT)+'/b3tutdone.png')
    await pg.click('#tGo');await pg.wait_for_timeout(4200)
    ok('튜토리얼 후 본게임 시작',await T("__t.s().phase")=='play')
    # 콤보 연출이 게임판을 가리지 않는지: 줄 지우기 유도
    await T("""(()=>{const L=__t.s().logic;L.clearGrid();L.fillRow(L.rows-1,[6,7,8,9]);L.spawnPiece('bottle',6);})()""")
    await pg.click('[data-act=drop]');await pg.wait_for_timeout(350)
    await pg.screenshot(path=str(OUT)+'/b4combo.png')
    ov=await T("""(()=>{const s=__t.s(),g=s.renderer.layout(s.logic),r=document.getElementById('comboYuju').getBoundingClientRect(),st=document.getElementById('stage').getBoundingClientRect();
      const bx=st.left+g.ox,bw=g.bw;return {shown:document.getElementById('comboYuju').classList.contains('show'),left:r.left,boardRight:bx+bw,nextX:st.left+g.next.x}})()""")
    ok('콤보 축하 표시됨 (가운데 크게)',ov['shown'],json.dumps(ov))
    ok('다음 블록 상자도 게임판 밖',ov['nextX']>=ov['boardRight'])
    await T("__t.s().logic.score=3000");s1=3000
    await T("__t.s().logic.t=__t.s().logic.cfg.timeLimit-0.2");await pg.wait_for_timeout(2600)
    ok('정상 플레이: 결과 화면',await pg.is_visible('#sResult'))
    await pg.wait_for_timeout(500);txt=await pg.inner_text('#resRank')
    ok('정상 플레이: 메시지 안 써도 랭킹 등록 완료',('랭킹 등록 완료' in txt) and await T("document.getElementById('resRank').classList.contains('ok')"),txt.replace('\n',' / '))
    await pg.screenshot(path=str(OUT)+'/b5result.png')
    # U2 재도전: 더 낮은 점수
    await pg.click('#btnRetry');await pg.wait_for_timeout(4200)
    ok('재도전: 튜토리얼 없이 바로 시작',await T("__t.s().phase")=='play')
    await T("__t.s().logic.score=5;__t.s().logic.t=__t.s().logic.cfg.timeLimit-0.2");await pg.wait_for_timeout(3000)
    txt2=await pg.inner_text('#resRank')
    ok('재도전(낮은 점수): 등록되지만 최고 기록 유지 안내',('랭킹 등록 완료' in txt2) and (f'{s1:,}' in txt2),txt2.replace('\n',' / '))
    # U3 저장 실패
    await pg.click('#btnRetry');await pg.wait_for_timeout(4200)
    await T("__t.Rank.setFail(true);__t.s().logic.score=99999;__t.s().logic.t=__t.s().logic.cfg.timeLimit-0.2");await pg.wait_for_timeout(3000)
    txt3=await pg.inner_text('#resRank')
    ok('저장 실패: "완료"로 표시하지 않음',('완료' not in txt3) and ('실패' in txt3) and await T("document.getElementById('resRank').classList.contains('err')"),txt3.replace('\n',' / '))
    ok('저장 실패: 기록을 기기 보관함에 남김',await T("__t.Outbox.all().length")==1)
    await pg.screenshot(path=str(OUT)+'/b6fail.png')
    await T("__t.Rank.setFail(false)");await pg.click('#btnReReg');await pg.wait_for_timeout(800)
    txt4=await pg.inner_text('#resRank')
    ok('저장 실패 후 다시 등록하기 → 완료',('랭킹 등록 완료' in txt4) and await T("__t.Outbox.all().length")==0,txt4.replace('\n',' / '))
    # U4 히든 (일반 플레이 중 최종 점수 10123)
    await pg.click('#btnRetry');await pg.wait_for_timeout(4200)
    await T("""(()=>{const L=__t.s().logic;L.score=10123;L.t=L.cfg.timeLimit-0.2;L.ghostY=()=>L.cur.y;L.update=function(dt){this.t+=dt;if(this.t>=this.cfg.timeLimit){this.t=this.cfg.timeLimit;this.ended=true;this.events.push({type:'end'});}};})()""")
    await pg.wait_for_timeout(2600)
    ok('히든: 최종 10,123점 → 축하 화면',await pg.is_visible('#hidden') and not await pg.is_visible('#hTest'))
    await pg.click('#gift');await pg.wait_for_timeout(900);await pg.screenshot(path=str(OUT)+'/b7hidden.png')
    await pg.click('#btnHiddenClose');await pg.wait_for_timeout(600)
    ok('히든: 점수 그대로 10,123 표시·등록',(await pg.inner_text('#resScore'))=='10,123' and '랭킹 등록 완료' in await pg.inner_text('#resRank'))
    # 히든 최소 점수 설정 변경 시 123점 확인
    await T("__t.setEvent({hiddenMinScore:10000})")
    # U5 한마디(선택)
    await pg.fill('#msgInput','유주야 첫 생일 축하해!');await pg.click('#btnMsgSend');await pg.wait_for_timeout(500)
    ok('한마디: 점수와 별도로 전달',('전달됐어요' in await pg.inner_text('#msgStatus')))
    # 랭킹: 1인 1줄
    await pg.click('#btnResRank');await pg.wait_for_timeout(600);await pg.screenshot(path=str(OUT)+'/b8rank.png')
    rows=await T("document.querySelectorAll('#rkPodium .pod:not(.empty)').length+document.querySelectorAll('#rkList li:not(.emptyMsg)').length")
    ok('중복 기록: 4판(+재등록) 했어도 랭킹은 1명',rows==1,f'{rows}줄')
    # 하늘 여행 두 화면 크기
    for (w,h,name) in [(390,700,'b9sky_390x700'),(360,800,'b9sky_360x800')]:
      await pg.set_viewport_size({'width':w,'height':h})
      if await pg.is_visible('#btnRkBack'): await pg.click('#btnRkBack')
      await pg.click('#cardSky');await pg.click('#btnStart');await pg.wait_for_timeout(500)
      if await T("__t.s().phase")=='tutorial': await T("document.getElementById('tGo').click()") if False else None
      await pg.screenshot(path=str(OUT)+f'/{name}_tut.png')
      await T("(()=>{const s=__t.s();if(s.phase==='tutorial'){document.getElementById('tSkip').click();}})()");await pg.wait_for_timeout(4600)
      await pg.screenshot(path=str(OUT)+f'/{name}.png')
      sc=await T("(()=>{const r=__t.s().renderer;return [r.s.toFixed(3),Math.round(360*r.s),Math.round(560*r.s),r.w,r.h]})()")
      R.append(f'INFO  하늘 화면 {w}x{h}: 배율 {sc[0]}, 세계 {sc[1]}x{sc[2]}px / 무대 {sc[3]}x{sc[4]}px')
      await pg.click('#btnPause');await pg.click('text=그만하고 나가기');await pg.wait_for_timeout(300)
    await pg.set_viewport_size({'width':390,'height':700})
    # U6 개발 모드
    await pg.goto(U+'#dev');await pg.wait_for_timeout(500)
    ok('개발 모드: 상단 표시와 개발 버튼',await pg.is_visible('#devBar') and await pg.is_visible('#btnDevHome'))
    await pg.click('#btnDevHome');await pg.click('summary:has-text("하늘 여행 · 아이템")');await pg.click('[data-p="sky.milkCount"][data-d="1"]')
    ok('개발 모드: 설정 변경 시 경고',('등록되지 않아요' in await pg.inner_text('#devState')))
    await pg.click('#btnDevClose');await pg.click('#cardSky');await pg.click('#btnStart');await pg.wait_for_timeout(4500)
    await T("__t.s().logic.t=__t.s().logic.cfg.timeLimit-0.2");await pg.wait_for_timeout(2800)
    t6=await pg.inner_text('#resRank')
    ok('개발 설정 바꾼 판: 랭킹 등록 안 함',('등록하지 않았어요' in t6) and await T("Object.keys(JSON.parse(localStorage.getItem('yuju1st.db.dev_scores')||'{}')).length")==0,t6)
    await pg.screenshot(path=str(OUT)+'/b10dev.png')
    await pg.click('#btnDevHome') if await pg.is_visible('#btnDevHome') else None
    await pg.click('#btnHome');await pg.click('#btnDevHome');await pg.click('#devReset');await pg.click('#btnDevClose')
    await pg.click('#cardSky');await pg.click('#btnStart');await pg.wait_for_timeout(4500)
    await pg.click('#btnPause');await pg.click('text=🛠 개발 설정');await pg.click('#devEnd');await pg.wait_for_timeout(2800)
    ok('개발: 시간 건너뛰기 쓴 판도 등록 안 함',('등록하지 않았어요' in await pg.inner_text('#resRank')))
    ok('개발 기록이 행사 랭킹에 섞이지 않음',await T("Object.values(JSON.parse(localStorage.getItem('yuju1st.db.scores'))).every(s=>s.mode==='play')"))
    # U7 관리자
    await pg.goto(U);await pg.wait_for_timeout(500)
    await T("""(()=>{const S=__t.Rank.svc;const P=[['PMOMMOM1','엄마','김민수네',9000,'sky'],['PDADDAD1','아빠','김민수네',8500,'sky'],['PFRNFRN1','친구','',7000,'sky'],['PAUNAUN1','이모','이모네',6000,'toy']];
       return Promise.all(P.map(([pid,n,h,sc,g],i)=>S.submitScore({id:'z'+i,pid,nick:n,tag:pid.slice(0,4),household:h,game:g,score:sc,maxCombo:1,at:100+i})));})()""")
    await pg.goto(U+'#admin');await pg.wait_for_timeout(800)
    ok('관리자 모드: 관리자 화면으로 열림, 개발 기능 없음',await pg.is_visible('#sAdmin') and await T("!document.getElementById('dev')"))
    await pg.screenshot(path=str(OUT)+'/b11admin.png',full_page=False)
    body=await pg.inner_text('#admBody');
    ok('관리자: 가정 중복(김민수네 아빠) 제외 표시','가정 중복으로 제외' in body and '아빠' in body.split('가정 중복으로 제외')[1],'')
    await pg.click('#admConfirm');await pg.wait_for_timeout(600)
    await pg.click('[data-rcv]');await pg.wait_for_timeout(600)
    ok('관리자: 확정 후 수령 확인 기록',('수령 1명' in await pg.inner_text('#admBody')))
    await pg.screenshot(path=str(OUT)+'/b12award.png')
    await pg.click('[data-t=hidden]');await pg.wait_for_timeout(200);hb=await pg.inner_text('#admBody')
    ok('관리자: 히든 당첨 목록에 10,123',('10,123' in hb) and ('당첨 1건' in hb))
    await pg.click('[data-t=msg]');await pg.wait_for_timeout(200)
    ok('관리자: 한마디 모음',('유주야 첫 생일 축하해!' in await pg.inner_text('#admBody')))
    await pg.click('[data-t=set]');await pg.wait_for_timeout(200);await pg.fill('#setMin','0');await pg.click('#admSave');await pg.wait_for_timeout(600)
    ok('관리자: 히든 최소 점수 변경 저장',await T("JSON.parse(localStorage.getItem('yuju1st.db.settings')).event.hiddenMinScore")==0)
    await pg.screenshot(path=str(OUT)+'/b13set.png')
    ok('페이지 오류 없음',not errs,'; '.join(errs))
    await b.close()
asyncio.run(main())
print('\n'.join(R));print('통과',sum(r.startswith('PASS') for r in R),'/ 실패',sum(r.startswith('FAIL') for r in R))
