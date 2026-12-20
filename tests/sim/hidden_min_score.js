const path=require('path');const ROOT=path.resolve(__dirname,'../..');const OUT=path.join(__dirname,'out');
const fs=require('fs');const html=fs.readFileSync(process.argv[2]||path.join(ROOT,'index.html'),'utf8');const cut=(a,b)=>html.split(a)[1].split(b)[0];
const {EVENT_DEFAULTS:EV,Scoring}=new Function(cut('// <logic>','// </logic>')+';return {EVENT_DEFAULTS,Scoring};')();
const load=f=>[].concat(...f.map(x=>JSON.parse(fs.readFileSync(path.join(OUT,x))).scores));
const sky=load(['s1.json','s2.json']),toy=load(['t1.json','t2.json']);const all=[];for(let i=0;i<sky.length;i++){all.push(sky[i]);if(i%2===0)all.push(toy[i/2]);}
for(const min of [0,1000,3000,5000,7000,10000]){const ev={...EV,hiddenMinScore:min};
  const ws=sky.filter(s=>Scoring.isHidden(s,ev)).length,wt=toy.filter(s=>Scoring.isHidden(s,ev)).length;
  let e=0,w=0,t=0;for(let k=0;k+300<=all.length;k+=300){e++;const n=all.slice(k,k+300).filter(s=>Scoring.isHidden(s,ev)).length;t+=n;if(n)w++;}
  console.log(`최소 ${String(min).padStart(5)}: 하늘 ${ws?Math.round(sky.length/ws)+'판에 1번':'없음'} | 장난감 ${wt?Math.round(toy.length/wt)+'판에 1번':'없음'} | 행사(300판) 당첨자 나올 확률 ${(100*w/e).toFixed(0)}%, 평균 ${(t/e).toFixed(2)}명`);}
