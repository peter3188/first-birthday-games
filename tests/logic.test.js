// 로직·서비스 자동 테스트: index.html 의 <logic>, <service> 구역만 떼어 Node 에서 실행
const fs=require('fs');
const html=fs.readFileSync(process.argv[2]||require('path').resolve(__dirname,'../index.html'),'utf8');
const cut=(a,b)=>html.split(a)[1].split(b)[0];
const code=cut('// <logic>','// </logic>')+cut('// <service>','// </service>');
const M=new Function(code+';return {RULES,EVENT_DEFAULTS,Scoring,FixedStepper,SkyLogic,ToyLogic,TOY_PIECES,mulberry32,isOfficialConfig,deepClone,LocalStore,FailingStore,RankingService,Awards,SIM_STEP};')();
const {RULES,EVENT_DEFAULTS,Scoring,FixedStepper,SkyLogic,ToyLogic,mulberry32,isOfficialConfig,deepClone,LocalStore,FailingStore,RankingService,Awards}=M;
const EV={...EVENT_DEFAULTS,hiddenMinScore:10000}; // 아래 히든 검사는 최소 10,000점 기준으로 짠 것

let pass=0,fail=0;const out=[];
const ok=(name,cond,info='')=>{if(cond)pass++;else fail++;out.push(`${cond?'PASS':'FAIL'}  ${name}${info?'  ('+info+')':''}`);};
const mem=()=>{const m=new Map();return{getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};};

/* ---------- 1. 하늘 여행: 프레임률과 무관 ---------- */
function runSky(fps,seed,jitter=false){
  const L=new SkyLogic(RULES.sky,RULES.common,mulberry32(seed)),st=new FixedStepper();
  let real=0,frames=0;const jr=mulberry32(999);
  // 간단한 봇: 0.2초마다 가장 가까운 아이템 줄로 한 칸
  let botT=0;
  while(!L.ended&&real<120){
    const dt=jitter?(1/fps)*(0.5+jr()):1/fps;real+=dt;frames++;
    st.advance(dt,s=>{L.update(s);botT+=s;if(botT>=0.2){botT-=0.2;let best=null;for(const e of L.entities)if(e.kind==='item'&&e.y<L.player.y&&(!best||e.y>best.y))best=e;if(best&&best.lane!==L.lane)L.moveLane(Math.sign(best.lane-L.lane));}});
  }
  return{real,score:L.score,spawned:L.spawned,maxCombo:L.maxCombo,t:L.t};
}
const base=runSky(60,42);
for(const f of[30,60,120,144]){const r=runSky(f,42);ok(`하늘: ${f}fps 실제 플레이 시간 60초`,Math.abs(r.real-60)<0.05,`${r.real.toFixed(3)}초`);
  ok(`하늘: ${f}fps 결과가 60fps와 완전히 같음`,r.score===base.score&&r.spawned===base.spawned,`점수 ${r.score}, 생성 ${r.spawned}`);}
{const r=runSky(60,42,true);ok('하늘: 불규칙한 프레임(지연 섞임)에서도 같은 결과',r.score===base.score&&Math.abs(r.real-60)<0.05,`점수 ${r.score}, ${r.real.toFixed(3)}초`);}
{const r=runSky(12,42);ok('하늘: 12fps 저사양에서도 실제 60초',Math.abs(r.real-60)<0.1,`${r.real.toFixed(3)}초`);}
{const L=new SkyLogic(RULES.sky,RULES.common);ok('하늘: 게임 세계 크기는 화면과 무관하게 360×560 고정',L.H===560&&L.cfg.worldWidth===360);
 const fit=(w,h)=>{const s=Math.min(w/360,h/560);return s;};
 ok('하늘: 화면 크기가 달라도 보이는 세계는 비율만 다름(가로·세로 모두 들어감)',[[374,420],[374,600],[340,700],[460,520]].every(([w,h])=>360*fit(w,h)<=w+0.01&&560*fit(w,h)<=h+0.01));}
