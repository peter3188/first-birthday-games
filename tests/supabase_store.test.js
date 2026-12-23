// SupabaseStore 테스트: 실제 서버 대신 같은 모양의 가짜 클라이언트로 검사
//   가짜 클라이언트는 0001_init.sql 의 규칙(본인 확인, 외래 키, 점수 상한, 관리자 권한, best 트리거, 1000줄 페이지)을 흉내 냄
//   실제 Supabase 권한 검사는 supabase/tests/rls_test.py (로컬 PostgreSQL) 에서 따로 확인
const fs=require('fs'),path=require('path');
const html=fs.readFileSync(process.argv[2]||path.resolve(__dirname,'../index.html'),'utf8');
const cut=(a,b)=>html.split(a)[1].split(b)[0];
const M=new Function(cut('// <logic>','// </logic>')+cut('// <service>','// </service>')+';return {SupabaseStore,OfflineStore,RankingService,EVENT_DEFAULTS,Awards};')();
const {SupabaseStore,OfflineStore,RankingService}=M;
let pass=0,fail=0;const out=[];
const ok=(n,c,i='')=>{c?pass++:fail++;out.push(`${c?'PASS':'FAIL'}  ${n}${i&&!c?'  ('+i+')':''}`);};

/* ---------- 가짜 Supabase ---------- */
class FakeDB{
  constructor(){this.t={players:[],player_private:[],scores:[],best:[],messages:[],settings:[{key:'event',data:{hiddenMinScore:10000}}],households:[],awards:[],draws:[]};this.admins=new Set();this.uid=null;this.calls=0;this.clock=1000;}
  client(){const db=this;return{from:t=>new Q(db,t),rpc:fn=>Promise.resolve(fn==='is_admin'?{data:db.admins.has(db.uid),error:null}:{data:null,error:{message:'no fn'}})};}
}
const E=(code,message)=>({data:null,error:{code,message}});
class Q{
  constructor(db,t){this.db=db;this.t=t;this.op='select';this.f=[];this.ord=null;this.rng=null;this.single=false;}
  select(c){this.cols=c||'*';return this;} eq(k,v){this.f.push([k,v]);return this;} order(k,o){this.ord=[k,!(o&&o.ascending===false)];return this;}
  range(a,b){this.rng=[a,b];return this;} maybeSingle(){this.single=true;return this;}
  upsert(row,o){this.op='upsert';this.row=row;this.o=o||{};return this;} delete(){this.op='delete';return this;} update(r){this.op='update';this.row=r;return this;}
  then(res,rej){try{res(this.run());}catch(e){rej(e);}}
  admin(){return this.db.admins.has(this.db.uid);}
  run(){
    const db=this.db,T=db.t,uid=db.uid;db.calls++;
    if(this.op==='upsert'){
      const r=Object.assign({},this.row),key=this.o.onConflict||'id';
      const own={players:'pid',player_private:'pid',scores:'pid',messages:'pid'}[this.t];
      if(own){if(!uid)return E('42501','new row violates row-level security policy');if(r[own]==null)r[own]=uid;if(r[own]!==uid)return E('42501','new row violates row-level security policy');}
      if(['settings','households','awards','draws'].includes(this.t)&&!this.admin())return E('42501','new row violates row-level security policy');
      if(this.t==='best')return E('42501','new row violates row-level security policy');
      if(['scores','messages','player_private'].includes(this.t)&&!T.players.some(p=>p.pid===r.pid))return E('23503','violates foreign key constraint');
      if(this.t==='scores'&&(r.score<0||(r.game==='sky'&&r.score>50000)||(r.game==='toy'&&r.score>150000)||!['sky','toy'].includes(r.game)))return E('23514','violates check constraint "score_cap"');
      if(this.t==='messages'&&!String(r.msg||'').trim())return E('23514','violates check constraint');
      if(this.t==='scores'||this.t==='messages')r.created_at=new Date(db.clock++*1000).toISOString();
      if(this.t==='draws'&&!r.created_at)r.created_at=new Date(db.clock++*1000).toISOString();
      if(this.t==='messages'){const pl=T.players.find(x=>x.pid===r.pid)||{};r.nick=pl.nick||'';r.tag=pl.tag||'';r.hidden=false;}
      const i=T[this.t].findIndex(x=>x[key]===r[key]);
      if(i>=0){if(this.o.ignoreDuplicates)return{data:null,error:null};T[this.t][i]=Object.assign(T[this.t][i],r);}
      else{T[this.t].push(r);
        if(this.t==='scores'){const b=T.best.find(x=>x.pid===r.pid&&x.game===r.game);
          if(!b)T.best.push({pid:r.pid,game:r.game,score:r.score,score_id:r.id,achieved_at:r.created_at});
          else if(r.score>b.score)Object.assign(b,{score:r.score,score_id:r.id,achieved_at:r.created_at});}}
      return{data:null,error:null};
    }
    if(this.op==='update'){ // 0004: 한마디 숨기기만, 관리자만
      if(this.t!=='messages'||!this.admin()||Object.keys(this.row).some(k=>k!=='hidden'))return E('42501','permission denied');
      T.messages.filter(x=>this.f.every(([k,v])=>x[k]===v)).forEach(x=>{x.hidden=!!this.row.hidden;});return{data:null,error:null};}
    if(this.op==='delete'){if(this.t==='messages')return E('42501','permission denied for table messages'); // 한마디는 아무도 못 지움
      if(!this.admin())return{data:null,error:null};const gone=T[this.t].filter(x=>this.f.every(([k,v])=>x[k]===v));T[this.t]=T[this.t].filter(x=>!gone.includes(x));
      if(this.t==='scores')gone.forEach(g=>{ // 최고 기록 다시 계산 (0004 트리거 흉내)
        T.best=T.best.filter(b=>!(b.pid===g.pid&&b.game===g.game));const top=T.scores.filter(x=>x.pid===g.pid&&x.game===g.game).sort((a,b)=>b.score-a.score||(a.created_at>b.created_at?1:-1))[0];
        if(top)T.best.push({pid:top.pid,game:top.game,score:top.score,score_id:top.id,achieved_at:top.created_at});});
      return{data:null,error:null};}
    // select (RLS: 본인·관리자만 보이는 표)
    let rows;
    if(this.t==='leaderboard')rows=T.best.map(b=>{const p=T.players.find(x=>x.pid===b.pid)||{};return Object.assign({},b,{nick:p.nick,tag:p.tag});});
    else rows=T[this.t].map(x=>Object.assign({},x));
    if(['scores','messages','player_private'].includes(this.t)&&!this.admin())rows=rows.filter(x=>x.pid===uid);
    if(['households','awards','draws'].includes(this.t)&&!this.admin())rows=[];
    if(this.cols&&this.cols.includes('players(nick,tag)'))rows=rows.map(x=>{const p=T.players.find(y=>y.pid===x.pid);return Object.assign(x,{players:p?{nick:p.nick,tag:p.tag}:null});});
    rows=rows.filter(x=>this.f.every(([k,v])=>x[k]===v));
    if(this.ord){const[k,asc]=this.ord;rows.sort((a,b)=>(a[k]>b[k]?1:a[k]<b[k]?-1:0)*(asc?1:-1));}
    if(this.rng)rows=rows.slice(this.rng[0],this.rng[1]+1);
    if(this.single)return{data:rows[0]||null,error:null};
    return{data:rows,error:null};
  }
}

