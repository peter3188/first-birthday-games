const path=require('path');const ROOT=path.resolve(__dirname,'../..');const OUT=path.join(__dirname,'out');
// 실제 게임 로직(index.html)을 그대로 돌려, 히든(끝 세 자리 123/607/103)이 몇 판째에 나오는지 센다
const fs=require('fs');const html=fs.readFileSync(process.argv[2]||path.join(ROOT,'index.html'),'utf8');const cut=(a,b)=>html.split(a)[1].split(b)[0];
const M=new Function(cut('// <logic>','// </logic>')+';return {RULES,EVENT_DEFAULTS,Scoring,SkyLogic,ToyLogic,FixedStepper,mulberry32,rotInBox};')();
const {RULES,EVENT_DEFAULTS:EV,Scoring,SkyLogic,ToyLogic,FixedStepper,mulberry32,rotInBox}=M;
const game=process.argv[3],N=+process.argv[4],start=+process.argv[5]||1;
function sky(seed){ // 사람 흉내: 0.35초마다 판단, 80%만 반응, 장애물이 내 줄 바로 앞이면 30% 확률로 분유
  const L=new SkyLogic(RULES.sky,RULES.common,mulberry32(seed)),st=new FixedStepper(),r=mulberry32(seed*7+1);let bot=0;
  while(!L.ended)st.advance(1/60,s=>{L.update(s);bot+=s;if(bot>=0.35){bot=0;
    if(L.dangerAhead&&r()<0.3)L.useMilk();
    let b=null;for(const e of L.entities)if(e.kind==='item'&&e.y<L.player.y&&(!b||e.y>b.y))b=e;if(b&&b.lane!==L.lane&&r()<0.8)L.moveLane(Math.sign(b.lane-L.lane));}});
  return L.score;}
function toy(seed){ // 초보 흉내: 1.2~2초마다 한 블록, 괜찮은 자리를 고르되 30%는 대충 둠
  const L=new ToyLogic(RULES.toy,RULES.common,mulberry32(seed)),st=new FixedStepper(),r=mulberry32(seed*7+3);let think=1.5,next=1.2+r()*0.8;
  while(!L.ended){st.advance(1/60,s=>{L.update(s);think+=s;});
    if(think>=next&&L.cur){think=0;next=1.2+r()*0.8;let best=-1e9,plan=null,cells=L.cur.cells;const careless=r()<0.3;
      for(let k=0;k<4;k++){for(let x=-3;x<L.cols;x++){if(L._collide(cells,x,L.cur.y))continue;let y=L.cur.y;while(!L._collide(cells,x,y+1))y++;
        const g=L.grid.map(row=>row.map(Boolean));let ok=true;for(const[cx,cy]of cells){if(y+cy<0){ok=false;break;}g[y+cy][x+cx]=true;}if(!ok)continue;
        let lines=g.filter(rw=>rw.every(Boolean)).length,holes=0,h=0;for(let c=0;c<L.cols;c++){let seen=false;for(let rr=0;rr<L.rows;rr++){if(g[rr][c]){if(!seen)h+=L.rows-rr;seen=true;}else if(seen)holes++;}}
        const sc=lines*10-holes*4-h*0.3+(careless?r()*100:r()*0.5);if(sc>best){best=sc;plan={k,x};}}cells=rotInBox(cells,L.cur.def.size);}
      if(plan){for(let i=0;i<plan.k;i++)L.rotate();let n=0;while(L.cur.x<plan.x&&n++<12)L.move(1);n=0;while(L.cur.x>plan.x&&n++<12)L.move(-1);L.hardDrop();}}}
  return L.score;}
const f=game==='sky'?sky:toy,t0=Date.now(),scores=[];
for(let i=0;i<N;i++)scores.push(f(start+i));
console.log(JSON.stringify({game,N,start,ms:Date.now()-t0,scores}));