ok('하늘 규칙: 5레인·60초 (장난감 90초)·분유 3회·최대 3배',RULES.sky.lanes===5&&RULES.sky.timeLimit===60&&RULES.sky.milkCount===3&&RULES.sky.comboCap===3&&RULES.toy.timeLimit===90);
{const L=new SkyLogic(RULES.sky,RULES.common,mulberry32(1));L.combo=50;ok('하늘: 콤보가 아무리 커도 배율은 3배',Scoring.comboMultiplier(50,RULES.sky.comboStep,RULES.sky.comboCap)===3);}
{const L=new SkyLogic(RULES.sky,RULES.common,mulberry32(3));L.addAt('obstacle','storm',2,100);L.combo=7;L.useMilk();ok('하늘: 분유 → 장애물 제거, 콤보 유지, 남은 횟수 2',L.entities.every(e=>e.kind!=='obstacle')&&L.combo===7&&L.milk===2);
 L.useMilk();L.useMilk();ok('하늘: 분유 4번째는 쓸 수 없음',L.useMilk()===false&&L.milk===0);}
{const L=new SkyLogic(RULES.sky,RULES.common);for(let i=0;i<9;i++)L.moveLane(1);ok('하늘: 오른쪽 끝은 5번째 칸에서 멈춤',L.lane===4);for(let i=0;i<9;i++)L.moveLane(-1);ok('하늘: 왼쪽 끝은 1번째 칸',L.lane===0);}

/* ---------- 2. 장난감 정리 ---------- */
function runToy(fps,seed){const L=new ToyLogic(RULES.toy,RULES.common,mulberry32(seed)),st=new FixedStepper();let real=0,k=0;
  while(!L.ended&&real<120){const dt=1/fps;real+=dt;st.advance(dt,s=>{L.update(s);});if(++k%Math.round(fps*0.9)===0)L.hardDrop();}return{real,score:L.score,placed:L.placed};}
{const a=runToy(60,7),b=runToy(30,7);ok('장난감: 30fps·60fps 모두 실제 90초',Math.abs(a.real-90)<0.05&&Math.abs(b.real-90)<0.05,`${a.real.toFixed(2)} / ${b.real.toFixed(2)}`);}
{const L=new ToyLogic(RULES.toy,RULES.common);ok('장난감: 블록 7종 모두 4칸',M.TOY_PIECES.length===7&&M.TOY_PIECES.every(p=>p.cells.length===4));
 L.mode='tutorial';const y0=L.cur.y;for(let i=0;i<600;i++)L.update(1/120);ok('장난감 튜토리얼: 시간·중력이 멈춰 있음',L.t===0&&L.cur.y===y0);
 L.clearGrid();L.fillRow(L.rows-1,[5,6,7,8]);L.spawnPiece('bottle',2);L.move(1);L.move(1);L.move(1);L.hardDrop();ok('장난감 튜토리얼: 젖병으로 빈칸 채우면 한 줄 제거',L.lines===1);}

// ▼ 빨리 (누르고 있는 동안 빨리 내려오기)
{const fall=(soft,sec)=>{const L=new ToyLogic(RULES.toy,RULES.common,mulberry32(3)),y0=L.cur.y,st=new FixedStepper();if(soft)L.setSoftDrop(true);let t=0;while(t<sec){t+=1/60;st.advance(1/60,d=>L.update(d));}return{L,dy:L.cur.y-y0};};
 const n=fall(false,0.5),f=fall(true,0.5);
 ok('빨리: 0.5초 동안 보통은 0칸, 빨리는 10칸 넘게',n.dy===0&&f.dy>=10,`${n.dy} / ${f.dy}`);
 ok('빨리: 1칸당 1점 (쿵!은 2점)',f.L.score===f.dy*RULES.toy.softDropPerRow&&RULES.toy.hardDropPerRow===2,`${f.L.score} / ${f.dy}`);}
{const L=new ToyLogic(RULES.toy,RULES.common,mulberry32(3)),y0=L.cur.y;L.setSoftDrop(true);
 ok('빨리: 누르는 순간 바로 한 칸',L.cur.y===y0+1);L.setSoftDrop(false);for(let i=0;i<30;i++)L.update(1/120);ok('빨리: 떼면 원래 속도',L.cur.y===y0+1);}
{const L=new ToyLogic(RULES.toy,RULES.common,mulberry32(3));L.setSoftDrop(true);const st=new FixedStepper();let k=0;const p0=L.placed;
 while(L.placed===p0&&k<2000){st.advance(1/60,d=>L.update(d));k++;}
 ok('빨리: 바닥에 닿으면 고정 여유 뒤 놓이고, 다음 블록에서는 저절로 꺼짐',L.placed===p0+1&&L.soft===false);
 const y1=L.cur.y;for(let i=0;i<30;i++)L.update(1/120);ok('빨리: 다음 블록은 보통 속도로 시작',L.cur.y===y1);}
{const L=new ToyLogic(RULES.toy,RULES.common,mulberry32(3));L.mode='tutorial';const y0=L.cur.y,p0=L.placed;L.setSoftDrop(true);for(let i=0;i<600;i++)L.update(1/120);
 ok('빨리(튜토리얼): 시간은 멈춘 채 내려가고, 바닥에서 저절로 놓이지 않음',L.t===0&&L.cur.y>y0+5&&L.placed===p0,`${L.cur.y-y0}`);}

