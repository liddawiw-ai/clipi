import React,{useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Table} from './ProfileGames';
import {configureInterface} from './interface-language.mjs';
import {gameInvitation} from './game-invitations.mjs';
import './public-play.css';

const names={ludo:['لودو','Ludo'],jackaroo:['جاكارو','Jackaroo'],pool:['بلياردو','Billiards']};
const kind=location.pathname.split('/')[2];
const language=(localStorage.getItem('clipi.language.v2')||navigator.language).startsWith('ar')?'ar':'en';
const label=(ar,en)=>language==='ar'?ar:en;
configureInterface(location.origin,language);
async function post(path,body,signal){
  const response=await fetch('/play-api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal});
  const data=await response.json();
  if(!response.ok)throw Error(data.error||label('تعذّر الاتصال','Connection failed'));
  return data;
}
const gameRequest=(_,input,signal)=>post('table',{...input,language},signal);
function PublicPlay(){
  const [uid,setUid]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const [clips,setClips]=useState([]),[feedError,setFeedError]=useState(false);
  useEffect(()=>{
    if(kind)return;
    const controller=new AbortController();
    fetch('/play-api/clips',{signal:controller.signal}).then(async response=>{
      if(!response.ok)throw Error();setClips((await response.json()).clips);
    }).catch(()=>{if(!controller.signal.aborted)setFeedError(true);});
    return ()=>controller.abort();
  },[]);
  async function enter(){
    setBusy(true);setError('');
    try{setUid((await post('session',{})).uid);}
    catch{setError(label('تعذّر بدء جلسة الضيف. حاول مجددًا.','Could not start guest play. Please try again.'));}
    finally{setBusy(false);}
  }
  if(uid&&names[kind])return <div className="play-table"><Table guest kind={kind} uid={uid} request={gameRequest} invitedCode={gameInvitation(location)?.code} onBack={()=>location.assign('/play')}/></div>;
  return <main><header><a href="/play" className="brand">clipi</a><a href="/room">{label('دخول Pi','Pi sign-in')}</a></header>
    {names[kind]?<section><img className="hero" src={'/game-art/'+kind+'.jpg'} alt=""/><h1>{label(...names[kind])}</h1><button onClick={enter} disabled={busy}>{label('العب كضيف','Play as guest')}</button>{error&&<p role="alert">{error}</p>}</section>:<>
    <h1>{label('الألعاب','Games')}</h1><nav>{Object.entries(names).map(([id,title])=><a key={id} href={'/play/'+id}><img src={'/game-art/'+id+'.jpg'} alt=""/><b>{label(...title)}</b></a>)}</nav>
    <h2>{label('المقاطع','Clips')}</h2>{feedError&&<p role="status">{label('تعذّر تحميل أحدث المقاطع.','Recent clips could not be loaded.')}</p>}
    <div className="clips">{[...clips,...['palace','aurora','dunes'].map(id=>({id,starter:true}))].map(clip=><article key={clip.id}><video controls playsInline preload="none" onPlay={e=>document.querySelectorAll('video').forEach(v=>{if(v!==e.currentTarget)v.pause();})} poster={clip.starter?'/shorts/starter/'+clip.id+'.jpg':undefined} src={clip.starter?'/shorts/starter/'+clip.id+'.mp4':'/shorts/media/'+clip.id}/>{clip.title&&<p>{clip.title}</p>}</article>)}</div></>}
    <footer><a href="/privacy">{label('الخصوصية','Privacy')}</a><a href="/terms">{label('شروط الخدمة','Terms')}</a></footer></main>;
}
createRoot(document.getElementById('app')).render(<PublicPlay/>);
