// 윷놀이 월드: Firebase(익명 로그인 + Realtime Database)로 claude.use('db'|'user'|'room')와 같은 모양의 API를 만든다
import {initializeApp} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {getAuth,onAuthStateChanged,connectAuthEmulator,signInWithEmailAndPassword,createUserWithEmailAndPassword,signOut} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {getDatabase,ref,get,set,update,remove,onValue,push,onChildAdded,query,orderByChild,startAt,onDisconnect,serverTimestamp,connectDatabaseEmulator} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js';

const cfg={
 apiKey:"AIzaSyAGxL92pSilJq98eGXDmgrp41ROAIqECJ0",
 authDomain:"yutnoriworld.firebaseapp.com",
 databaseURL:"https://yutnoriworld-default-rtdb.asia-southeast1.firebasedatabase.app",
 projectId:"yutnoriworld",
 storageBucket:"yutnoriworld.firebasestorage.app",
 messagingSenderId:"286919479663",
 appId:"1:286919479663:web:46504e99bb26ed1c75d89a"
};
const EMU=new URLSearchParams(location.search).get('emu');
// 사이트와 같은 주소로 로그인해야 사파리, 휴대폰에서도 막히지 않는다
if(/^yutnoriworld\.(web\.app|firebaseapp\.com)$/.test(location.hostname))cfg.authDomain=location.hostname;
if(EMU)cfg.databaseURL=`http://${EMU}:9000/?ns=yutnoriworld`;
const app=initializeApp(cfg),auth=getAuth(app),rtdb=getDatabase(app);
if(EMU){connectAuthEmulator(auth,`http://${EMU}:9099`,{disableWarnings:true});connectDatabaseEmulator(rtdb,EMU,9000)}

let UID=null;
// 아이디/비밀번호 로그인. 아이디는 Firebase 안에서 '아이디@id.yutnoriworld.app' 꼴의 이메일로 바꿔 쓴다
const DOM='@id.yutnoriworld.app';
const ready=new Promise(res=>{let first=true;onAuthStateChanged(auth,u=>{
 UID=u&&u.providerData.some(p=>p.providerId==='password')?u.uid:null;
 if(u&&!UID)signOut(auth); // 예전 구글/익명 로그인은 정리
 if(first){first=false;res()}})});
window.__fbSignIn=(id,pw)=>signInWithEmailAndPassword(auth,id+DOM,pw);
window.__fbSignUp=async(id,pw)=>{const c=await createUserWithEmailAndPassword(auth,id+DOM,pw);UID=c.user.uid;return UID};
window.__fbLogout=()=>signOut(auth);
window.__fbName=()=>'';window.__fbPhoto=()=>'';
window.__fbEmail=()=>(auth.currentUser?.email||'').split('@')[0];
let offset=0;onValue(ref(rtdb,'.info/serverTimeOffset'),s=>offset=s.val()||0);
const now=()=>Date.now()+offset;
const clean=d=>JSON.parse(JSON.stringify(d??null));

/* ---- db ---- */
const snapDoc=(path,s)=>{const v=s.val();return {id:path.split('/').pop(),exists:v!==null&&v!==undefined,data:()=>v??undefined,metadata:{fromCache:false}}};
const db={
 doc:p=>({id:p.split('/').pop(),path:p,
  get:async()=>snapDoc(p,await get(ref(rtdb,p))),
  set:d=>set(ref(rtdb,p),clean(d)),
  update:async d=>{const s=await get(ref(rtdb,p));if(!s.exists())throw{code:'invalid_argument'};return update(ref(rtdb,p),clean(d))},
  delete:()=>remove(ref(rtdb,p)),
  onSnapshot:(f,e)=>onValue(ref(rtdb,p),s=>f(snapDoc(p,s)),e)}),
 collection:c=>({onSnapshot:(f,e)=>onValue(ref(rtdb,c),s=>{const v=s.val()||{};
  const docs=Object.keys(v).map(k=>({id:k,exists:true,data:()=>v[k],metadata:{fromCache:false}}));
  f({docs,size:docs.length,empty:!docs.length,metadata:{fromCache:false},docChanges:()=>[]})},e)})
};

