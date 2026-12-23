// 브라우저 테스트용 가짜 Supabase (window.supabase.createClient). 실제 서버 없이 서버 모드 화면 흐름을 검사해요.
// 데이터는 localStorage('fake.db')에 남아 #admin 으로 새로 열어도 이어져요.
// localStorage 'fake.offline'='1' 이면 모든 요청이 네트워크 오류처럼 실패해요.
(function(){
  const KEY='fake.db',ADMIN={email:'admin@example.test',password:'test-only-not-real'},MEMBER={email:'member@example.test',password:'test-only-not-real'};
  const load=()=>{try{return JSON.parse(localStorage.getItem(KEY))||null;}catch(e){return null;}};
  const blank=()=>({t:{players:[],player_private:[],scores:[],best:[],messages:[],settings:[{key:'event',data:{hiddenMinScore:10000}}],households:[],awards:[],draws:[]},
    users:{[ADMIN.email]:'adm00000-0000-0000-0000-00000000000a',[MEMBER.email]:'mem00000-0000-0000-0000-00000000000b'},admins:['adm00000-0000-0000-0000-00000000000a'],clock:1000,log:[]});
  let db=load()||blank();const save=()=>localStorage.setItem(KEY,JSON.stringify(db));save();
  const offline=()=>localStorage.getItem('fake.offline')==='1';
  const sess={get:()=>{try{return JSON.parse(localStorage.getItem('fake.session'));}catch(e){return null;}},set:u=>localStorage.setItem('fake.session',JSON.stringify(u)),clear:()=>localStorage.removeItem('fake.session')};
  const uid=()=>{const s=sess.get();return s?s.id:null;};
  const isAdmin=()=>db.admins.includes(uid());
  const E=(code,message)=>({data:null,error:{code,message}});
  const NET={data:null,error:{code:'',message:'Failed to fetch'}};
  class Q{
    constructor(t){this.t=t;this.op='select';this.f=[];this.ord=null;this.rng=null;this.single=false;}
    select(c){this.cols=c||'*';return this;}eq(k,v){this.f.push([k,v]);return this;}order(k,o){this.ord=[k,!(o&&o.ascending===false)];return this;}
    range(a,b){this.rng=[a,b];return this;}maybeSingle(){this.single=true;return this;}
    upsert(r,o){this.op='upsert';this.row=r;this.o=o||{};return this;}delete(){this.op='delete';return this;} update(r){this.op='update';this.row=r;return this;}
    then(res,rej){setTimeout(()=>{try{db=load()||db;const r=offline()?NET:this.run();save();res(r);}catch(e){rej(e);}},30);}
    run(){
      const T=db.t,u=uid();db.log.push(this.op+':'+this.t);
      if(this.op==='upsert'){
        const r=Object.assign({},this.row),key=this.o.onConflict||'id',own={players:'pid',player_private:'pid',scores:'pid',messages:'pid'}[this.t];
        if(own){if(!u)return E('42501','row-level security');if(r[own]==null)r[own]=u;if(r[own]!==u)return E('42501','row-level security');}
        if(['settings','households','awards','draws'].includes(this.t)&&!isAdmin())return E('42501','row-level security');
        if(['scores','messages','player_private'].includes(this.t)&&!T.players.some(p=>p.pid===r.pid))return E('23503','foreign key');
        if(this.t==='scores'&&((r.game==='sky'&&r.score>50000)||(r.game==='toy'&&r.score>150000)||r.score<0))return E('23514','score_cap');
        if(this.t==='scores'||this.t==='messages'||this.t==='draws')r.created_at=new Date(db.clock++*1000).toISOString();
        if(this.t==='messages'){const pl=T.players.find(x=>x.pid===r.pid)||{};r.nick=pl.nick||'';r.tag=pl.tag||'';r.hidden=false;}
      const i=T[this.t].findIndex(x=>x[key]===r[key]);
        if(i>=0){if(this.o.ignoreDuplicates)return{data:null,error:null};T[this.t][i]=Object.assign(T[this.t][i],r);}
        else{T[this.t].push(r);if(this.t==='scores'){const b=T.best.find(x=>x.pid===r.pid&&x.game===r.game);
          if(!b)T.best.push({pid:r.pid,game:r.game,score:r.score,score_id:r.id,achieved_at:r.created_at});else if(r.score>b.score)Object.assign(b,{score:r.score,score_id:r.id,achieved_at:r.created_at});}}
        return{data:null,error:null};
      }
      if(this.op==='update'){ // 0004: 한마디 숨기기만, 관리자만
      if(this.t!=='messages'||!isAdmin()||Object.keys(this.row).some(k=>k!=='hidden'))return E('42501','permission denied');
      T.messages.filter(x=>this.f.every(([k,v])=>x[k]===v)).forEach(x=>{x.hidden=!!this.row.hidden;});return{data:null,error:null};}
    if(this.op==='delete'){if(this.t==='messages')return E('42501','permission denied for table messages'); // 한마디는 아무도 못 지움
      if(!isAdmin())return{data:null,error:null};const gone=T[this.t].filter(x=>this.f.every(([k,v])=>x[k]===v));T[this.t]=T[this.t].filter(x=>!gone.includes(x));
      if(this.t==='scores')gone.forEach(g=>{ // 최고 기록 다시 계산 (0004 트리거 흉내)
        T.best=T.best.filter(b=>!(b.pid===g.pid&&b.game===g.game));const top=T.scores.filter(x=>x.pid===g.pid&&x.game===g.game).sort((a,b)=>b.score-a.score||(a.created_at>b.created_at?1:-1))[0];
        if(top)T.best.push({pid:top.pid,game:top.game,score:top.score,score_id:top.id,achieved_at:top.created_at});});
      return{data:null,error:null};}
      let rows=this.t==='leaderboard'?T.best.map(b=>{const p=T.players.find(x=>x.pid===b.pid)||{};return Object.assign({},b,{nick:p.nick,tag:p.tag});}):T[this.t].map(x=>Object.assign({},x));
      if(['scores','messages','player_private'].includes(this.t)&&!isAdmin())rows=rows.filter(x=>x.pid===u);
      if(['households','awards','draws'].includes(this.t)&&!isAdmin())rows=[];
      if(this.cols&&this.cols.includes('players(nick,tag)'))rows=rows.map(x=>{const p=T.players.find(y=>y.pid===x.pid);return Object.assign(x,{players:p?{nick:p.nick,tag:p.tag}:null});});
      rows=rows.filter(x=>this.f.every(([k,v])=>x[k]===v));
      if(this.ord){const[k,asc]=this.ord;rows.sort((a,b)=>(a[k]>b[k]?1:a[k]<b[k]?-1:0)*(asc?1:-1));}
      if(this.rng)rows=rows.slice(this.rng[0],this.rng[1]+1);
      return this.single?{data:rows[0]||null,error:null}:{data:rows,error:null};
    }
  }
  const later=v=>new Promise(r=>setTimeout(()=>r(v),30));
  window.supabase={createClient(url,key,opts){
    window.__fakeCreated={url,key,opts};
    return{
      from:t=>new Q(t),
      rpc:fn=>later(offline()?NET:{data:fn==='is_admin'?isAdmin():null,error:null}),
      auth:{
        getSession:()=>later({data:{session:sess.get()?{user:sess.get()}:null},error:null}),
        signInAnonymously:()=>{if(offline())return later({data:null,error:{message:'Failed to fetch'}});const id=([1e7]+-1e3+-4e3+-8e3+-1e11).replace(/[018]/g,c=>(c^crypto.getRandomValues(new Uint8Array(1))[0]&15>>c/4).toString(16));const u={id,is_anonymous:true};sess.set(u);return later({data:{session:{user:u},user:u},error:null});},
        signInWithPassword:({email,password})=>{const id=db.users[email];if(!id||password!==ADMIN.password)return later({data:null,error:{message:'Invalid login credentials'}});const u={id,email};sess.set(u);return later({data:{user:u,session:{user:u}},error:null});},
        signOut:()=>{sess.clear();return later({error:null});}
      }
    };
  }};
})();
