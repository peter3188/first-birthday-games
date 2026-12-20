const path=require('path');const ROOT=path.resolve(__dirname,'../..');const OUT=path.join(__dirname,'out');
const fs=require('fs');const html=fs.readFileSync(process.argv[2]||path.join(ROOT,'index.html'),'utf8');const cut=(a,b)=>html.split(a)[1].split(b)[0];
const M=new Function(cut('// <logic>','// </logic>')+';return {RULES,SkyLogic,ToyLogic,FixedStepper,mulberry32};')();
const {RULES,SkyLogic,ToyLogic,FixedStepper,mulberry32}=M;const N=300;
function sky(seed){const L=new SkyLogic(RULES.sky,RULES.common,mulberry32(seed)),st=new FixedStepper();let bot=0,r=mulberry32(seed+7);
 while(!L.ended)st.advance(1/60,s=>{L.update(s);bot+=s;if(bot>=0.35){bot=0;let b=null;for(const e of L.entities)if(e.kind==='item'&&e.y<L.player.y&&(!b||e.y>b.y))b=e;if(b&&b.lane!==L.lane&&r()<0.8)L.moveLane(Math.sign(b.lane-L.lane));}});return L.score;}
const s=[];for(let i=1;i<=N;i++)s.push(sky(i));
const over=s.filter(x=>x>=10000).length/N;
const p1=over*3/1000,p0=3/1000,f=p=>(100*(1-Math.pow(1-p,300))).toFixed(0);console.log(`1만점 이상 ${(over*100).toFixed(0)}% | 끝3자리·최소1만: 1/${Math.round(1/p1)} (300판 중 당첨자 나올 확률 ${f(p1)}%) | 끝3자리·최소0: 1/${Math.round(1/p0)} (${f(p0)}%)`);
