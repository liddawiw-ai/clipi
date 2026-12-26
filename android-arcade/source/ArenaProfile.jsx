import React,{useEffect,useRef,useState} from 'react';
import {ARENA_CATALOG,arenaCatalogItem,normalizeArenaSelection} from './arena-catalog.mjs';
import {interfaceLocale,isRTL,ui} from './interface-language.mjs';
import './arena-profile.css';

const phrases=(lang,ar,en)=>(lang??interfaceLocale())==='ar'?ar:ui(en);
const local=(lang,item)=>(lang??interfaceLocale())==='ar'?item.ar:item.en;
const span=ms=>{const s=Math.max(0,Math.floor((ms||0)/1000));return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;};
const safeNumber=n=>Number.isFinite(n)?Math.max(0,Math.floor(n)):0;
const labels={
 'first-round':['الجولة الأولى','First round'], 'first-win':['الفوز الأول','First victory'],
 'five-wins':['خمسة انتصارات','Five victories'],'twenty-eliminations':['عشرون إقصاءً','20 eliminations'],'ten-rounds':['عشر جولات','10 rounds']
};
function Panel({lang,title,kicker,onClose,testId,children}){
  return <section className="cap-shell" data-testid={testId} dir={(lang??interfaceLocale())==='ar'||isRTL()?'rtl':'ltr'} aria-label={title}>
    <header className="cap-header"><div><small>{kicker}</small><h2>{title}</h2></div><button type="button" className="cap-close" onClick={onClose} aria-label={phrases(lang,'إغلاق','Close')}>×</button></header>
    <div className="cap-content">{children}</div>
  </section>;
}
function ErrorView({lang,retry,error}){
  return <div className="cap-error" role="alert"><span>{error}</span><button type="button" onClick={retry} className="cap-action">{phrases(lang,'حاول مجددًا','Retry')}</button></div>;
}
export default function ArenaProfile({act,onClose,lang,onAppearance,onArmory}){
  const [data,setData]=useState(null),[error,setError]=useState(''),[reload,setReload]=useState(0);
  const api=useRef(act),appearance=useRef(onAppearance);api.current=act;appearance.current=onAppearance;
  const t=(ar,en)=>phrases(lang,ar,en);
  useEffect(()=>{let active=true;setError('');api.current('arenaProfile',{}).then(result=>{
    if(!active)return;if(!result?.stats||!Array.isArray(result.history)||!Array.isArray(result.achievements))throw Error('Unavailable');
    const normalized=normalizeArenaSelection(result.selection);setData({...result,selection:normalized});appearance.current?.(normalized);
  }).catch(()=>{if(active)setError(t('تعذّر تحميل ملف اللعبة','Could not load your Arena profile'));});return()=>{active=false;};},[reload]);
  const stats=data?.stats;
  const fields=stats&&[[t('الجولات','Matches'),stats.matches],[t('الانتصارات','Victories'),stats.wins],[t('الإقصاءات','Eliminations'),stats.eliminations],[t('نسبة الفوز','Win rate'),`${safeNumber(stats.winRate)}%`]];
  return <Panel lang={lang} title={t('ملفي في الساحة','My Arena profile')} kicker="CLIPI ARENA / PLAYER RECORD" onClose={onClose} testId="arena-profile">
    <div className="cap-intro"><span className="cap-emblem" aria-hidden="true"><svg viewBox="0 0 64 64"><path d="M32 4 56 14v22C56 46 43 55 32 61 21 55 8 46 8 36V14Z" fill="#1a2d2e" stroke="#c8aa73" strokeWidth="2"/><path d="M32 12 48 19v16c0 8-8 14-16 19-8-5-16-11-16-19V19Z" fill="#344b46"/><path d="M19 38 32 21l13 17-13-5Z" fill="#e2c58d"/><path d="M23 42h18" stroke="#b7c9bf" strokeWidth="2"/></svg></span><div><strong>{t('سجل اللاعب','Player record')}</strong><p>{t('إنجازاتك واختياراتك محفوظة في حسابك على كليبي باي.','Your progress and cosmetic loadout are saved to your Clipi Pi account.')}</p></div></div>
    {error?<ErrorView lang={lang} error={error} retry={()=>setReload(v=>v+1)}/>:!data?<p className="cap-loading" role="status">{t('جارٍ التحميل…','Loading…')}</p>:<>
      <div className="cap-stats" data-testid="arena-profile-stats">{fields.map(([label,value])=><div key={label}><b>{typeof value==='number'?safeNumber(value):value}</b><span>{label}</span></div>)}</div>
      <div className="cap-summary"><span>{t('أفضل عدد إقصاءات','Best eliminations')}: <strong>{safeNumber(stats.bestEliminations)}</strong></span><span>{t('أفضل مدة بقاء','Best survival')}: <strong>{span(stats.bestSurvivalMs)}</strong></span></div>
      <div className="cap-subtitle"><h3>{t('العتاد المجهّز','Equipped appearance')}</h3>{onArmory&&<button type="button" className="cap-action" onClick={onArmory}>{t('الترسانة','Armory')}</button>}</div>
      <div className="cap-kit" data-testid="arena-profile-loadout">{ARENA_CATALOG.map(category=>{const item=arenaCatalogItem(category.id,data.selection[category.id]);const colors=Object.values(item.appearance);return <div className="cap-kit-item" key={category.id}><div className="cap-swatches" aria-hidden="true">{colors.slice(0,3).map((color,i)=><i key={i} style={{backgroundColor:color}}/>)}</div><small>{local(lang,category)}</small><b>{local(lang,item)}</b></div>;})}</div>
      <p className="cap-note">{t('هذه مظاهر تجميلية؛ لا تمنح قوة إضافية أو جوائز مالية.','Appearance only; it grants no combat advantage or financial rewards.')}</p>
      <div className="cap-subtitle"><h3>{t('الإنجازات','Achievements')}</h3><small>{data.achievements.filter(a=>a.unlocked).length}/{data.achievements.length}</small></div>
      <div className="cap-achievements">{data.achievements.map(a=>{const label=labels[a.id];return <div className={'cap-achievement '+(a.unlocked?'is-earned':'')} key={a.id}><div className="cap-ach-icon" aria-hidden="true">{a.unlocked?'◆':'◇'}</div><div><b>{label?t(...label):t('إنجاز','Achievement')}</b><div className="cap-progress" role="progressbar" aria-label={label?t(...label):t('إنجاز','Achievement')} aria-valuenow={safeNumber(a.progress)} aria-valuemax={safeNumber(a.target)||1}><i style={{width:Math.min(100,safeNumber(a.progress)*100/Math.max(1,safeNumber(a.target)))+'%'}}/></div></div><span>{safeNumber(a.progress)}/{safeNumber(a.target)}</span></div>;})}</div>
      <div className="cap-subtitle"><h3>{t('آخر الجولات','Recent rounds')}</h3></div>
      {!data.history.length?<p className="cap-note" data-testid="arena-profile-empty-history">{t('سجّل أول نتيجة بلعب جولة مكتملة.','Finish a round to start your match history.')}</p>:<ul className="cap-history" data-testid="arena-profile-history">{data.history.map((m,index)=><li key={`${m.endedAt}-${index}`}><span className={'cap-result '+m.result}>{m.result==='win'?t('فوز','Win'):m.result==='draw'?t('تعادل','Draw'):t('خسارة','Loss')}</span><div><strong>{new Date(m.endedAt).toLocaleDateString((lang??interfaceLocale())==='ar'?'ar':'en')}</strong><small>{safeNumber(m.players)} {t('لاعبين','players')} · {span(m.survivedMs)}</small></div><b>{safeNumber(m.eliminations)} <small>{t('إقصاءات','elims')}</small></b></li>)}</ul>}
    </>}
  </Panel>;
}

