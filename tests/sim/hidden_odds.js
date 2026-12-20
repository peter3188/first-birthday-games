const path=require('path');const ROOT=path.resolve(__dirname,'../..');const OUT=path.join(__dirname,'out');
const fs=require('fs');const html=fs.readFileSync(process.argv[2]||path.join(ROOT,'index.html'),'utf8');const cut=(a,b)=>html.split(a)[1].split(b)[0];
const {EVENT_DEFAULTS:EV,Scoring}=new Function(cut('// <logic>','// </logic>')+';return {EVENT_DEFAULTS,Scoring};')();
const load=fs=>[].concat(...fs.map(f=>JSON.parse(require('fs').readFileSync(path.join(OUT,f))).scores));
const G={sky:load(['s1.json','s2.json']),toy:load(['t1.json','t2.json'])};
const pct=(a,p)=>{const s=a.slice().sort((x,y)=>x-y);return s[Math.floor(p*(s.length-1))];};
for(const min of [10000,0]){
  const ev={...EV,hiddenMinScore:min};console.log(`\n=== 최소 점수 ${min.toLocaleString()} ===`);
  for(const g of ['sky','toy']){
    const S=G[g],wins=[];S.forEach((s,i)=>{if(Scoring.isHidden(s,ev))wins.push({i:i+1,s,code:Scoring.hiddenCode(s,ev).code});});
    const gaps=wins.map((w,k)=>w.i-(k?wins[k-1].i:0));
    const byCode={};wins.forEach(w=>byCode[w.code]=(byCode[w.code]||0)+1);
    console.log(`${g==='sky'?'하늘 여행':'장난감 정리'}: ${S.length.toLocaleString()}판 중 당첨 ${wins.length}번 → 평균 ${wins.length?Math.round(S.length/wins.length):'-'}판에 1번 | 첫 당첨 ${wins[0]?wins[0].i+'판째 ('+wins[0].s.toLocaleString()+'점)':'없음'} | 당첨 사이 간격 중간값 ${gaps.length?pct(gaps,.5):'-'}판, 최소 ${gaps.length?Math.min(...gaps):'-'}, 최대 ${gaps.length?Math.max(...gaps):'-'} | 코드별 ${JSON.stringify(byCode)}`);
    if(min===10000)console.log(`   점수 분포: 하위25% ${pct(S,.25).toLocaleString()} · 중간 ${pct(S,.5).toLocaleString()} · 상위25% ${pct(S,.75).toLocaleString()} · 최고 ${Math.max(...S).toLocaleString()} · 1만점 이상 ${(100*S.filter(x=>x>=10000).length/S.length).toFixed(1)}%`);
    if(wins.length&&min===10000)console.log('   당첨 점수: '+wins.slice(0,8).map(w=>w.s.toLocaleString()).join(', '));
  }
  // 행사 시뮬레이션: 하객 100명 × 3판(두 게임 반반) = 300판, 실제 기록에서 순서대로 잘라 반복
  const ev2=ev;let events=0,withWin=0,totalWins=0;const all=[];const n=Math.min(G.sky.length,G.toy.length*2);
  for(let i=0;i<n;i++){all.push(G.sky[i]);if(i%2===0)all.push(G.toy[i/2]);}
  for(let k=0;k+300<=all.length;k+=300){events++;const w=all.slice(k,k+300).filter(s=>Scoring.isHidden(s,ev2)).length;totalWins+=w;if(w)withWin++;}
  console.log(`행사 300판 ${events}회 재현: 당첨자 나온 행사 ${withWin}회 (${(100*withWin/events).toFixed(0)}%), 행사당 평균 당첨 ${(totalWins/events).toFixed(2)}명`);
}
