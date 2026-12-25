import {ui as localizeRaw,isRTL} from './interface-language.mjs';
import React,{useEffect,useRef,useState} from 'react';
import {advanceRace,advanceRivals,resolveRaceTraffic,CARS,gearForSpeed,upcomingTurn,formatTime,gapToReplay,medalFor,newRace,newRivals,packReplay,rallyRank,STEP,TRACKS,unpackReplay} from './moon-rally.mjs';
import {drawRally,drawRaceCar,whenRaceCarsReady} from './moon-rally-scene.mjs';
import {RallyInputs,suppressGameCallout} from './moon-rally-input.mjs';
import {rallyNextCourse,rallyClearedStage,rallyAccountKey} from './moon-rally-progress.mjs';
import useArcadeProgress from './useArcadeProgress';
import './clipi-moon-rally.css';

const SAVE_KEY='clipi.moonRally.records.v1';
const CAR_KEY='clipi.moonRally.car.v1';
const medals={gold:'ذهبية',silver:'فضية',bronze:'برونزية'};
const events={cut:'طريق مختصر',jump:'قفزة!',boost:'تم شحن التيربو',hit:'اصطدام',drift:'انزلاق مضبوط · شحن التيربو'};
const shortcuts={ArrowLeft:'left',a:'left',ArrowRight:'right',d:'right',
  ArrowDown:'brake',s:'brake',Space:'boost',ShiftLeft:'boost',ShiftRight:'boost'};
const emptyHUD={time:0,distance:0,speed:0,boost:.58,flash:'',countdown:3,splits:0,gap:null,position:1,opponentProgress:[]};
const readHUD=(race,countdown,replay,rivals=[])=>({time:race.time,distance:race.distance,speed:race.speed,
  boost:race.boost,flash:race.time<race.flashUntil?race.flash:'',countdown:Math.ceil(countdown),splits:race.splits.length,
  gap:gapToReplay(replay,race.distance,race.time),position:rallyRank(race,rivals),opponentProgress:rivals.map(r=>r.distance)});

function readRecords(uid){
  try{
    const key=rallyAccountKey(SAVE_KEY,uid);
    const data=JSON.parse(key?localStorage.getItem(key)||'[]':'[]');
    return TRACKS.map((_,i)=>{
      const replay=unpackReplay(data?.[i]);
      return replay?.trackId===i?replay:null;
    });
  }catch{return TRACKS.map(()=>null);}
}

function readChallenge(text){
  const value=text.trim();
  if(value.length>2600)return null;
  try{return unpackReplay(new URLSearchParams(new URL(value).hash.slice(1)).get('rally'));}
  catch{return unpackReplay(value);}
}

function challengeLink(code){
  const url=new URL('/',location.origin);
  url.searchParams.set('open','games');
  url.hash=new URLSearchParams({rally:code}).toString();
  return url.href;
}

function cue(context,kind){
  if(context?.state!=='running')return;
  const settings={start:[546,.23],jump:[630,.16],boost:[860,.18],cut:[720,.15],hit:[118,.21],finish:[940,.36],drift:[775,.22]}[kind];
  if(!settings)return;
  const [pitch,length]=settings,at=context.currentTime;
  const oscillator=context.createOscillator(),gain=context.createGain();
  oscillator.type=kind==='hit'?'triangle':'sine';
  oscillator.frequency.setValueAtTime(pitch,at);
  oscillator.frequency.exponentialRampToValueAtTime(pitch*(kind==='hit'?.53:1.35),at+length);
  gain.gain.setValueAtTime(.055,at);gain.gain.exponentialRampToValueAtTime(.0001,at+length);
  oscillator.connect(gain);gain.connect(context.destination);
  oscillator.start(at);oscillator.stop(at+length);
}

function CarPreview({car}){
  const ref=useRef(null);
  useEffect(()=>{
    const node=ref.current,ctx=node?.getContext('2d');
    if(!ctx)return;
    let active=true;
    const draw=()=>{
      if(!active)return;
      ctx.clearRect(0,0,240,170);
      const shade=ctx.createRadialGradient(120,102,10,120,102,112);
      shade.addColorStop(0,car.color+'70');shade.addColorStop(1,'#15152300');
      ctx.fillStyle=shade;ctx.fillRect(0,0,240,170);
      drawRaceCar(ctx,120,158,176,0,false,0,false,false,car);
    };
    draw();whenRaceCarsReady(draw);
    return ()=>{active=false;};
  },[car]);
  return <canvas className="rally-car-preview" width="240" height="170" ref={ref} aria-hidden="true"/>;
}