export function ArenaInvite({act,round,onClose,lang}){
  const [friends,setFriends]=useState([]),[next,setNext]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[busy,setBusy]=useState(null),[notice,setNotice]=useState('');
  const t=(ar,en)=>phrases(lang,ar,en),api=useRef(act),generation=useRef(0),sending=useRef(null);api.current=act;
  async function load(after=null){
    const id=++generation.current;setLoading(true);setError('');
    try{const data=await api.current('arenaInviteChoices',{round,...(after?{after}:{})});if(id!==generation.current)return;
      if(!Array.isArray(data?.friends))throw Error('Unavailable');setFriends(old=>after?[...old,...data.friends.filter(f=>!old.some(p=>p.uid===f.uid))]:data.friends);setNext(data.next||null);
    }catch{if(id===generation.current)setError(t('تعذّر تحميل أصدقاء الجولة. ربما بدأت الجولة.','Unable to load eligible friends. The round may have started.'));}
    finally{if(id===generation.current)setLoading(false);}
  }
  useEffect(()=>{setFriends([]);setNotice('');load();return()=>{generation.current++;};},[round]);
  async function invite(friend){
    if(sending.current||friend.invited)return;const gen=generation.current;sending.current=friend.uid;setBusy(friend.uid);setNotice('');setError('');
    try{const data=await api.current('arenaInvite',{round,uid:friend.uid});if(!data?.sent)throw Error('Unavailable');if(gen!==generation.current)return;setFriends(old=>old.map(f=>f.uid===friend.uid?{...f,invited:true}:f));setNotice(t('أُرسلت الدعوة إلى صديقك.','Invitation sent to your friend.'));}
    catch{if(gen===generation.current)setError(t('تعذّر إرسال الدعوة. تحقق من بقاء الجولة مفتوحة والصديق مؤهلاً.','Invitation unavailable. Check the lobby and friend eligibility.'));}
    finally{sending.current=null;if(gen===generation.current)setBusy(null);}
  }
  return <Panel lang={lang} title={t('دعوة الأصدقاء','Invite friends')} kicker="CLIPI ARENA / LIVE LOBBY" onClose={onClose} testId="arena-invite">
    <div className="cap-intro"><div className="cap-emblem cap-invite-emblem" aria-hidden="true"><svg viewBox="0 0 64 64"><circle cx="24" cy="21" r="10" fill="#c8b17d"/><path d="M6 52v-6c0-10 8-16 18-16s18 6 18 16v6Z" fill="#607870"/><path d="M48 17v22m-11-11h22" stroke="#ede1b5" strokeWidth="4" strokeLinecap="round"/></svg></div><div><strong>{t('جهّز فريق التحدي','Gather your challengers')}</strong><p>{t('اختر صديقًا مؤهلاً لم ينضم إلى الغرفة. كل دعوة تُرسل بضغطك فقط.','Choose an eligible friend who is not already in the room. Each invitation is sent only when you tap Invite.')}</p></div></div>
    {error&&<ErrorView lang={lang} error={error} retry={()=>load()}/>}
    {notice&&<p className="cap-success" role="status">{notice}</p>}
    {loading&&!friends.length?<p className="cap-loading" role="status">{t('جارٍ البحث عن أصدقائك…','Finding your friends…')}</p>:!friends.length&&!error?<p className="cap-note">{t('لا يوجد أصدقاء مؤهلون للدعوة الآن.','No eligible friends to invite right now.')}</p>:<ul className="cap-invite-list">{friends.map(friend=><li key={friend.uid}><span className="cap-friend-avatar" aria-hidden="true">{(friend.name||'C').slice(0,1)}</span><span className="cap-friend-name">{friend.name}</span><button type="button" className="cap-action" data-testid="arena-send-invite" disabled={!!busy||friend.invited} onClick={()=>invite(friend)}>{busy===friend.uid?t('جارٍ الإرسال…','Sending…'):friend.invited?t('تمت الدعوة','Invited'):t('دعوة','Invite')}</button></li>)}</ul>}
    {!!next&&<button type="button" className="cap-action cap-more" disabled={loading||!!busy} onClick={()=>load(next)}>{t('عرض المزيد','Show more')}</button>}
    <p className="cap-note">{t('تصل الدعوة داخل كليبي إلى الجولة المفتوحة، وتبقى شروط دخول الغرفة سارية.','The invitation opens the lobby inside Clipi. Normal room admission rules still apply.')}</p>
  </Panel>;
}