/* ---------- 3. 히든 ---------- */
ok('히든 최소 점수 기본값 1,000점 (2026-12-29 확정)',EVENT_DEFAULTS.hiddenMinScore===1000);
const ev={...EV};
ok('히든: 10,123 (최소 10,000) → 당첨',Scoring.isHidden(10123,ev));
ok('히든: 20,123 → 당첨',Scoring.isHidden(20123,ev));
ok('히든: 123 (최소 10,000) → 아님',!Scoring.isHidden(123,ev));
ok('히든: 123 (최소 0으로 설정) → 당첨',Scoring.isHidden(123,{...ev,hiddenMinScore:0}));
ok('히든: 10,124 / 10,012 / 1,123(최소 미달) → 아님',!Scoring.isHidden(10124,ev)&&!Scoring.isHidden(10012,ev)&&!Scoring.isHidden(1123,ev));
ok('히든: 10,607 · 10,103 (엄마·아빠 생일) → 당첨',Scoring.isHidden(10607,ev)&&Scoring.isHidden(10103,ev));
ok('히든: 30,607 · 20,103 → 당첨, 어느 생일인지 구분',Scoring.hiddenCode(30607,ev).code==='607'&&Scoring.hiddenCode(20103,ev).code==='103'&&Scoring.hiddenCode(10123,ev).code==='123');
ok('히든(끝 세 자리): 11,123 · 12,607 · 15,103 도 당첨',Scoring.isHidden(11123,ev)&&Scoring.isHidden(12607,ev)&&Scoring.isHidden(15103,ev));
ok('히든: 607 · 103 (최소 10,000) → 아님, 최소 0이면 당첨',!Scoring.isHidden(607,ev)&&!Scoring.isHidden(103,ev)&&Scoring.isHidden(607,{...ev,hiddenMinScore:0}));
ok('히든: 10,608 · 10,130 · 16,070 · 11,030 → 아님',[10608,10130,16070,11030].every(x=>!Scoring.isHidden(x,ev)));
ok('히든 후보 목록: 세 생일 모두 잡고 코드 표시',Awards.hiddenCandidates([{pid:'A',score:10123,at:1},{pid:'B',score:10607,at:2},{pid:'C',score:20103,at:3},{pid:'D',score:10124,at:4}],ev).map(c=>c.code).join()==='123,607,103');
{const L=new ToyLogic(RULES.toy,RULES.common);L.score=10123;ok('히든: 결과 점수는 로직 점수 그대로(보정 없음)',L.getResult().score===10123);}
{const src=html;ok('히든: 코드 어디에도 점수를 0123에 맞추는 보정 없음',!/score\s*[+\-]?=\s*[^;]*(hiddenSuffix|suffix)/.test(src)&&!/Math\.round\(score\/10000\)/.test(src));}

/* ---------- 4. 개발 설정과 행사 규칙 ---------- */
ok('규칙: 행사 규칙은 얼려 있어 바꿀 수 없음',(()=>{try{RULES.sky.lanes=9;}catch(e){}return RULES.sky.lanes===5&&Object.isFrozen(RULES.sky);})());
{const c=deepClone(RULES);ok('규칙: 복사본이 같으면 공식 판',isOfficialConfig(c));c.sky.milkCount=9;ok('규칙: 한 값이라도 바꾸면 공식 판 아님 → 등록 금지',!isOfficialConfig(c));}


