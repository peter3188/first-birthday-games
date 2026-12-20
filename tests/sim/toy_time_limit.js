const path=require('path');const ROOT=path.resolve(__dirname,'../..');const OUT=path.join(__dirname,'out');
const fs=require('fs');const html=fs.readFileSync(process.argv[2]||path.join(ROOT,'index.html'),'utf8');const cut=(a,b)=>html.split(a)[1].split(b)[0];
const {RULES,EVENT_DEFAULTS:EV,Scoring,ToyLogic,FixedStepper,mulberry32,rotInBox}=new Function(cut('// <logic>','// </logic>')+';return {RULES,EVENT_DEFAULTS,Scoring,ToyLogic,FixedStepper,mulberry32,rotInBox};')();
function play(seed,T,skill){ // skill: 'beg' 초보(1.2~2초에 한 블록, 30% 대충) / 'mid' 보통(0.9~1.4초, 10% 대충)
  const L=new ToyLogic(RULES.toy,{timeLimit:T},mulberry32(seed)),st=new FixedStepper(),r=mulberry32(seed*7+3);
  const [a,b,sloppy]=skill==='beg'?[1.2,0.8,0.3]:[0.9,0.5,0.1];let think=1.5,next=a+r()*b;
  while(!L.ended){st.advance(1/60,s=>{L.update(s);think+=s;});
    if(think>=next&&L.cur){think=0;next=a+r()*b;let best=-1e9,plan=null,cells=L.cur.cells;const careless=r()<sloppy;
      for(let k=0;k<4;k++){for(let x=-3;x<L.cols;x++){if(L._collide(cells,x,L.cur.y))continue;let y=L.cur.y;while(!L._collide(cells,x,y+1))y++;
        const g=L.grid.map(rw=>rw.map(Boolean));let ok=true;for(const[cx,cy]of cells){if(y+cy<0){ok=false;break;}g[y+cy][x+cx]=true;}if(!ok)continue;
        let lines=g.filter(rw=>rw.every(Boolean)).length,holes=0,h=0;for(let c=0;c<L.cols;c++){let seen=false;for(let rr=0;rr<L.rows;rr++){if(g[rr][c]){if(!seen)h+=L.rows-rr;seen=true;}else if(seen)holes++;}}
        const sc=lines*10-holes*4-h*0.3+(careless?r()*100:r()*0.5);if(sc>best){best=sc;plan={k,x};}}cells=rotInBox(cells,L.cur.def.size);}
      if(plan){for(let i=0;i<plan.k;i++)L.rotate();let n=0;while(L.cur.x<plan.x&&n++<12)L.move(1);n=0;while(L.cur.x>plan.x&&n++<12)L.move(-1);L.hardDrop();}}}
  return{score:L.score,lines:L.lines,placed:L.placed,full:L.resets};}
const med=a=>{const s=a.slice().sort((x,y)=>x-y);return s[Math.floor(s.length/2)];};
const N=1500;
for(const skill of['beg','mid'])for(const T of[60,90,120]){
  const R=[];for(let i=1;i<=N;i++)R.push(play(i,T,skill));
  const zero=R.filter(r=>r.lines===0).length/N;
  const hid=m=>R.filter(r=>Scoring.isHidden(r.score,{...EV,hiddenMinScore:m})).length;
  console.log(`${skill==='beg'?'초보':'보통'} ${T}초: 놓은 블록 ${med(R.map(r=>r.placed))}개 · 지운 줄 ${med(R.map(r=>r.lines))}줄 · 한 줄도 못 지운 판 ${(zero*100).toFixed(0)}% · 판 가득 참 평균 ${(R.reduce((a,r)=>a+r.full,0)/N).toFixed(2)}번 · 점수 중간 ${med(R.map(r=>r.score)).toLocaleString()} · 히든(최소1000) ${hid(1000)}/${N}판`);
}