(async()=>{
  const db=new FakeDB(),S=new RankingService(new SupabaseStore(db.client()));
  const A='aaaaaaaa-0000-0000-0000-000000000001',B='bbbbbbbb-0000-0000-0000-000000000002',ADM='cccccccc-0000-0000-0000-000000000003';
  db.admins.add(ADM);
  const ent=(id,pid,game,score,extra={})=>Object.assign({id,pid,nick:pid===A?'이모':'삼촌',tag:pid.slice(0,4).toUpperCase(),household:pid===A?'김민수네':'',game,score,maxCombo:2,hiddenAtPlay:false,hiddenCode:'',hiddenMinAtPlay:10000,at:Date.now()},extra);

  db.uid=A;
  const r1=await S.submitScore(ent('s1',A,'sky',5000));
  ok('처음 기록: 하객 정보가 먼저 저장돼 외래 키 오류 없이 등록',r1.isBest&&db.t.players.length===1&&db.t.scores.length===1);
  ok('가족 이름은 따로(player_private) 저장',db.t.player_private[0].household==='김민수네'&&db.t.players[0].household===undefined);
  const r2=await S.submitScore(ent('s2',A,'sky',3000));
  ok('낮은 점수: "내 최고 기록 5,000점이 남아요"',!r2.isBest&&r2.best===5000,JSON.stringify(r2));
  const r3=await S.submitScore(ent('s3',A,'sky',9000));
  ok('높은 점수: 서버 트리거가 이미 갱신해도 "내 최고 기록" 으로 인식',r3.isBest&&r3.best===9000,JSON.stringify(r3));
  const r4=await S.submitScore(ent('s3',A,'sky',9000));
  ok('같은 기록 재전송: 1건만, 결과도 같음',db.t.scores.length===3&&r4.isBest,String(db.t.scores.length));
  ok('저장 종류가 server 로 표시',r1.kind==='server');
  let e1=null;try{await S.submitScore(ent('s4',A,'sky',60000));}catch(e){e1=e;}
  ok('점수 상한 초과는 실패로 (성공으로 표시 안 함)',e1&&e1.message==='허용되지 않는 값이에요',JSON.stringify(e1));
  let e2=null;try{await S.submitScore(ent('s5',B,'sky',100));}catch(e){e2=e;}
  ok('다른 사람 번호로 등록 시도는 권한 오류',e2&&e2.message==='저장 권한이 없어요',JSON.stringify(e2));
  await S.submitMessage({id:'m1',pid:A,nick:'이모',tag:'AAAA',household:'김민수네',msg:'유주야 축하해',game:'sky',at:1});
  ok('한마디 저장',db.t.messages.length===1&&db.t.messages[0].msg==='유주야 축하해');

  db.uid=B;
  await S.submitScore(ent('b1',B,'sky',9000));await S.submitScore(ent('b2',B,'toy',4000));
  const board=await S.board('sky');
  ok('랭킹: 1인 1줄, 같은 점수면 먼저 낸 사람(이모)이 위',board.length===2&&board[0].nick==='이모'&&board[1].nick==='삼촌'&&board[0].score===9000,board.map(b=>b.nick+b.score).join());
  ok('랭킹 줄에 가족 이름 없음',board.every(b=>!b.household));
  ok('하객 B: A 의 개별 기록·한마디는 안 보임',(await S.scores()).every(s=>s.pid===B)&&(await S.messages()).length===0);
  let e3=null;try{await S.saveSettings({hiddenMinScore:0});}catch(e){e3=e;}
  ok('하객: 운영 설정 변경은 권한 오류',e3&&e3.message==='저장 권한이 없어요');
  ok('하객도 히든 최소 점수는 읽음',(await S.settings()).hiddenMinScore===10000);

  db.uid=ADM;
  const sc=await S.scores();
  ok('관리자: 모든 기록 + 닉네임 붙여서',sc.length===5&&sc.find(s=>s.id==='s1').nick==='이모',String(sc.length));
  const pl=await S.players();
  ok('관리자: 하객 목록에 가족 이름 합쳐짐',pl.find(p=>p.pid===A).household==='김민수네'&&pl.length===2);
  ok('관리자: 한마디 모아 보기(닉네임 포함)',(await S.messages())[0].nick==='이모');
  await S.saveSettings(Object.assign({},M.EVENT_DEFAULTS,{hiddenMinScore:1000}));
  ok('관리자: 설정 저장 (생일 코드는 서버에 저장하지 않음)',db.t.settings[0].data.hiddenMinScore===1000&&!('hiddenCodes' in db.t.settings[0].data));
  ok('설정을 다시 읽어도 생일 코드 3개 유지',(await S.settings()).hiddenCodes.length===3);
  await S.setHousehold(B,'김민수네');
  ok('관리자: 가정 지정',(await S.householdOverrides())[B]==='김민수네');
  await S.saveAward({key:'sky-1',kind:'sky',rank:1,pid:A,nick:'이모',received:false,order:1});
  await S.saveAward({key:'sky-1',kind:'sky',rank:1,pid:A,nick:'이모',received:true,receivedAt:5,order:1});
  let aw=await S.awards();
  ok('관리자: 시상 확정 → 수령 확인 (같은 key 덮어쓰기)',aw.length===1&&aw[0].received===true&&aw[0].key==='sky-1');
  await S.deleteAward('sky-1');
  ok('관리자: 확정 취소(삭제)',(await S.awards()).length===0);
  await S.saveDraw({id:'d1',pid:A,poolSize:3,at:1});
  ok('관리자: 추첨 기록',(await S.draws())[0].poolSize===3);

  // 0004: 지우기는 관리자만, 한마디는 숨기기만
  const mid=db.t.messages[0].id;
  let d5=null;try{await S.store.del('messages',mid);}catch(e){d5=e;}
  ok('관리자도 한마디는 지울 수 없음',d5&&db.t.messages.length===1);
  await S.setMessageHidden(mid,true);
  ok('관리자: 한마디 숨기기',(await S.messages())[0].hidden===true&&db.t.messages.length===1);
  await S.setMessageHidden(mid,false);
  ok('관리자: 숨긴 한마디 다시 보이기',(await S.messages())[0].hidden===false);
  db.uid=A;let d6=null;try{await S.setMessageHidden(mid,true);}catch(e){d6=e;}
  ok('하객: 한마디 숨기기는 권한 오류',d6&&d6.message==='저장 권한이 없어요'&&db.t.messages[0].hidden===false);
  const before=db.t.scores.length;await S.deleteScores(B,'sky');
  ok('하객: 기록 지우기는 아무것도 안 지워짐',db.t.scores.length===before);
  db.uid=ADM;
  const nA=(await S.scores()).filter(s=>s.pid===A&&s.game==='sky').length;
  const gone=await S.deleteScores(A,'sky');
  ok('관리자: 한 사람의 한 게임 기록 모두 지우기',gone===nA&&!db.t.scores.some(s=>s.pid===A&&s.game==='sky'),`${gone}/${nA}`);
  ok('지우면 그 게임 랭킹에서 빠짐',!(await S.board('sky')).some(r=>r.pid===A));
  ok('다른 게임 기록·한마디는 그대로',db.t.messages.length===1&&(await S.board('sky')).some(r=>r.pid===B));

  // 1000줄 넘는 목록 (서버는 한 번에 1000줄까지만 줌)
  for(let i=0;i<2500;i++){const pid=`p${String(i).padStart(4,'0')}`;db.t.players.push({pid,nick:'n'+i,tag:'T'});db.t.best.push({pid,game:'toy',score:i,score_id:'x'+i,achieved_at:new Date(i*1000).toISOString()});}
  ok('랭킹 2,500명도 빠짐없이 (1,000줄씩 나눠 받기)',(await S.board('toy')).length===2501);

  // 연결 안 될 때
  const off=new RankingService(new OfflineStore('서버에 연결하지 못했어요'));
  let e4=null;try{await off.submitScore(ent('o1',A,'sky',100));}catch(e){e4=e;}
  ok('서버 연결 실패: 성공으로 표시하지 않고 오류',e4&&e4.code==='offline');
  let e5=null;try{await off.board('sky');}catch(e){e5=e;}
  ok('서버 연결 실패: 랭킹도 "불러오지 못함"으로 (빈 랭킹으로 속이지 않음)',e5&&e5.code==='offline');

  console.log(out.join('\n'));console.log(`\n통과 ${pass} / 실패 ${fail}`);process.exit(fail?1:0);
})().catch(e=>{console.error('테스트 오류',e);process.exit(1);});