/* ---------- 7. 하늘: 떨어지는 물체끼리 겹치지 않음 ---------- */
{let overl=0,overlMag=0,checks=0,spawned=0;const samples=[];
 for(let seed=1;seed<=30;seed++){const L=new SkyLogic(RULES.sky,RULES.common,mulberry32(seed)),st=new FixedStepper();let bot=0;
  while(!L.ended){st.advance(1/60,s=>{L.update(s);bot+=s;if(bot>=0.25){bot=0;let b=null;for(const e of L.entities)if(e.kind==='item'&&e.y<L.player.y&&(!b||e.y>b.y))b=e;if(b&&b.lane!==L.lane)L.moveLane(Math.sign(b.lane-L.lane));}
    const E=L.entities;for(let i=0;i<E.length;i++)for(let j=i+1;j<E.length;j++){checks++;const a=E[i],b=E[j],d=Math.hypot(a.x-b.x,a.y-b.y);if(d<a.r+b.r){if(L.magnet>0)overlMag++;else{overl++;if(samples.length<3)samples.push(`${a.type}/${b.type} d=${d.toFixed(0)}`);}}}});}
  spawned+=L.spawned;}
 ok('하늘: 30판 × 매 순간 검사, 떨어지는 물체끼리 겹침 0건 (자석으로 끌려오는 아이템 제외)',overl===0,`검사 ${checks.toLocaleString()}쌍, 겹침 ${overl}${samples.length?' 예: '+samples.join(', '):''}, 자석 중 ${overlMag}`);
 ok('하늘: 겹침 방지 후에도 판당 물체 수가 충분 (평균 120개 이상)',spawned/30>=120,`판당 평균 ${(spawned/30).toFixed(0)}개`);}
