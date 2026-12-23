'use dom';
import React,{useEffect,useRef,useState} from 'react';
import {createWorld} from './world/scene.mjs';
import {loadProgress,progressStats,OUTFITS} from './world/rules.mjs';
import './clipi-world.css';
const words={
 en:{title:'Clipi World',subtitle:'Explore · Create · Conquer',play:'Enter world',continue:'Continue',back:'Exit',map:'Map',quests:'Missions',wardrobe:'Outfits',build:'Build',jump:'Jump',run:'Run',place:'Place',remove:'Remove',resume:'Resume',pause:'Pause',city:'Sunrise Plaza',forest:'Crystal Forest',trail:'Sky Trail',plot:'Build Island',level:'Level',gems:'Crystals',best:'Best trail',tutorial:'Move with joystick or WASD · Drag the world to look · Jump to climb',missions:['Collect 8 crystals','Find all 6 forest crystals','Reach the Sky Trail finish','Build 6 blocks on Build Island'],gem:'Crystal collected!',course:'Sky Trail complete!',building:'Build mode — enter your plot',explore:'Explore mode',plotError:'Move into Build Island and face a grid square',outfit:'Outfit equipped',reset:'Return to plaza',local:'Progress saved on this device · Offline adventure',unavailable:'3D graphics are unavailable on this device. Try again after closing other apps.',retry:'Try again',language:'العربية'},
 ar:{title:'عالم كليبي',subtitle:'استكشف · ابنِ · انتصر',play:'ادخل العالم',continue:'تابع اللعب',back:'خروج',map:'الخريطة',quests:'المهمات',wardrobe:'الملابس',build:'بناء',jump:'قفز',run:'ركض',place:'إضافة',remove:'حذف',resume:'متابعة',pause:'توقف',city:'ساحة الشروق',forest:'غابة الكريستال',trail:'مسار السماء',plot:'جزيرة البناء',level:'المستوى',gems:'كريستال',best:'أفضل زمن',tutorial:'تحرك بالعصا أو الأسهم · اسحب الشاشة لتدوير الكاميرا · اقفز للتسلق',missions:['اجمع 8 بلورات','اعثر على 6 بلورات في الغابة','أكمل مسار السماء','ابنِ 6 مكعبات في جزيرة البناء'],gem:'حصلت على بلورة!',course:'أكملت مسار السماء!',building:'وضع البناء · توجه إلى جزيرتك',explore:'وضع الاستكشاف',plotError:'تحرك إلى جزيرة البناء وواجه إحدى خانات الأرض',outfit:'تم تغيير الملابس',reset:'عودة إلى الساحة',local:'التقدم محفوظ على هذا الجهاز · مغامرة بدون إنترنت',unavailable:'الجهاز لا يدعم الرسومات ثلاثية الأبعاد حالياً. أغلق التطبيقات الأخرى وحاول مرة ثانية.',retry:'أعد المحاولة',language:'English'}
};
function read(key){try{return loadProgress(localStorage.getItem(key));}catch{return loadProgress(null)}}
function store(key,p){try{localStorage.setItem(key,JSON.stringify(p));}catch{}}
function Joystick({onChange}){
 const ref=useRef(null),id=useRef(null),[v,setV]=useState({x:0,y:0});
 function move(e){if(id.current!==e.pointerId)return;const r=ref.current.getBoundingClientRect(),dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2,max=r.width*.36,mag=Math.max(1,Math.hypot(dx,dy)/max);const x=dx/mag/max,y=dy/mag/max;setV({x,y});onChange(x,y)}
 function stop(e){if(id.current!==e.pointerId)return;id.current=null;setV({x:0,y:0});onChange(0,0)}
 return <div ref={ref} className="cw-stick" role="group" aria-label="Movement joystick" onPointerDown={e=>{id.current=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId);move(e)}} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}><span>✦</span><b style={{transform:`translate(${v.x*34}px,${v.y*34}px)`}}/></div>
}
export default function ClipiWorld({userName='Guest',uid='local',edition='pi',onExit,initialProgress,saveNative}){
 const key='clipi-world-v1:'+edition+':'+uid,stage=useRef(null),game=useRef(null),audio=useRef(null),timer=useRef(null),persist=useRef(saveNative),[lang,setLang]=useState(()=>{try{return localStorage.getItem('clipi-world-language')||'ar'}catch{return 'ar'}}),[progress,setProgress]=useState(()=>initialProgress?loadProgress(initialProgress):read(key)),[hud,setHud]=useState({x:0,z:9,building:false,target:null,elapsed:null}),[panel,setPanel]=useState('welcome'),[error,setError]=useState(false),[muted,setMuted]=useState(false),[message,setMessage]=useState(''),[material,setMaterial]=useState(OUTFITS[0]),[retry,setRetry]=useState(0);
 const text=words[lang]||words.ar,stats=progressStats(progress);persist.current=saveNative;
 const muteRef=useRef(muted);muteRef.current=muted;
 function beep(kind){try{if(muteRef.current)return;const context=audio.current;if(!context||context.state!=='running')return;const o=context.createOscillator(),g=context.createGain();o.type='sine';o.frequency.value=kind==='gem'?720:kind==='course'?950:440;g.gain.setValueAtTime(.07,context.currentTime);g.gain.exponentialRampToValueAtTime(.001,context.currentTime+.19);o.connect(g).connect(context.destination);o.start();o.stop(context.currentTime+.2)}catch{}}
 function enableAudio(){try{if(!audio.current)audio.current=new (window.AudioContext||window.webkitAudioContext)();audio.current.resume()}catch{}}
 useEffect(()=>{
  try{
   game.current=createWorld(stage.current,{initial:initialProgress||read(key),save:p=>{store(key,p);persist.current?.(JSON.stringify(p)).catch?.(()=>{})},change:(p,s,h)=>{setProgress(p);if(h)setHud(h)},notice:m=>{setMessage(m);clearTimeout(timer.current);timer.current=setTimeout(()=>setMessage(''),2300)},sound:beep});
   game.current.pause(true);
   setError(false);
  }catch(e){setError(true);}
  return()=>{game.current?.dispose();game.current=null;clearTimeout(timer.current)};
 },[key,retry]);
 useEffect(()=>{game.current?.pause(!!panel)},[panel]);
 useEffect(()=>()=>{audio.current?.close?.()},[]);
 function start(){enableAudio();setPanel(null)}
 function changeLang(){const next=lang==='ar'?'en':'ar';setLang(next);try{localStorage.setItem('clipi-world-language',next)}catch{}}
 const mapX=Math.max(0,Math.min(100,(hud.x+53)/106*100)),mapY=Math.max(0,Math.min(100,(hud.z+53)/106*100));
 const zone=hud.z>26?text.plot:hud.x<-18?text.forest:hud.x>19?text.trail:text.city;
 const noticeText=message==='plot'?text.plotError:message==='place'?(lang==='ar'?'تم وضع المكعب':'Block placed'):message==='remove'?(lang==='ar'?'تم حذف المكعب':'Block removed'):text[message];
 return <main className="cw-world" dir={lang==='ar'?'rtl':'ltr'}>
  <div className="cw-scene" ref={stage}/>
  <div className="cw-header"><div className="cw-brand"><b>◆</b><div><strong>{text.title}</strong><small>{zone}</small></div></div><div className="cw-topbuttons">
   <button aria-label={text.pause} onClick={()=>setPanel('pause')}>❚❚</button><button aria-label={text.back} onClick={onExit}>×</button></div></div>
  <div className="cw-stats"><div>⬡ <b>{progress.gems.length}/20</b> <span>{text.gems}</span></div><div>★ <b>{stats.level}</b> <span>{text.level}</span></div><div className="cw-xp"><i style={{width:(stats.xp%100)+'%'}}/></div></div>
  <div className="cw-mini-map" role="img" aria-label={text.map} onClick={()=>setPanel('map')}><i className="cw-mini-forest"/><i className="cw-mini-trail"/><i className="cw-mini-plot"/><b style={{left:mapX+'%',top:mapY+'%'}}/></div>
  <nav className="cw-actions"><button onClick={()=>setPanel('quests')}>⚑<span>{text.quests}</span></button><button onClick={()=>setPanel('wardrobe')}>✦<span>{text.wardrobe}</span></button><button className={hud.building?'selected':''} onClick={()=>game.current?.use('build')}>▧<span>{text.build}</span></button></nav>
  {noticeText&&<div className="cw-notice" role="status">{noticeText}</div>}
  {hud.elapsed!==null&&<div className="cw-timer">⏱ {hud.elapsed.toFixed(1)}s</div>}
  {hud.building&&<div className="cw-build-palette"><div>{progress.blocks.length}/72</div>{OUTFITS.map(c=><button title={c} aria-label={'Block '+c} key={c} style={{background:c,outline:material===c?'2px solid white':'none'}} onClick={()=>setMaterial(c)}/>)}</div>}
  {!panel&&!error&&<div className="cw-controls" dir="ltr"><Joystick onChange={(x,y)=>game.current?.input(x,y)}/><div className="cw-right-controls">
   <button className="cw-run" onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);game.current?.run(true)}} onPointerUp={()=>game.current?.run(false)} onPointerCancel={()=>game.current?.run(false)} onLostPointerCapture={()=>game.current?.run(false)}>»<small>{text.run}</small></button>
   {hud.building&&<><button disabled={!hud.target?.canPlace} onClick={()=>game.current?.use('place',material)}>＋<small>{text.place}</small></button><button disabled={!hud.target?.canRemove} onClick={()=>game.current?.use('remove')}>−<small>{text.remove}</small></button></>}
   <button className="cw-jump" onPointerDown={e=>{e.preventDefault();game.current?.jump()}}>↑<small>{text.jump}</small></button>
  </div></div>}
  {(panel||error)&&<section className="cw-overlay"><div className="cw-panel">
  <div className="cw-panel-kicker">CLIPI ◇ WORLD</div>
  {error?<><h2>{text.unavailable}</h2><button className="cw-primary" onClick={()=>setRetry(v=>v+1)}>{text.retry}</button><button onClick={onExit}>{text.back}</button></>:
  panel==='welcome'?<><div className="cw-emblem">✦</div><h1>{text.title}</h1><p className="cw-slogan">{text.subtitle}</p><div className="cw-world-cards"><div><b>🌳</b>{text.forest}</div><div><b>🏔️</b>{text.trail}</div><div><b>🧱</b>{text.plot}</div></div><p>{userName}</p><button className="cw-primary" onClick={start}>{progress.gems.length?text.continue:text.play} ›</button><small>{text.tutorial}</small></>:
  panel==='quests'?<><h2>{text.quests}</h2>{text.missions.map((m,i)=><div className="cw-quest" key={m}><span>{stats.goals[i]?'✓':'◇'}</span><b>{m}</b><small>{[Math.min(8,progress.gems.length)+'/8',stats.forest+'/6',progress.course?'1/1':'0/1',Math.min(6,progress.blocks.length)+'/6'][i]}</small></div>)}{progress.best&&<p>{text.best}: {progress.best}s</p>}<button className="cw-primary" onClick={start}>{text.resume}</button></>:
  panel==='wardrobe'?<><h2>{text.wardrobe}</h2><div className="cw-outfits">{OUTFITS.map((c,i)=><button key={c} className={progress.outfit===c?'selected':''} onClick={()=>game.current?.use('outfit',c)}><i style={{background:c}}>♟</i><span>{i+1}</span></button>)}</div><button className="cw-primary" onClick={start}>{text.resume}</button></>:
  panel==='map'?<><h2>{text.map}</h2><div className="cw-map"><span className="cw-map-forest">{text.forest}</span><span className="cw-map-trail">{text.trail}</span><span className="cw-map-city">{text.city}</span><span className="cw-map-plot">{text.plot}</span><i style={{left:mapX+'%',top:mapY+'%'}}/></div><button className="cw-primary" onClick={start}>{text.resume}</button></>:
  <><h2>{text.pause}</h2><button className="cw-primary" onClick={start}>{text.resume}</button><button onClick={()=>{game.current?.use('reset');start()}}>{text.reset}</button><button onClick={()=>{setMuted(v=>!v);enableAudio()}}>{muted?'♪ ON':'♪ OFF'}</button><button onClick={onExit}>{text.back}</button></>}
  <button className="cw-lang" onClick={changeLang}>{text.language}</button><small>{text.local}</small></div></section>}
 </main>
}