/* ---- room: 채널마다 pres/{채널}/{uid}, msg/{채널}/{id} ---- */
function mkRoom(name){
 const key=name.replace(/[.#$\[\]\/]/g,'_');
 const presRef=ref(rtdb,`pres/${key}/${UID}`),offs=[],hs={},ph=[];let list=[],pres={},left=false;
 onDisconnect(presRef).remove();
 const notify=()=>ph.forEach(f=>f({peers:list,joined:[],left:[],updated:[]}));
 offs.push(onValue(ref(rtdb,`pres/${key}`),s=>{const v=s.val()||{};
  if(!v[UID]&&!left)set(presRef,{p:pres,at:serverTimestamp()});
  list=Object.entries(v).map(([u,d])=>({peer:u,by:u,isMe:u===UID,sameTab:u===UID,kind:'viewer',guest:false,presence:d.p||{},updatedAt:d.at}));notify()}));
 set(presRef,{p:pres,at:serverTimestamp()});
 const start=now()-1500;
 offs.push(onChildAdded(query(ref(rtdb,`msg/${key}`),orderByChild('t'),startAt(start)),s=>{const m=s.val();if(!m||left)return;
  const d=m.d===undefined?null:JSON.parse(m.d);
  (hs[m.topic]||[]).forEach(f=>{try{f({topic:m.topic,data:d,peer:m.by,by:m.by,isMe:m.by===UID,sameTab:m.by===UID,kind:'viewer',guest:false})}catch(e){console.error(e)}})}));
 // 오래된 메시지 청소
 get(query(ref(rtdb,`msg/${key}`),orderByChild('t'))).then(s=>{const old=now()-120000;s.forEach(c=>{if((c.val().t||0)<old)remove(c.ref).catch(()=>{})})}).catch(()=>{});
 return {name,
  emit:async(topic,data)=>{const d=JSON.stringify(clean(data));if(d.length>4096)throw{code:'invalid_argument',message:'too big'};
   const r=push(ref(rtdb,`msg/${key}`));await set(r,{topic,d,by:UID,t:serverTimestamp()});setTimeout(()=>remove(r).catch(()=>{}),60000)},
  on:(t,f)=>{(hs[t]=hs[t]||[]).push(f);return()=>{hs[t]=hs[t].filter(x=>x!==f)}},
  presence:async p=>{pres={...pres,...clean(p)};await set(presRef,{p:pres,at:serverTimestamp()})},
  peers:()=>list,
  onPeers:f=>{ph.push(f);setTimeout(()=>f({peers:list,joined:[],left:[],updated:[]}));return()=>{const i=ph.indexOf(f);if(i>=0)ph.splice(i,1)}},
  connected:()=>true,onConnection:()=>()=>{},
  leave:async()=>{left=true;offs.forEach(o=>o());await remove(presRef).catch(()=>{});onDisconnect(presRef).cancel().catch(()=>{})},
  join:async n=>mkRoom(n)};
}
/* ---- 비공개 방: 비밀번호는 아무도 읽지 못하고, 맞는지는 DB 규칙이 검사한다 ---- */
window.__fbLock={
 set:async(rid,pw)=>{await set(ref(rtdb,`roompw/${rid}`),{host:UID,pw});return 1},
 has:async rid=>(await get(ref(rtdb,`roomok/${rid}/${UID}`))).exists(),
 enter:async(rid,pw)=>{try{await set(ref(rtdb,`roomok/${rid}/${UID}`),pw);return true}catch(e){if(/permission/i.test((e&&e.code||'')+(e&&e.message||'')))return false;throw e}},
 grant:(rid,uid,pw)=>set(ref(rtdb,`roomok/${rid}/${uid}`),pw),
 drop:async rid=>{await remove(ref(rtdb,`roomok/${rid}`));await remove(ref(rtdb,`roompw/${rid}`))}};
let lobby=null;
window.__fbUse=async n=>{await ready;
 if(n==='db')return db;
 if(n==='user')return {id:async()=>UID};
 if(n==='room'){if(!UID)return null;if(!lobby)lobby=mkRoom('lobby');return lobby}
 return null};
window.__fbResolve&&window.__fbResolve();