/* ---------- 5. 랭킹 저장소 ---------- */
(async()=>{
  const st=new LocalStore(mem()),S=new RankingService(st);
  const E=(id,pid,game,score,at)=>({id,pid,nick:'이모',tag:pid.slice(0,4),household:'',game,score,maxCombo:1,at});
  const r1=await S.submitScore(E('a1','PIDAAAA1','sky',5000,1));
  const r2=await S.submitScore(E('a2','PIDAAAA1','sky',9000,2));
  const r3=await S.submitScore(E('a3','PIDAAAA1','sky',7000,3));
  let b=await S.board('sky');
  ok('랭킹: 같은 사람 3판 → 랭킹에는 1줄',b.length===1);
  ok('랭킹: 최고 점수 9,000 유지 (낮은 7,000이 덮어쓰지 않음)',b[0].score===9000&&r2.isBest&&!r3.isBest&&r3.best===9000);
  ok('랭킹: 모든 도전 기록은 따로 남음(무제한 재도전)',(await S.scores()).length===3);
  await S.submitScore(E('a2','PIDAAAA1','sky',9000,2));await S.submitScore(E('a2','PIDAAAA1','sky',9000,2));
  ok('중복: 같은 기록을 3번 다시 보내도 1건',(await S.scores()).length===3&&(await S.board('sky')).length===1);
  await S.submitScore(E('b1','PIDBBBB1','sky',9000,5));
  b=await S.board('sky');ok('랭킹: 같은 점수면 먼저 낸 사람이 위',b[0].pid==='PIDAAAA1'&&b[1].pid==='PIDBBBB1');
  await S.submitScore(E('a9','PIDAAAA1','toy',3000,6));
  ok('랭킹: 게임별 최고 점수는 따로',(await S.board('toy'))[0].score===3000&&(await S.board('sky'))[0].score===9000);
  const F=new RankingService(new FailingStore(st));let failed=false;
  try{await F.submitScore(E('f1','PIDCCCC1','sky',99999,7));}catch(e){failed=true;}
  ok('저장 실패: 성공으로 돌려주지 않고 오류를 던짐',failed);
  ok('저장 실패: 실패한 기록은 랭킹에 없음',!(await S.board('sky')).some(r=>r.pid==='PIDCCCC1'));
  const broken=new LocalStore({getItem:()=>null,setItem:()=>{throw new Error('QuotaExceeded');},removeItem:()=>{}});
  let f2=false;try{await new RankingService(broken).submitScore(E('q1','PIDDDDD1','sky',1,1));}catch(e){f2=true;}
  ok('저장 실패: 기기 저장 공간이 꽉 차도 실패로 표시',f2);
  let bad=false;try{await S.submitScore(E('x','PIDEEEE1','sky',-5,1));}catch(e){bad=true;}
  ok('잘못된 점수(음수)는 거부',bad);
  await S.submitMessage({id:'m1',pid:'PIDAAAA1',nick:'이모',tag:'PIDA',msg:'유주야 축하해',at:9});
  ok('한마디: 점수와 따로 저장',(await S.messages()).length===1&&(await S.scores()).length===5);
  let mf=false;try{await S.submitMessage({id:'m2',pid:'P',msg:'  '});}catch(e){mf=true;}ok('한마디: 빈 메시지 거부',mf);
  const D=new RankingService(st,'dev_');await D.submitScore(E('d1','PIDZZZZ1','sky',99999,1));
  ok('개발 모드 기록은 행사 랭킹과 분리',!(await S.board('sky')).some(r=>r.pid==='PIDZZZZ1')&&(await D.board('sky')).length===1);

  /* ---------- 6. 시상: 가정당 중복 제외 ---------- */
  const players=[{pid:'P1',nick:'엄마',tag:'P1',household:'김민수네'},{pid:'P2',nick:'아빠',tag:'P2',household:'김민수네'},{pid:'P3',nick:'이모',tag:'P3',household:''},{pid:'P4',nick:'삼촌',tag:'P4',household:'박네'},{pid:'P5',nick:'친구',tag:'P5',household:''}];
  const hhOf=Awards.householdOf(players,{P5:'박네'});
  const boards={sky:[{pid:'P1',nick:'엄마',tag:'P1',score:900},{pid:'P2',nick:'아빠',tag:'P2',score:800},{pid:'P3',nick:'이모',tag:'P3',score:700},{pid:'P4',nick:'삼촌',tag:'P4',score:600}],
    toy:[{pid:'P2',nick:'아빠',tag:'P2',score:500},{pid:'P5',nick:'친구',tag:'P5',score:400},{pid:'P3',nick:'이모',tag:'P3',score:300}]};
  const scores=[{pid:'P5',nick:'친구',tag:'P5',game:'toy',score:10123,at:5}];
  const r=Awards.propose({boards,scores,ev:{...EV},hhOf});
  const keys=r.awards.map(a=>a.key+':'+a.pid).join(' ');
  ok('시상: 히든 먼저 → 박네(P5) 히든',r.awards[0].pid==='P5'&&r.awards[0].kind==='hidden',keys);
  ok('시상: 같은 김민수네 아빠(P2)는 엄마(P1)가 받아서 제외',!r.awards.some(a=>a.pid==='P2')&&r.skipped.some(s=>s.pid==='P2'),keys);
  ok('시상: 박네 삼촌(P4)은 관리자가 지정한 같은 가정이라 제외',!r.awards.some(a=>a.pid==='P4'));
  ok('시상: 하늘 1등 엄마, 2등 이모 (빈자리는 다음 사람에게)',r.awards.find(a=>a.key==='sky-1').pid==='P1'&&r.awards.find(a=>a.key==='sky-2').pid==='P3',keys);
  ok('시상: 한 가정 한 개 규칙을 2개로 바꾸면 아빠도 수상',Awards.propose({boards,scores,ev:{...EV,maxAwardsPerHousehold:2},hhOf}).awards.some(a=>a.pid==='P2'));
  ok('히든 후보: 끝자리 0123이지만 최소 미달은 당첨 아님',Awards.hiddenCandidates([{pid:'X',score:123,at:1}],{...EV}).every(c=>!c.qualifies));
  const lot=Awards.drawLottery({players,scores:[{pid:'P1'},{pid:'P3'},{pid:'P5'}],awardedHouseholds:new Set(['김민수네']),hhOf,rng:()=>0.99});
  ok('추첨: 이미 상 받은 가정과 기록 없는 사람은 제외',lot.poolSize===2&&lot.pick.pid!=='P1',`후보 ${lot.poolSize}명, 당첨 ${lot.pick.pid}`);
  ok('추첨: 후보가 없으면 null',Awards.drawLottery({players,scores:[],awardedHouseholds:new Set(),hhOf,rng:Math.random})===null);

  console.log(out.join('\n'));console.log(`\n통과 ${pass} / 실패 ${fail}`);process.exit(fail?1:0);
})();
