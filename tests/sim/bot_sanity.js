const path=require('path');const ROOT=path.resolve(__dirname,'../..');const OUT=path.join(__dirname,'out');
const fs=require('fs');const html=fs.readFileSync(process.argv[2]||path.join(ROOT,'index.html'),'utf8');const cut=(a,b)=>html.split(a)[1].split(b)[0];
const {RULES,ToyLogic,FixedStepper,mulberry32,rotInBox}=new Function(cut('// <logic>','// </logic>')+';return {RULES,ToyLogic,FixedStepper,mulberry32,rotInBox};')();
let rotFail=0,mismatch=0,tot=0;
function play(seed){const L=new ToyLogic(RULES.toy,{timeLimit:60},mulberry32(seed)),st=new FixedStepper();let think=0;
  while(!L.ended){st.advance(1/60,s=>{L.update(s);think+=s;});
    if(think>=1&&L.cur){think=0;let best=-1e9,plan=null,cells=L.cur.cells;
      for(let k=0;k<4;k++){for(let x=-3;x<L.cols;x++){if(L._collide(cells,x,L.cur.y))continue;let y=L.cur.y;while(!L._collide(cells,x,y+1))y++;
        const g=L.grid.map(rw=>rw.map(Boolean));let ok=true;for(const[cx,cy]of cells){if(y+cy<0){ok=false;break;}g[y+cy][x+cx]=true;}if(!ok)continue;
        let lines=g.filter(rw=>rw.every(Boolean)).length,holes=0,h=0;for(let c=0;c<L.cols;c++){let seen=false;for(let rr=0;rr<L.rows;rr++){if(g[rr][c]){if(!seen)h+=L.rows-rr;seen=true;}else if(seen)holes++;}}
        const sc=lines*10-holes*4-h*0.3;if(sc>best){best=sc;plan={k,x,cells:JSON.stringify(cells)};}}cells=rotInBox(cells,L.cur.def.size);}
      if(plan){tot++;for(let i=0;i<plan.k;i++)if(!L.rotate())rotFail++;if(JSON.stringify(L.cur.cells)!==plan.cells)mismatch++;
        let n=0;while(L.cur.x<plan.x&&n++<12)L.move(1);n=0;while(L.cur.x>plan.x&&n++<12)L.move(-1);L.hardDrop();}}}
  return L.lines;}
const r=[];for(let i=1;i<=30;i++)r.push(play(i));
console.log('정확한 봇(1초에 1블록, 실수 없음) 30판 지운 줄:',r.join(','),'| 회전 실패',rotFail,'/ 모양 불일치',mismatch,'/',tot);
