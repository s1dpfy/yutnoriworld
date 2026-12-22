// 윷놀이 월드: Firebase(익명 로그인 + Realtime Database)로 claude.use('db'|'user'|'room')와 같은 모양의 API를 만든다
import {initializeApp} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {getAuth,signInAnonymously,onAuthStateChanged,connectAuthEmulator} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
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
if(EMU)cfg.databaseURL=`http://${EMU}:9000/?ns=yutnoriworld`;
const app=initializeApp(cfg),auth=getAuth(app),rtdb=getDatabase(app);
if(EMU){connectAuthEmulator(auth,`http://${EMU}:9099`,{disableWarnings:true});connectDatabaseEmulator(rtdb,EMU,9000)}

let UID=null;
const ready=new Promise((res,rej)=>{
 onAuthStateChanged(auth,u=>{if(u){UID=u.uid;res()}});
 signInAnonymously(auth).catch(rej);
});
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
let lobby=null;
window.__fbUse=async n=>{await ready;
 if(n==='db')return db;
 if(n==='user')return {id:async()=>UID};
 if(n==='room'){if(!lobby)lobby=mkRoom('lobby');return lobby}
 return null};
window.__fbResolve&&window.__fbResolve();