export default function ClipiMoonRally({onExit,initialChallenge,uid,request}){
  const campaign=useArcadeProgress(uid,request,'rally');
  const [friend,setFriend]=useState(()=>unpackReplay(initialChallenge));
  const [mode,setMode]=useState(()=>unpackReplay(initialChallenge)?'time':'race');
  const [trackId,setTrackId]=useState(()=>unpackReplay(initialChallenge)?.trackId??rallyNextCourse(campaign.nextStage));
  const explicitlySelected=useRef(Boolean(unpackReplay(initialChallenge)));
  const [carId,setCarId]=useState(()=>{
    try{
      const key=rallyAccountKey(CAR_KEY,uid);
      const saved=key?Number(localStorage.getItem(key)):0;
      return CARS[saved]?saved:0;
    }catch{return 0;}
  });
  const [records,setRecords]=useState(()=>readRecords(uid)),[useGhost,setUseGhost]=useState(true);
  const [screen,setScreen]=useState('garage'),[hud,setHUD]=useState(emptyHUD),[result,setResult]=useState(null);
  const [importText,setImportText]=useState(''),[details,setDetails]=useState(Boolean(initialChallenge&&!friend));
  const [feedback,setFeedback]=useState(initialChallenge&&!friend?'رابط التحدّي غير صالح.':'');
  const [sharedLink,setSharedLink]=useState(''),[sound,setSound]=useState(false);
  const canvas=useRef(null),raceRef=useRef(null),ghostRef=useRef(null),rivalsRef=useRef([]),countdown=useRef(3);
  const inputs=useRef(new RallyInputs()),audioRef=useRef(null),feedbackBox=useRef(null);
  const track=TRACKS[trackId],best=records[trackId];
  const allCoursesComplete=campaign.nextStage>TRACKS.length;

  // Loading a remote checkpoint must never override a chosen track or a
  // valid challenge link. On ordinary entry, resume the next unfinished one.
  useEffect(()=>{
    if(campaign.ready&&!explicitlySelected.current)setTrackId(rallyNextCourse(campaign.nextStage));
  },[campaign.ready,campaign.nextStage]);
  useEffect(()=>{
    document.addEventListener('selectstart',suppressGameCallout);
    return ()=>{document.removeEventListener('selectstart',suppressGameCallout);inputs.current.clear();void audioRef.current?.close().catch(()=>{});};
  },[]);

  function toggleSound(){
    const next=!sound;
    setSound(next);
    if(!next){void audioRef.current?.suspend().catch(()=>{});return;}
    try{
      const Audio=window.AudioContext||window.webkitAudioContext;
      if(!Audio){setSound(false);return;}
      audioRef.current??=new Audio();
      void audioRef.current.resume().catch(()=>setSound(false));
    }catch{setSound(false);}
  }

  function startCourse(courseId){
    if(!campaign.ready||!TRACKS[courseId])return;
    explicitlySelected.current=true;setTrackId(courseId);
    inputs.current.clear();
    raceRef.current=newRace(courseId,carId);
    ghostRef.current=mode==='time'?(friend?.trackId===courseId?friend:useGhost?records[courseId]:null):null;
    rivalsRef.current=mode==='race'?newRivals(courseId):[];
    countdown.current=3;setHUD(emptyHUD);setResult(null);setSharedLink('');setFeedback('');
    if(sound)void audioRef.current?.resume().catch(()=>{});
    setScreen('race');
  }
  function start(){startCourse(trackId);}

  function finish(race){
    inputs.current.clear();
    // Save immediately at the finish line, before the result screen appears.
    // The shared account hook writes a local checkpoint and syncs the server.
    const clearedStage=rallyClearedStage(race,campaign.nextStage);
    if(clearedStage!==null)campaign.completeStage(clearedStage);
    const replay=unpackReplay(packReplay(race));
    const improved=Boolean(replay&&(!best||replay.time<best.time));
    if(improved){
      const updated=records.map((record,index)=>index===trackId?replay:record);
      setRecords(updated);
      try{
        const key=rallyAccountKey(SAVE_KEY,uid);
        if(!key)throw Error('No signed-in account');
        localStorage.setItem(key,JSON.stringify(updated.map(record=>record?.code||null)));
      }
      catch{setFeedback('تعذّر حفظ الرقم على هذا الجهاز. تقدر تحفظه كرابط تحدّي.');}
    }
    setHUD(readHUD(race,0,ghostRef.current,rivalsRef.current));
    setResult({time:race.time,medal:race.finished?medalFor(track,race.time):'',improved,replay,
      timedOut:race.timedOut,clearedStage,opponent:ghostRef.current,splitTimes:race.splits.slice(),
      position:rivalsRef.current.length?rallyRank(race,rivalsRef.current):null,
      cuts:race.cuts,jumps:race.jumps,incidents:race.incidents,cleanDrifts:race.cleanDrifts});
    setScreen('result');
  }

  useEffect(()=>{
    const node=canvas.current;
    if(!node||!raceRef.current)return;
    const ctx=node.getContext('2d',{alpha:false});
    if(!ctx)return;
    let width=0,height=0,frame=0,last=null,carry=0,lastHud=0;
    const race=raceRef.current;
    const paint=(input={})=>{if(width>0&&height>0)drawRally(ctx,width,height,track,race,ghostRef.current,input,rivalsRef.current);};
    const resize=()=>{
      const rect=node.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,1.75);
      width=rect.width;height=rect.height;
      node.width=Math.round(width*dpr);node.height=Math.round(height*dpr);
      ctx.setTransform(dpr,0,0,dpr,0,0);paint();
    };
    const resizeObserver=new ResizeObserver(resize);
    resizeObserver.observe(node);resize();
    if(screen!=='race')return ()=>resizeObserver.disconnect();

    function pause(){
      inputs.current.clear();setScreen('paused');
    }
    function visibility(){if(document.hidden)pause();}
    function keyDown(event){
      if(event.code==='KeyP'||event.code==='Escape'){event.preventDefault();pause();return;}
      if(event.target?.closest?.('input,textarea,[contenteditable=true]'))return;
      const action=shortcuts[event.code]||shortcuts[event.key.toLowerCase()];
      if(action){event.preventDefault();inputs.current.set(event.code,action);}
    }
    function keyUp(event){inputs.current.delete(event.code);}
    function releasePointer(event){inputs.current.delete(event.pointerId);}
    function tick(now){
      if(last!==null)carry+=Math.min(.12,(now-last)/1000);
      last=now;
      const pressed=new Set(inputs.current.values());
      const input={steer:Number(pressed.has('right'))-Number(pressed.has('left')),
        brake:pressed.has('brake'),boost:pressed.has('boost')};
      while(carry>=STEP){
        if(countdown.current>0){
          countdown.current=Math.max(0,countdown.current-STEP);
          if(countdown.current===0&&sound)cue(audioRef.current,'start');
        }else{
          const flashed=race.flashUntil;
          advanceRace(race,input);
          advanceRivals(rivalsRef.current,STEP,race);
          resolveRaceTraffic(race,rivalsRef.current);
          if(sound&&race.flashUntil!==flashed)cue(audioRef.current,race.flash);
          if(race.finished||race.timedOut){
            if(sound&&race.finished)cue(audioRef.current,'finish');
            paint(input);finish(race);return;
          }
        }
        carry-=STEP;
      }
      if(now-lastHud>95){setHUD(readHUD(race,countdown.current,ghostRef.current,rivalsRef.current));lastHud=now;}
      paint(input);
      frame=requestAnimationFrame(tick);
    }
    window.addEventListener('keydown',keyDown);window.addEventListener('keyup',keyUp);
    window.addEventListener('blur',pause);document.addEventListener('visibilitychange',visibility);
    window.addEventListener('pointerup',releasePointer,true);window.addEventListener('pointercancel',releasePointer,true);
    frame=requestAnimationFrame(tick);
    return ()=>{
      cancelAnimationFrame(frame);resizeObserver.disconnect();
      window.removeEventListener('keydown',keyDown);window.removeEventListener('keyup',keyUp);
      window.removeEventListener('blur',pause);document.removeEventListener('visibilitychange',visibility);
      window.removeEventListener('pointerup',releasePointer,true);window.removeEventListener('pointercancel',releasePointer,true);
      inputs.current.clear();
    };
  },[screen,sound,trackId]);

  function selectTrack(index){
    explicitlySelected.current=true;setTrackId(index);setSharedLink('');setFeedback('');
  }
  function selectCar(index){
    setCarId(index);
    try{const key=rallyAccountKey(CAR_KEY,uid);if(key)localStorage.setItem(key,String(index));}catch{}
  }
  function returnToGarage(){
    if(result?.clearedStage!==null&&result?.clearedStage!==undefined){
      setTrackId(rallyNextCourse(Math.max(campaign.nextStage,result.clearedStage+1)));
    }
    setScreen('garage');setSharedLink('');setFeedback('');
  }
  function importReplay(){
    const replay=readChallenge(importText);
    if(!replay){setFeedback('الرابط أو رمز التحدّي غير صالح.');return;}
    setFriend(replay);setMode('time');selectTrack(replay.trackId);setImportText('');setFeedback('تسجيل صاحبك جاهز للسباق.');
  }
  async function shareRace(replay){
    if(!replay)return;
    const url=challengeLink(replay.code);
    setSharedLink(url);setFeedback('');
    try{
      await navigator.clipboard.writeText(url);setFeedback('تم نسخ رابط التحدّي.');
    }catch{
      setFeedback('انسخ رابط التحدّي من الحقل.');
      requestAnimationFrame(()=>feedbackBox.current?.select());
    }
  }
  const shareFields=<>
    {feedback&&<p className="rally-feedback" role="status">{localizeRaw(feedback)}</p>}
    {sharedLink&&<label className="rally-label">{localizeRaw("رابط التحدّي")}
      <input dir="ltr" readOnly ref={feedbackBox} value={sharedLink} onFocus={event=>event.target.select()}/>
    </label>}
  </>;
  const pointer=(key)=>({
    onPointerDown:event=>inputs.current.pointerDown(event,key),
    onContextMenu:suppressGameCallout,onDragStart:suppressGameCallout,
    onLostPointerCapture:event=>inputs.current.delete(event.pointerId),
    onPointerUp:event=>inputs.current.delete(event.pointerId),
    onPointerCancel:event=>inputs.current.delete(event.pointerId),
  });

  if(screen==='garage')return <main className="moon-rally rally-garage" onContextMenu={suppressGameCallout} onDragStart={suppressGameCallout} dir={isRTL()?'rtl':'ltr'}>
    <div className="rally-menu">
      <header className="rally-hero">
        <button type="button" className="rally-subtle" onClick={onExit}>{localizeRaw("‹ قسم الألعاب")}</button>
        <div className="rally-hero-copy">
          <p>{localizeRaw("سباق سيارات · تحدّي الأصدقاء")}</p>
          <h1>{localizeRaw("رالي وادي القمر")}</h1>
          <span>{localizeRaw("تجاوز المنافسين أو سجّل أفضل وقت وتحدّى أصحابك.")}</span>
        </div>
      </header>
      <div className="rally-menu-body">
        <div className="rally-campaign" role="status" aria-live="polite">
          {!campaign.ready?localizeRaw('جارٍ تحميل اللعبة…'):allCoursesComplete?
            <strong>{localizeRaw('أكملت المرحلة')} <bdi>{TRACKS.length} / {TRACKS.length}</bdi> ✓</strong>:
            <><strong>{localizeRaw('المرحلة التالية')} <bdi>{campaign.nextStage} / {TRACKS.length}</bdi></strong>
              <span>{localizeRaw(TRACKS[rallyNextCourse(campaign.nextStage)].name)}</span></>}
        </div>
        <section className="rally-mode" aria-label={localizeRaw("طريقة اللعب")}>
          <button type="button" aria-pressed={mode==='race'} onClick={()=>setMode('race')}><strong>{localizeRaw("سباق 4 سيارات")}</strong><span>{localizeRaw("نافس 3 سيارات داخل اللعبة")}</span></button>
          <button type="button" aria-pressed={mode==='time'} onClick={()=>setMode('time')}><strong>{localizeRaw("ضد الساعة")}</strong><span>{localizeRaw("اكسر رقمك أو تسجيل صاحبك")}</span></button>
        </section>
        <section className="rally-track-list" aria-label={localizeRaw("الحلبات")}>
          {TRACKS.map((item,i)=><button type="button" className="rally-track" key={item.en} aria-pressed={i===trackId}
            style={{'--rally-track-color':item.sky[1]}} onClick={()=>selectTrack(i)}>
            <span>{localizeRaw('المرحلة')} <bdi>{i+1}</bdi>{campaign.ready&&i+1<campaign.nextStage?' ✓':''}</span>
            <strong>{localizeRaw(item.name)}</strong><span>{localizeRaw(item.terrain)}</span>
            <span className="rally-record">{records[i]?<bdi>{formatTime(records[i].time)}</bdi>:localizeRaw('سجّل وقتك الأول')}</span>
          </button>)}
        </section>
        <div className="rally-targets" aria-label={localizeRaw("الأوقات المستهدفة")}>
          {track.medals.map((time,i)=><span key={time}>{[localizeRaw('ذهبية'),localizeRaw('فضية'),localizeRaw('برونزية')][i]} <bdi>{formatTime(time).slice(0,-4)}</bdi></span>)}
        </div>
        <section className="rally-car-list" aria-labelledby="rally-garage-title">
          <h2 id="rally-garage-title">{localizeRaw("اختَر سيارتك")}</h2>
          <div className="rally-track-list">
            {CARS.map((car,i)=><button type="button" className="rally-track" key={localizeRaw(car.name)} aria-pressed={i===carId}
              style={{'--rally-track-color':car.highlight}} onClick={()=>selectCar(i)}>
              <CarPreview car={car}/><strong>{localizeRaw(car.name)}</strong><span>{localizeRaw(car.description)}</span>
            </button>)}
          </div>
        </section>
        {mode==='time'&&(friend?.trackId===trackId?<div className="rally-option"><span>{localizeRaw("تحدّي صديق · ")}{localizeRaw(CARS[friend.carId].name)} · <bdi>{formatTime(friend.time)}</bdi></span>
          <button type="button" className="rally-subtle" onClick={()=>{setFriend(null);setFeedback('');}}>{localizeRaw("إزالة التحدّي")}</button></div>:
          best&&<label className="rally-option"><input type="checkbox" checked={useGhost} onChange={event=>setUseGhost(event.target.checked)}/>{localizeRaw(" سابق تسجيل أفضل جولاتي")}</label>)}
        <div className="rally-actions">
          <button type="button" className="rally-primary" disabled={!campaign.ready} onClick={start}>{mode==='race'?localizeRaw('ابدأ سباق السيارات'):friend?.trackId===trackId?localizeRaw('ابدأ التحدّي'):localizeRaw('ابدأ السباق')}</button>
          <button type="button" className="rally-subtle" onClick={()=>setDetails(v=>!v)} aria-expanded={details}>{localizeRaw("استيراد تحدّي")}</button>
          {best&&<button type="button" className="rally-subtle" onClick={()=>void shareRace(best)}>{localizeRaw("شارك أفضل وقت")}</button>}
          <button type="button" className="rally-subtle" onClick={toggleSound}>{sound?localizeRaw('كتم صوت اللعبة'):localizeRaw('تشغيل صوت اللعبة')}</button>
        </div>
        {details&&<form className="rally-import" onSubmit={event=>{event.preventDefault();importReplay();}}>
          <label className="rally-label">{localizeRaw("رابط أو رمز التحدّي")}
            <input dir="ltr" value={importText} maxLength={2600} onChange={event=>setImportText(event.target.value)}/>
          </label>
          <button type="submit" className="rally-subtle" disabled={!importText.trim()}>{localizeRaw("تحميل التحدّي")}</button>
        </form>}
        {shareFields}
        <p className="rally-help">{localizeRaw("السيارة تتسارع تلقائيًا. اضغط الفرامل مع أحد السهمين للانزلاق. الانزلاق المضبوط والشرائط الزرقاء يشحنان التيربو، والمنحدرات للقفز.")}</p>
      </div>
    </div>
  </main>;

  const progress=Math.min(1,hud.distance/track.length);
  return <main className="moon-rally rally-race" onContextMenu={suppressGameCallout} onDragStart={suppressGameCallout} dir={isRTL()?'rtl':'ltr'}>
    <canvas ref={canvas} aria-label={localizeRaw("مضمار رالي وادي القمر")}/>
    <div className="rally-hud">
      <div className="rally-hud-head">
        <div><strong>{localizeRaw(track.name)}</strong><span>{localizeRaw("القطاع ")}<bdi>{Math.min(3,hud.splits+1)} / 3</bdi></span></div>
        <div className="rally-timer"><bdi>{formatTime(hud.time)}</bdi>
          {rivalsRef.current.length>0&&<span className="rally-position">{localizeRaw("المركز ")}<bdi>{hud.position} / 4</bdi></span>}
          {ghostRef.current&&<span className={hud.gap!==null&&Math.abs(hud.gap)>=.05?(hud.gap<0?'rally-ahead':'rally-behind'):undefined}>
            {hud.gap===null?<>{localizeRaw("وقت التحدّي ")}<bdi>{formatTime(ghostRef.current.time)}</bdi></>:
              Math.abs(hud.gap)<.05?localizeRaw('متعادل'):<>{hud.gap<0?localizeRaw('متقدّم'):localizeRaw('متأخّر')} <bdi>{Math.abs(hud.gap).toFixed(1)}</bdi>{localizeRaw(" ث")}</>}
          </span>}
        </div>
        <button type="button" className="rally-subtle" onClick={()=>{inputs.current.clear();setScreen('paused');}}
          disabled={screen!=='race'} aria-label={localizeRaw("إيقاف مؤقت")}><i className="rally-pause-symbol" aria-hidden="true"/></button>
      </div>
      <div className="rally-meter" role="progressbar" aria-label={localizeRaw("تقدّم السباق")} aria-valuenow={Math.round(progress*100)}>
        <i style={{width:progress*100+'%'}}/>
      </div>
      {rivalsRef.current.length>0&&<div className="rally-rivals-rail" dir="ltr" aria-label={localizeRaw("تقدّم السيارات المنافسة")}>
        {hud.opponentProgress.map((distance,i)=><i key={i} title={localizeRaw(rivalsRef.current[i].name)} style={{left:Math.min(100,distance/track.length*100)+'%',background:rivalsRef.current[i].paint.highlight}}/>)}
        <i className="rally-you-dot" title={localizeRaw("أنت")} style={{left:progress*100+'%'}}/>
      </div>}
    </div>
    {screen==='race'&&hud.countdown>0&&<div className="rally-countdown" aria-live="polite">{hud.countdown}</div>}
    {screen==='race'&&hud.flash&&<div className="rally-event" role="status">{localizeRaw(events[hud.flash])}</div>}
    {screen==='race'&&<div className="rally-controls" dir="ltr">
      <div className="rally-control-row">
        <button type="button" aria-label={localizeRaw("يسار")} {...pointer('left')}>‹</button>
        <button type="button" aria-label={localizeRaw("يمين")} {...pointer('right')}>›</button>
      </div>
      <div className="rally-dash" dir={isRTL()?'rtl':'ltr'}><div className="rally-dash-top" aria-hidden="true"><b>G{gearForSpeed(hud.speed)}</b><i className={Math.abs(upcomingTurn(track,hud.distance))>.3?'turn-active':''}>{upcomingTurn(track,hud.distance)<-.3?'‹‹':upcomingTurn(track,hud.distance)>.3?'››':'↑'}</i></div><div className="rally-tach" aria-hidden="true">{Array.from({length:8},(_,i)=><i key={i} className={Math.min(8,Math.ceil((hud.speed/(CARS[carId].boostSpeed||60))*8))>i?'lit':''}/>)}</div><strong><bdi>{Math.round(hud.speed*3.6)}</bdi></strong><span>{localizeRaw("كم/س")}</span>
        <div className="rally-meter" role="progressbar" aria-label={localizeRaw("شحن التيربو")} aria-valuenow={Math.round(hud.boost*100)}>
          <i style={{width:hud.boost*100+'%'}}/>
        </div>
      </div>
      <div className="rally-control-row">
        <button type="button" {...pointer('brake')}>{localizeRaw("فرامل")}</button>
        <button type="button" className="rally-nitro" {...pointer('boost')}>{localizeRaw("تيربو")}</button>
      </div>
    </div>}
    {screen!=='race'&&<div className="rally-overlay">
      <section className="rally-dialog">
        {screen==='paused'?<>
          <h1>{localizeRaw("السباق متوقف")}</h1>
          <button type="button" className="rally-primary" onClick={()=>setScreen('race')}>{localizeRaw("استئناف")}</button>
          <button type="button" className="rally-subtle" onClick={start}>{localizeRaw("إعادة السباق")}</button>
          <button type="button" className="rally-subtle" onClick={()=>setScreen('garage')}>{localizeRaw("اختيار حلبة")}</button>
        </>:<>
          <h1>{result.timedOut?localizeRaw('انتهى الوقت'):localizeRaw('خط النهاية')}</h1>
          <div className="rally-final-time"><bdi>{formatTime(result.time)}</bdi></div>
          {result.position!==null&&!result.timedOut&&<p className="rally-finish-position">{result.position===1?localizeRaw('🏁 فزت بالسباق!'):localizeRaw('أنهيت السباق')}{localizeRaw(" · المركز ")}<bdi>{result.position} / 4</bdi></p>}
          <p>{result.medal?localizeRaw('ميدالية '+medals[result.medal]):result.timedOut?localizeRaw('جرّب مسارًا أنظف ووفر التيربو للخطوط المستقيمة.'):localizeRaw('أكملت السباق')}{result.improved?localizeRaw(' · رقم شخصي جديد'):''}</p>
          {result.opponent&&!result.timedOut&&<p>{result.time<result.opponent.time?localizeRaw('سبقت التسجيل'):result.time===result.opponent.time?localizeRaw('تعادل مع التسجيل'):localizeRaw('التسجيل سبقك')}</p>}
          <div className="rally-targets"><span>{localizeRaw("طرق مختصرة ")}{result.cuts}</span><span>{localizeRaw("قفزات ")}{result.jumps}</span>
            <span>{localizeRaw("انزلاقات مضبوطة ")}{result.cleanDrifts}</span><span>{localizeRaw("اصطدامات ")}{result.incidents}</span></div>
          {result.splitTimes.length>0&&<div className="rally-targets">
            {result.splitTimes.map((time,i)=><span key={i}>{localizeRaw("قطاع ")}{i+1} <bdi>{formatTime(time-(result.splitTimes[i-1]||0))}</bdi></span>)}
            {!result.timedOut&&result.splitTimes.length===2&&<span>{localizeRaw("قطاع 3 ")}<bdi>{formatTime(result.time-result.splitTimes[1])}</bdi></span>}
          </div>}
          {result.clearedStage!==null&&result.clearedStage<TRACKS.length?
            <button type="button" className="rally-primary" onClick={()=>startCourse(rallyNextCourse(Math.max(campaign.nextStage,result.clearedStage+1)))}>
              {localizeRaw('المرحلة التالية')} · {localizeRaw(TRACKS[rallyNextCourse(Math.max(campaign.nextStage,result.clearedStage+1))].name)}
            </button>:<button type="button" className="rally-primary" onClick={start}>{localizeRaw("سباق آخر")}</button>}
          {result.clearedStage!==null&&result.clearedStage<TRACKS.length&&<button type="button" className="rally-subtle" onClick={start}>{localizeRaw('إعادة السباق')}</button>}
          {result.replay&&<button type="button" className="rally-subtle" onClick={()=>void shareRace(result.replay)}>{localizeRaw("شارك تحدّي هذه الجولة")}</button>}
          <button type="button" className="rally-subtle" onClick={returnToGarage}>{localizeRaw("الحلبات")}</button>
          {shareFields}
        </>}
      </section>
    </div>}
  </main>;
}
