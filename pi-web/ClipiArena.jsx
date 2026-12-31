import React,{useCallback,useEffect,useRef,useState} from 'react';
import {ui,isRTL,interfaceLocale} from './interface-language.mjs';
import {createArenaMotion,joystickVector} from './arena-motion.mjs';
import {ARENA_GEOMETRY_VERSION,cameraRelativeVector} from './arena-world.mjs';
import ArenaArmory from './ArenaArmory';
import ArenaProfile,{ArenaInvite} from './ArenaProfile';
import ArenaVoice from './ArenaVoice';
import {normalizeArenaSelection} from './arena-catalog.mjs';
import {arenaLookYaw,aimDragExceeded,ARENA_TAP_PULSE} from './arena-input.mjs';
import {createArenaEffects,createArenaSoundCursor} from './arena-sounds.mjs';
let arena3dPromise;
const preloadArenaArt=()=>arena3dPromise??=import('./arena-3d.mjs').then(async mod=>({mod,assets:await mod.preloadArena3D()})).catch(e=>{arena3dPromise=null;throw e;});
import './clipi-arena.css';
import heroURL from './assets/arena/arena-realistic-hero.webp';

const uiCode={
  ARENA_UNAVAILABLE:'ساحة كليبي غير متاحة الآن',ARENA_VISIT:'أعد الدخول إلى الغرفة',ARENA_ROOM_ENDED:'انتهى البث',
  ARENA_NO_ROUND:'لا توجد جولة مفتوحة',ARENA_HOST_ONLY:'للمضيف فقط',ARENA_NEED_PLAYERS:'تحتاج الجولة إلى لاعبين على الأقل',
  ROUND_FULL:'الجولة ممتلئة',ROUND_RUNNING:'الجولة جارية',ARENA_RESULT:'انتظر انتهاء احتفال الفائز',
  ARENA_UPDATE_REQUIRED:'حدّث كليبي لتشغيل الساحة ثلاثية الأبعاد',ARENA_RETRY:'تعذر الاتصال بالساحة، نحاول مجددًا',ARENA_BUSY:'الساحة مزدحمة، حاول مجددًا',
};
const gameName=()=>ui('ساحة كليبي');
const errorText=code=>ui(uiCode[code]||'تعذر الاتصال بالساحة، نحاول مجددًا');
const weaponLabel=key=>ui({pistol:'مسدس',auto:'رشاش',scout:'قناصة',shotgun:'بندقية رش'}[key]||'التقط سلاحًا');
const timeLabel=ms=>{const sec=Math.max(0,Math.ceil((ms||0)/1000));return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');};
const ZERO=()=>({x:0,y:0,fire:false,ax:null,ay:null,look:false});
const Button=({children,onClick,disabled,kind='',label,testID})=><button type="button" data-clipi-control="true" data-testid={testID}
  aria-label={label} className={'ca-button '+kind} disabled={disabled} onClick={onClick}>{children}</button>;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
// CSS landscape fallback rotates the gameplay surface clockwise, but browser
// pointer events remain in physical viewport coordinates. Convert to game axes.
const rotatedGame=()=>window.matchMedia('(orientation: portrait)').matches;
export const gamePointerDelta=(x,y,rotated=rotatedGame())=>rotated?{x:y,y:-x}:{x,y};

function ArenaCanvas({latest,mapRef,viewer,enabled,cameraYawRef,inputRef,onLook,onFailure}){
 const canvasRef=useRef(null),miniRef=useRef(null),viewRef=useRef({viewer,enabled,onFailure}),drag=useRef(null),perspectiveRef=useRef('third');const [perspective,setPerspective]=useState('third');
 viewRef.current={viewer,enabled,onFailure};
 useEffect(()=>{
   const canvas=canvasRef.current,mini=miniRef.current;if(!canvas)return;
   let alive=true,raf,last=0,resource=null,renderer=null,mapId=null,failed=false,motion=null;
   preloadArenaArt().then(value=>{if(alive)resource=value;}).catch(()=>{if(alive)viewRef.current.onFailure?.();});
   const draw=t=>{
     if(!alive)return;raf=requestAnimationFrame(draw);
     if(failed||!viewRef.current.enabled||document.hidden||t-last<16)return;last=t;
     const entry=latest.current,map=mapRef.current;
     if(!resource||!entry?.state?.startedAt||!map||entry.state.id!==map.round)return;
     if(map.map.version!==ARENA_GEOMETRY_VERSION){failed=true;viewRef.current.onFailure?.('ARENA_UPDATE_REQUIRED');return;}
     try{
       if(mapId!==map.round){
         renderer?.dispose();renderer=resource.mod.createArena3D(canvas,mini,resource.assets,map.map);motion=createArenaMotion(map.map);mapId=map.round;
         const subject=entry.state.players.find(p=>p.id===viewRef.current.viewer&&p.alive)||entry.state.players.find(p=>p.alive);
         cameraYawRef.current=subject?.aim??0;
       }
       const delta=clamp((t-entry.received)/1000,0,.12);
       const sampled=motion.sample(entry.state,entry.received,t,entry.you);
       // Preserve a deliberately chosen view instead of snapping back after idle.
       renderer.render(sampled,viewRef.current.viewer,entry.you,cameraYawRef.current,delta,t,perspectiveRef.current);
       canvas.dataset.cameraYaw=String(cameraYawRef.current);
     }catch(e){failed=true;console.warn('Arena 3D renderer unavailable:',e?.message);viewRef.current.onFailure?.();}
   };
   raf=requestAnimationFrame(draw);
   return()=>{alive=false;cancelAnimationFrame(raf);renderer?.dispose();};
 },[latest,mapRef,cameraYawRef]);
 function down(e){if(drag.current)return;e.preventDefault();drag.current={id:e.pointerId,x:e.clientX,y:e.clientY};e.currentTarget.setPointerCapture(e.pointerId);}
 function move(e){const d=drag.current;if(!d||d.id!==e.pointerId)return;const p=gamePointerDelta(e.clientX-d.x,e.clientY-d.y);d.x=e.clientX;d.y=e.clientY;cameraYawRef.current=arenaLookYaw(cameraYawRef.current,p.x);inputRef.current.look=true;onLook?.(true);}
 function up(e){if(drag.current?.id===e.pointerId)drag.current=null;}
 return <div className="ca-board" dir="ltr"><canvas className="ca-canvas ca-canvas-3d" ref={canvasRef} aria-label={ui('جزيرة ساحة كليبي')}
   onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up}/>
   <canvas className="ca-minimap" ref={miniRef} width="138" height="103" aria-hidden="true"/>
   <button type="button" className="ca-camera-mode" style={{position:'absolute',top:'12px',right:'12px',zIndex:3,background:'#17282c99',color:'#fff',border:'1px solid #dfd2b775',borderRadius:8,padding:'8px 10px'}} onClick={()=>{const next=perspectiveRef.current==='first'?'third':'first';perspectiveRef.current=next;setPerspective(next)}}>{ui(perspective==='first'?'منظور ثالث':'منظور أول')}</button><div className="ca-orbit-hint">{ui('اسحب المشهد لتدوير الكاميرا')}</div></div>;
}

function TouchControls({inputRef,cameraYawRef,active,onChange,release}){
  const joy=useRef(null),fire=useRef(null),pulseTimer=useRef(null),[thumb,setThumb]=useState([0,0]),[shooting,setShooting]=useState(false),[aiming,setAiming]=useState(false);
  const activeRef=useRef(active);activeRef.current=active;
  function emit(force=false){onChange(force);}
  function changeJoy(e){
    const j=joy.current;if(!j||j.id!==e.pointerId)return;
    const point=gamePointerDelta(e.clientX-j.x,e.clientY-j.y),v=joystickVector(point.x,point.y);
    inputRef.current.x=v.x;inputRef.current.y=v.y;if(Math.hypot(v.x,v.y)>.08&&!inputRef.current.fire&&!fire.current?.dragged)inputRef.current.look=false;setThumb([v.x*33,v.y*33]);emit();
  }
  function clearFireTimers(){clearTimeout(pulseTimer.current);pulseTimer.current=null;}
  function firing(value){inputRef.current.fire=value;setShooting(value);emit(true);}
  function beginFire(e){
    if(fire.current)return;e.preventDefault();clearFireTimers();firing(false);
    const f={id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,dragged:false};
    fire.current=f;e.currentTarget.setPointerCapture(e.pointerId);
  }
  function changeFire(e){
    const f=fire.current;if(!f||f.id!==e.pointerId)return;
    const total=gamePointerDelta(e.clientX-f.x,e.clientY-f.y);
    if(!f.dragged&&!aimDragExceeded(total.x,total.y))return;
    const move=gamePointerDelta(e.clientX-f.lastX,e.clientY-f.lastY);f.lastX=e.clientX;f.lastY=e.clientY;
    if(!f.dragged){f.dragged=true;clearFireTimers();inputRef.current.fire=false;setShooting(false);setAiming(true);}
    cameraYawRef.current=arenaLookYaw(cameraYawRef.current,move.x);
    inputRef.current.look=true;inputRef.current.ax=null;inputRef.current.ay=null;emit(true);
  }
  function upJoy(e){if(joy.current?.id!==e.pointerId)return;joy.current=null;inputRef.current.x=0;inputRef.current.y=0;setThumb([0,0]);emit(true);}
  function upFire(e,cancel=false){
    const f=fire.current;if(!f||f.id!==e.pointerId)return;
    fire.current=null;clearFireTimers();setAiming(false);
    // Decide only after release; a slow renderer can delay pointermove
    // delivery, so a stationary timer cannot safely distinguish a drag.
    if(!cancel&&!f.dragged){
      const total=gamePointerDelta(e.clientX-f.x,e.clientY-f.y);
      if(aimDragExceeded(total.x,total.y)){f.dragged=true;cameraYawRef.current=arenaLookYaw(cameraYawRef.current,total.x);inputRef.current.look=true;}
    }
    if(!cancel&&!f.dragged&&activeRef.current){
      inputRef.current.look=true;firing(true);pulseTimer.current=setTimeout(()=>{pulseTimer.current=null;firing(false)},ARENA_TAP_PULSE);
    }else firing(false);
    inputRef.current.ax=null;inputRef.current.ay=null;
  }
  useEffect(()=>{
    if(!active){clearFireTimers();joy.current=null;fire.current=null;setThumb([0,0]);setShooting(false);setAiming(false);release();return;}
    const keys=new Set();
    const update=()=>{
      const x=Number(keys.has('d')||keys.has('ArrowRight'))-Number(keys.has('a')||keys.has('ArrowLeft')),y=Number(keys.has('s')||keys.has('ArrowDown'))-Number(keys.has('w')||keys.has('ArrowUp')),n=Math.max(1,Math.hypot(x,y));
      inputRef.current.x=x/n;inputRef.current.y=y/n;inputRef.current.fire=keys.has(' ');if(x||y)inputRef.current.look=false;
      setThumb([x/n*33,y/n*33]);setShooting(inputRef.current.fire);onChange();
    };
    const allowed=['a','s','d','w','ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '];
    const down=e=>{if(!activeRef.current||!allowed.includes(e.key)||/INPUT|TEXTAREA/.test(document.activeElement?.tagName))return;e.preventDefault();keys.add(e.key);update();};
    const up=e=>{if(keys.delete(e.key)){e.preventDefault();update();}};
    const stop=()=>{keys.clear();clearFireTimers();joy.current=null;fire.current=null;setThumb([0,0]);setShooting(false);setAiming(false);release();};
    window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',stop);document.addEventListener('visibilitychange',stop);
    return()=>{window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',stop);document.removeEventListener('visibilitychange',stop);clearFireTimers();release();};
  },[active,inputRef,onChange,release]);
  if(!active)return null;
  return <div className="ca-touch" dir="ltr">
    <button type="button" data-clipi-control="true" aria-label={ui('عصا الحركة')} className="ca-joystick" data-testid="arena-joystick"
      onPointerDown={e=>{if(joy.current)return;e.preventDefault();const r=e.currentTarget.getBoundingClientRect();joy.current={id:e.pointerId,x:r.left+r.width/2,y:r.top+r.height/2};e.currentTarget.setPointerCapture(e.pointerId);changeJoy(e);}}
      onPointerMove={changeJoy} onPointerUp={upJoy} onPointerCancel={upJoy} onLostPointerCapture={upJoy}>
      <span className="ca-joy-guide" aria-hidden="true">✦</span><span className="ca-stick" style={{transform:'translate('+thumb[0]+'px,'+thumb[1]+'px)'}}/></button>
    <button type="button" data-clipi-control="true" aria-label={ui('إطلاق')} className={'ca-fire '+(shooting||aiming?'active':'')} data-testid="arena-fire"
      onPointerDown={beginFire}
      onPointerMove={changeFire} onPointerUp={e=>upFire(e)} onPointerCancel={e=>upFire(e,true)} onLostPointerCapture={e=>upFire(e,true)}>
      <svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="12" fill="none" stroke="currentColor" strokeWidth="2.2"/><path d="M22 3v11M22 30v11M3 22h11M30 22h11" stroke="currentColor" strokeWidth="2.4"/><circle cx="22" cy="22" r="3" fill="currentColor"/></svg>
      <span>{ui('إطلاق')}</span>
    </button>
  </div>;
}
function sound(ctx,type){
  // Short, original synthesized UI effects only. No soundtrack or external
  // assets. Opt-in and intentionally quiet so the room conversation remains audible.
  if(!ctx||ctx.state!=='running')return;
  try{
    const t=ctx.currentTime,osc=ctx.createOscillator(),g=ctx.createGain();
    osc.type=type==='win'?'triangle':'sine';osc.frequency.setValueAtTime(type==='win'?523:180,t);
    osc.frequency.exponentialRampToValueAtTime(type==='win'?784:85,t+.20);g.gain.setValueAtTime(.045,t);g.gain.exponentialRampToValueAtTime(.001,t+.25);osc.connect(g).connect(ctx.destination);osc.start(t);osc.stop(t+.27);
  }catch{}
}
function WinnerEntrance({winner,onDone,practice=false}){
  useEffect(()=>{const t=setTimeout(onDone,7000);return()=>clearTimeout(t);},[winner.id,onDone]);
  return <div className="ca-winner-entrance" role="status" data-testid="arena-winner-entrance" aria-live="polite" dir={isRTL()?'rtl':'ltr'}>
    <div className="ca-winner-rays"/><div className="ca-winner-border">
    <svg viewBox="0 0 180 128" className="ca-crown" aria-hidden="true"><defs><linearGradient id="ca-crown-gold" x1=".15" y1="0" x2=".95" y2="1"><stop stopColor="#fff6d0"/><stop offset=".42" stopColor="#eac56d"/><stop offset="1" stopColor="#8a591e"/></linearGradient></defs><path d="M20 30L56 63L90 15L124 63L160 30L148 102H32Z" fill="url(#ca-crown-gold)" stroke="#fff3b7" strokeWidth="3"/><path d="M33 84H147V107H33Z" fill="#bc8233" stroke="#ffedae" strokeWidth="3"/><path d="M90 55L102 71L90 88L78 71Z" fill="#157f74" stroke="#d9ffec" strokeWidth="2"/>{[20,90,160].map((x,i)=><circle key={x} cx={x} cy={i===1?15:30} r="7" fill="#fff1ae"/>)}</svg>
      <span className="ca-winner-kicker">{gameName()}</span>
      <strong>{winner.name}</strong><span>{practice?ui('فوز في التدريب'):ui('ملك الساحة')+' · '+ui('لقب لمدة 24 ساعة')}</span>
    </div>
  </div>;
}

export default function ClipiArena({roomId,act,summary,visible,roomHidden=false,onOpen,onClose,isHost,speakerMuted,voice,standalone=false,practice=false,practiceAppearance=null,onReplay,onToggleFullscreen,nativeFullscreen=false}){
  const actRef=useRef(act),summaryRef=useRef(summary),sock=useRef(null),gen=useRef(0),wanted=useRef(null),retry=useRef(null),disposed=useRef(false),connecting=useRef(false),attempts=useRef(0);
  const latest=useRef(null),mapRef=useRef(null),you=useRef(null),inputRef=useRef(ZERO()),cameraYawRef=useRef(0),lastSend=useRef(0),hudAt=useRef(0),eventCursor=useRef({round:null,id:0}),knownWinner=useRef(new Set());
  const [status,setStatus]=useState('idle'),[snap,setSnap]=useState(null),[issue,setIssue]=useState(''),[leader,setLeader]=useState(null),[leaderOpen,setLeaderOpen]=useState(false),[leaderBusy,setLeaderBusy]=useState(false),[focus,setFocus]=useState(null),[win,setWin]=useState(null),[news,setNews]=useState(null);
  const [clock,setClock]=useState(0);
  useEffect(()=>{if(!visible)return;const t=setInterval(()=>setClock(performance.now()),250);return()=>clearInterval(t);},[visible]);
  const remaining=snap?Math.max(0,snap.remaining-Math.max(0,clock-(latest.current?.received||clock))):0;
  const [audio,setAudio]=useState(true),audioCtx=useRef(null),audioAllowed=useRef(false),audioFx=useRef(null),soundCursor=useRef(null),fireEdge=useRef(false),audioWanted=useRef(true);
  soundCursor.current??=createArenaSoundCursor();
  const [panel,setPanel]=useState(null),[appearance,setAppearance]=useState(()=>normalizeArenaSelection(null));
  const equipLock=useRef(false);
  const updateAppearance=useCallback(p=>setAppearance(normalizeArenaSelection(p?.selection??p?.appearance??p)),[]);
  useEffect(()=>{if(!visible||roomHidden||practice)return;let valid=true;actRef.current('arenaProfile',{}).then(p=>{if(valid)updateAppearance(p?.profile??p);}).catch(()=>{});return()=>{valid=false;};},[visible,roomHidden,updateAppearance,practice]);
  // Game effects are independent of the room speaker/microphone. A real
  // pointer or key gesture unlocks Web Audio without requesting permissions.
  audioWanted.current=audio&&visible&&!roomHidden&&!document.hidden;
  useEffect(()=>{
    const sync=()=>{audioWanted.current=audio&&visible&&!roomHidden&&!document.hidden;audioAllowed.current=audioWanted.current;audioFx.current?.setEnabled(audioWanted.current);};
    sync();document.addEventListener('visibilitychange',sync);
    return()=>document.removeEventListener('visibilitychange',sync);
  },[audio,visible,roomHidden]);
  function unlockSound(force=false){
    if(!force&&!audioWanted.current)return;
    try{
      const Audio=window.AudioContext||window.webkitAudioContext;
      if(!Audio)return;
      if(!audioCtx.current||audioCtx.current.state==='closed'){
        audioCtx.current=new Audio();audioFx.current=createArenaEffects(audioCtx.current);audioFx.current.prepare();
      }
      const ctx=audioCtx.current,fx=audioFx.current;
      fx.setEnabled(force||audioWanted.current);
      if(ctx.state!=='running')ctx.resume().then(()=>{if(!disposed.current&&audioCtx.current===ctx){fx.setEnabled(audioWanted.current);fx.setEnvironment(latest.current?.state?.status==='running');}}).catch(()=>{});
      else fx.setEnvironment(latest.current?.state?.status==='running');
    }catch{}
  }
  const selectGear=useCallback(async(category,id)=>{if(equipLock.current)return;equipLock.current=true;try{const p=await actRef.current('arenaEquip',{category,id});updateAppearance(p?.profile??p);}catch(e){setIssue(errorText(e?.message));}finally{equipLock.current=false;}},[updateAppearance]);
  const [artReady,setArtReady]=useState(false),[artFailed,setArtFailed]=useState(false);
  const artMounted=useRef(true);
  const loadArt=useCallback(()=>{setArtFailed(false);preloadArenaArt().then(()=>{if(artMounted.current)setArtReady(true);}).catch(()=>{if(artMounted.current)setArtFailed(true);});},[]);
  audioAllowed.current=audioWanted.current;actRef.current=act;summaryRef.current=summary;
  const winDone=useCallback(()=>setWin(null),[]);
  const emit=useCallback((op,extra={})=>{
    const socket=sock.current,id=latest.current?.state?.id||wanted.current;
    if(!id||socket?.readyState!==WebSocket.OPEN)return false;
    socket.send(JSON.stringify({round:id,op,...extra}));return true;
  },[]);
  const sendInput=useCallback((force=false)=>{
    const time=performance.now();if(!force&&time-lastSend.current<65)return;
    lastSend.current=time;const raw=inputRef.current,yaw=cameraYawRef.current,move=cameraRelativeVector(raw.x,raw.y,yaw);
    if(raw.fire&&!fireEdge.current&&audioAllowed.current&&!latest.current?.state?.players.find(p=>p.id===you.current)?.weapon)audioFx.current?.play('empty',{local:true});
    fireEdge.current=raw.fire;
    const aim=raw.fire||raw.look?cameraRelativeVector(raw.ax??0,raw.ay??-1,yaw):null;
    emit('input',{...move,fire:raw.fire,ax:aim?.x??null,ay:aim?.y??null});
  },[emit]);
  const change=useCallback((force=false)=>sendInput(force),[sendInput]);
  const release=useCallback(()=>{inputRef.current=ZERO();sendInput(true);},[sendInput]);
  function events(round,items,finished,winner,endedAt){
    if(eventCursor.current.round!==round)eventCursor.current={round,id:0};
    const newer=(items||[]).filter(e=>e.id>eventCursor.current.id).sort((a,b)=>a.id-b.id);
    if(newer.length){
      eventCursor.current.id=newer.at(-1).id;
      const out=newer.filter(e=>e.type==='out'&&Date.now()-e.time<15000).at(-1);
      if(out){setNews(out);if(audioAllowed.current)audioFx.current?.play('out');}
    }
    if(finished&&winner&&Date.now()-(endedAt||Date.now())<18000&&!knownWinner.current.has(round)){
      knownWinner.current.add(round);if(knownWinner.current.size>64)knownWinner.current.delete(knownWinner.current.values().next().value);
      setWin({id:round,name:winner});if(audioAllowed.current)audioFx.current?.play('win');
    }
  }
  const handleState=useRef(null);
  handleState.current=(st)=>{
    if(!st||!Array.isArray(st.players))return;
    audioFx.current?.setEnvironment(st.status==='running');
    const listener=st.players.find(p=>p.id===you.current&&p.alive)?.id||st.players.find(p=>p.id===focus&&p.alive)?.id||st.players.find(p=>p.alive)?.id;
    soundCursor.current.observe(st,listener,(kind,options)=>audioAllowed.current&&audioFx.current?.play(kind,options));
    if(wanted.current&&st.id!==wanted.current){
      wanted.current=st.id;mapRef.current=mapRef.current?.round===st.id?mapRef.current:null;
    }
    const previous=latest.current?.state;
    latest.current={state:st,received:performance.now(),you:you.current};
    attempts.current=0;
    const time=performance.now(),fresh=previous?.id!==st.id||previous?.status!==st.status||previous?.players.length!==st.players.length||previous?.events.at(-1)?.id!==st.events.at(-1)?.id;
    if(fresh||time-hudAt.current>210){hudAt.current=time;setSnap({...st,you:you.current});}
    const winner=st.players.find(p=>p.id===st.winner)?.name;
    events(st.id,st.events,st.status==='finished',winner,st.endedAt);
  };
  const disconnect=useCallback(()=>{
    gen.current++;soundCursor.current?.reset();clearTimeout(retry.current);retry.current=null;connecting.current=false;
    const s=sock.current;sock.current=null;
    if(s)try{s.close(1000,'Left Arena');}catch{}
  },[]);
  const connectRef=useRef(null);
  connectRef.current=async(round,directTicket=null)=>{
    if(disposed.current||!round)return;
    disconnect();wanted.current=round;connecting.current=true;const serial=gen.current;
    setStatus('connecting');setIssue('');
    function retryLater(){
      if(disposed.current||serial!==gen.current)return;
      connecting.current=false;sock.current=null;setStatus('offline');
      if(summaryRef.current?.status==='finished'||latest.current?.state?.status==='finished'){setStatus('idle');return;}
      const delay=Math.min(5000,700*Math.pow(1.6,attempts.current++));retry.current=setTimeout(()=>connectRef.current(wanted.current),delay);
    }
    try{
      if(practice){
        const {createPracticeTransport}=await import('./arena-practice.mjs');
        if(serial!==gen.current||disposed.current)return;
        const ws=createPracticeTransport({round,name:ui('أنت'),botName:ui('خصم آلي'),appearance:practiceAppearance,
          onHello:id=>{you.current=id;},onMap:map=>{mapRef.current={round,map};},
          onState:st=>{if(serial===gen.current)handleState.current(st);}});
        sock.current=ws;connecting.current=false;setStatus('online');ws.start();return;
      }
      const ticket=directTicket?{ticket:directTicket,round}:await actRef.current('arenaTicket',{create:false,geometryVersion:ARENA_GEOMETRY_VERSION});
      if(serial!==gen.current||disposed.current)return;
      if(!ticket?.ticket||typeof ticket.round!=='string')throw Error('ARENA_TICKET');
      wanted.current=ticket.round;
      const url=new URL('/arena/socket/'+encodeURIComponent(roomId),location.origin);url.protocol=location.protocol==='https:'?'wss:':'ws:';
      const ws=new WebSocket(url.href,['clipi-arena.v2','clipi-arena-ticket.'+ticket.ticket]);sock.current=ws;
      ws.onopen=()=>{if(serial!==gen.current){ws.close();return;}connecting.current=false;setStatus('online');};
      ws.onmessage=e=>{
        if(serial!==gen.current)return;
        let m;try{m=JSON.parse(e.data);}catch{return;}
        if(m.kind==='hello'){if(m.geometryVersion!==ARENA_GEOMETRY_VERSION){setIssue(errorText('ARENA_UPDATE_REQUIRED'));disconnect();return;}you.current=m.you;return;}
        if(m.kind==='map'){mapRef.current={round:m.round,map:m.map};return;}
        if(m.kind==='state')handleState.current(m.state);
        if(m.kind==='error')setIssue(errorText(m.code));
      };
      ws.onclose=retryLater;ws.onerror=()=>{if(serial===gen.current)setIssue(errorText('ARENA_RETRY'));};
    }catch(e){
      if(serial!==gen.current||disposed.current)return;
      const code=e?.message;setIssue(errorText(code));
      if(code==='ARENA_UPDATE_REQUIRED'||code==='ARENA_NO_ROUND'||code==='ARENA_VISIT'||code==='ARENA_ROOM_ENDED'||e?.status===403||e?.status===410){
        connecting.current=false;wanted.current=null;setStatus('idle');return;
      }
      retryLater();
    }
  };
  useEffect(()=>{disposed.current=false;return()=>{disposed.current=true;release();disconnect();audioFx.current?.dispose();audioFx.current=null;audioCtx.current?.close?.().catch(()=>{});audioCtx.current=null;};},[roomId,disconnect,release]);
  useEffect(()=>{
    if(!summary?.id||standalone&&!artReady)return;
    // Room polls advertise lobbies to every viewer; connect without touching
    // LiveKit or the user's existing mic, camera, or playback state.
    events(summary.id,summary.events,summary.status==='finished',summary.winner,summary.until-60000);
    if(wanted.current!==summary.id&&!connecting.current){
      latest.current=null;setSnap(null);attempts.current=0;void connectRef.current(summary.id);
    }
  },[summary?.id,summary?.status,summary?.events?.at(-1)?.id,standalone,artReady]);
  useEffect(()=>{if(!news)return;const t=setTimeout(()=>setNews(v=>v?.id===news.id?null:v),6500);return()=>clearTimeout(t);},[news?.id,summary?.id]);
  const my=snap?.players.find(p=>p.id===snap.you),playing=visible&&!roomHidden&&status==='online'&&artReady&&snap?.status==='running'&&!!my?.alive&&!panel;
  useEffect(()=>{
    if(!playing){release();return;}
    const t=setInterval(()=>{if(!document.hidden)sendInput(true);},85);return()=>{clearInterval(t);release();};
  },[playing,release,sendInput]);
  useEffect(()=>{if(!visible){setLeaderOpen(false);setPanel(null);}},[visible]);
  const landscapeMatch=visible&&!roomHidden&&snap?.status==='running';
  useEffect(()=>{if(!landscapeMatch)return;let alive=true,locked=false;const orientation=window.screen?.orientation;const attempt=()=>{if(orientation?.lock&&!locked)Promise.resolve(orientation.lock('landscape')).then(()=>{if(alive)locked=true;else orientation.unlock?.();}).catch(()=>{});};attempt();window.addEventListener('pointerup',attempt,{once:true});return()=>{alive=false;window.removeEventListener('pointerup',attempt);if(locked)try{orientation.unlock?.();}catch{}};},[landscapeMatch]);
  useEffect(()=>{artMounted.current=true;return()=>{artMounted.current=false;};},[]);
  useEffect(()=>{if(visible&&!roomHidden&&!artReady&&!artFailed)loadArt();},[visible,roomHidden,artReady,artFailed,loadArt]);
  async function openLobby(){
    if(connecting.current)return;connecting.current=true;setStatus('connecting');setIssue('');
    try{
      const result=await actRef.current('arenaTicket',{create:true,geometryVersion:ARENA_GEOMETRY_VERSION});
      if(disposed.current)return;
      if(!result?.ticket)throw Error('ARENA_RETRY');
      attempts.current=0;setLeaderOpen(false);mapRef.current=null;latest.current=null;setSnap(null);setFocus(null);
      await connectRef.current(result.round,result.ticket);
    }catch(e){connecting.current=false;setStatus('idle');setIssue(errorText(e?.message));}
  }
  async function readLeaders(){
    if(leaderBusy)return;setLeaderOpen(true);setLeaderBusy(true);
    try{setLeader(await actRef.current('arenaLeaderboard',{}));}catch(e){setIssue(errorText(e?.message));}finally{setLeaderBusy(false);}
  }
  function toggleSound(){
    const next=!audio;audioWanted.current=next&&visible&&!roomHidden&&!document.hidden;audioAllowed.current=audioWanted.current;
    if(next)unlockSound(true);else audioFx.current?.setEnabled(false);
    setAudio(next);
  }
  const inRound=snap?.id===wanted.current||!!summary?.id,phase=snap?.status||summary?.status,alive=snap?.players.filter(p=>p.alive)||[];
  const viewer=my?.alive?my.id:(alive.find(p=>p.id===focus)?.id||alive[0]?.id);
  useEffect(()=>{if(!win)return;const timer=setTimeout(()=>setWin(null),7000);return()=>clearTimeout(timer);},[win?.id]);
  const canCreate=isHost&&(!inRound||phase==='finished'||status==='idle'&&!summary);
  const hide=()=>{release();if(panel){setPanel(null);return;}onClose();};
  const openPanel=name=>{release();setLeaderOpen(false);setPanel(name);};
  return <>
    {(summary||snap&&phase!=='finished')&&!visible&&!roomHidden&&<div className="ca-room-strip" data-testid="arena-spectator-strip" dir={isRTL()?'rtl':'ltr'}>
      <button type="button" className="ca-strip-open" onClick={onOpen} data-clipi-control="true"><span>◈</span> {gameName()} <b>{phase==='running'?ui('شاهد الجولة'):ui('انضم إلى الجولة')}</b></button>
      {news&&<span key={news.id} role="status" className="ca-strip-news">{news.name} · {ui('خرج من الجولة')}</span>}
    </div>}
    {visible&&!roomHidden&&<section className={'ca-shell'+(landscapeMatch?' ca-landscape':'')} aria-label={gameName()} data-testid="clipi-arena" onPointerDownCapture={()=>unlockSound()} onPointerUpCapture={()=>unlockSound()} onClickCapture={()=>unlockSound()} onKeyDownCapture={()=>unlockSound()} dir={isRTL()?'rtl':'ltr'}>
      <header className="ca-top">
        <button type="button" className="ca-back" aria-label={ui(standalone?'العودة إلى قسم الألعاب':'العودة إلى البث')} onClick={hide}>‹</button>
        <div className="ca-brand"><span className="ca-brand-icon">◈</span><div><b>{gameName()}</b><small>CLIPI ARENA</small></div></div>
        <span className="ca-online"><i/> {practice?ui('تدريب فردي'):status==='online'?ui('متصل') :status==='connecting'?ui('جاري الاتصال'):standalone?'ONLINE':'LIVE'}</span>
        {!practice&&<Button kind="ca-trophy" label={ui('لوحة الصدارة الأسبوعية')} onClick={readLeaders}>♜</Button>}
        {standalone&&onToggleFullscreen&&<Button testID="arena-toggle-fullscreen" label={ui(nativeFullscreen?'إنهاء ملء الشاشة':'ملء الشاشة')} kind="ca-trophy" onClick={onToggleFullscreen}>{nativeFullscreen?'↙':'⛶'}</Button>}
        <Button label={ui('صوت اللعبة')} kind="ca-trophy" onClick={toggleSound}>{audio?'♪':'♩'}</Button>
        {!standalone&&<ArenaVoice voice={voice} participant={!!my?.alive&&(phase==='lobby'||phase==='running')}/>}
      </header>
      {issue&&<div role="status" className="ca-error">{issue}<button onClick={()=>setIssue('')} aria-label={ui('إغلاق')}>×</button></div>}
      {!artReady&&!leaderOpen&&<div className="ca-art-loading" role="status">{artFailed?<><span>{ui('تعذر الاتصال بالساحة، نحاول مجددًا')}</span><Button onClick={loadArt}>{ui('حاول مجددًا')}</Button></>:<span>{ui('جارٍ تحميل اللعبة…')}</span>}</div>}
      {panel==='armory'?<ArenaArmory selected={appearance} onSelect={selectGear} onClose={()=>setPanel(null)} lang={interfaceLocale()}/>:panel==='profile'?<ArenaProfile act={act} onClose={()=>setPanel(null)} lang={interfaceLocale()} onAppearance={updateAppearance} onArmory={()=>setPanel('armory')}/>:panel==='invite'?<ArenaInvite act={act} round={snap?.id} onClose={()=>setPanel(null)} lang={interfaceLocale()}/>:leaderOpen?<div className="ca-leaders">
        <div className="ca-leaders-title"><Button onClick={()=>setLeaderOpen(false)}>{ui('رجوع')}</Button><h2>{ui('لوحة الصدارة الأسبوعية')}</h2></div>
        {leaderBusy?<p>{ui('جارٍ تحميل اللعبة…')}</p>:<><p>{ui('ترتيب اللاعبين حسب الانتصارات هذا الأسبوع')}</p>
        {!!leader?.titleUntil&&<aside>♛ {ui('ملك الساحة')} · {ui('اللقب فعال لمدة')+' '+Math.ceil(Math.max(0,leader.titleUntil-Date.now())/3600000)+'h'}</aside>}
        {leader?.leaders?.length?<ol>{leader.leaders.map(row=><li key={row.rank}><strong>{String(row.rank).padStart(2,'0')}</strong><span>{row.name}</span><b>{row.wins} {ui('انتصارات')}</b></li>)}</ol>:<p>{ui('لا توجد انتصارات هذا الأسبوع بعد')}</p>}</>}
      </div>:phase==='running'&&snap?<div className="ca-match">
        <div className="ca-hud" dir="ltr"><div><small>{ui('الباقون')}</small><b data-testid="arena-alive">{alive.length}<span>/{snap.players.length}</span></b></div>
          <div className="ca-clock"><b data-testid="arena-match-time">{timeLabel(remaining)}</b><small data-testid="arena-zone-time">{ui(snap.zone?.phase==='grace'?'مهلة البداية':snap.zone?.phase==='final'?'الحسم النهائي':'تقلص المنطقة')} · {timeLabel(snap.zone?.until)}</small></div>
          <div><small>{my?.alive?weaponLabel(my.weapon):ui('متفرج')}</small><b>{my?.kills??'◉'}</b></div></div>
        <div className="ca-board-wrap">
          {artReady&&<ArenaCanvas latest={latest} mapRef={mapRef} viewer={viewer} enabled={visible&&!roomHidden} cameraYawRef={cameraYawRef} inputRef={inputRef} onLook={change} onFailure={code=>{setArtFailed(true);setArtReady(false);setIssue(errorText(code||'ARENA_UNAVAILABLE'));}}/>}
          {my?.alive?<div className="ca-player-status"><span>❤ {my.health}</span><span>⬡ {my.shield}</span>
            <div className="ca-health"><i style={{width:my.health+'%'}}/></div></div>:<div className="ca-spectator-badge">◉ {ui('متفرج')} · {alive.find(p=>p.id===viewer)?.name}</div>}
          {news&&<div className="ca-match-news" role="status">{news.name} · {ui('خرج من الجولة')}{news.by?' · '+news.by:''}</div>}
          <TouchControls inputRef={inputRef} cameraYawRef={cameraYawRef} active={playing&&!leaderOpen} onChange={change} release={release}/>
          {playing&&!!my?.blast&&<button type="button" className="ca-blast" data-clipi-control="true" data-testid="arena-blast" aria-label={ui('قنبلة اللعبة')} onClick={()=>emit('blast')}><span>✦</span><small>{ui('قنبلة اللعبة')}</small></button>}
          {!playing&&my&&!my.alive&&<div className="ca-eliminated">{ui('خرجت من الجولة، تابع كمشاهد')}</div>}
        </div>
        {!my?.alive&&<div className="ca-camera-list" aria-label={ui('اختر لاعبًا للمشاهدة')}>{alive.map(p=><Button key={p.id} kind={viewer===p.id?'ca-selected':''} onClick={()=>setFocus(p.id)}>{p.champion?'♛ ':''}{p.name}</Button>)}</div>}
        <div className="ca-match-foot"><span>◉ {ui(practice?'تدريب فردي':standalone?'مباراة عبر الإنترنت':'البث مستمر')}</span>{practice&&!my?.alive&&<Button onClick={onReplay}>{ui('العب مجددًا')}</Button>}{my?.alive&&<Button onClick={()=>{release();if(window.confirm(ui('هل تريد مغادرة الجولة؟'))){if(practice)onClose();else emit('leave');}}}>{ui('مغادرة الجولة')}</Button>}</div>
      </div>:phase==='lobby'&&snap?<div className="ca-lobby">
        <Hero/>
        <div className="ca-lobby-status"><div><small>{ui('اللاعبون')}</small><strong>{snap.players.length}<span>/20</span></strong></div><div><small>{ui('بداية الجولة')}</small><strong>{timeLabel(remaining)}</strong></div></div>
        <div className="ca-game-tools"><Button testID="arena-armory-open" onClick={()=>openPanel('armory')}>{ui('مخزن العتاد')}</Button><Button testID="arena-profile-open" onClick={()=>openPanel('profile')}>{ui('ملف الساحة')}</Button>{!standalone&&<Button testID="arena-invite-open" onClick={()=>openPanel('invite')}>{ui('دعوة صديق')}</Button>}</div>
        <div className="ca-roster">{Array.from({length:20},(_,i)=>{const p=snap.players[i];return <div key={i} className={'ca-seat '+(p?'occupied':'')}><span style={p?{background:p.color}:undefined}>{p?(p.champion?'♛':p.name[0]):'+'}</span><small>{p?.name||ui('مقعد فارغ')}</small></div>;})}</div>
        {standalone?<p>{ui('تبدأ الجولة تلقائيًا عند توفر لاعبين حقيقيين على الأقل من كليبي.')}</p>:my?<Button onClick={()=>emit('leave')}>{ui('مغادرة الجولة')}</Button>:<Button kind="ca-primary" testID="arena-join" disabled={status!=='online'||!artReady||snap.players.length>=20} onClick={()=>emit('join')}>{ui('انضم إلى الجولة')}</Button>}
        {isHost&&<div className="ca-lobby-actions"><Button kind="ca-gold" testID="arena-start" disabled={status!=='online'||!artReady||snap.players.length<2} onClick={()=>emit('start')}>{ui('ابدأ الجولة')}</Button><Button onClick={()=>emit('cancel')}>{ui('إلغاء الجولة')}</Button></div>}
        <p className="ca-disclaimer">{ui('للتسلية فقط، دون دفع أو جوائز مالية')}</p>
      </div>:<div className="ca-lobby">
        <Hero/>
        {phase==='finished'?<div className="ca-result"><small>{ui('انتهت الجولة')}</small><h2>{snap?.players.find(p=>p.id===snap.winner)?.name||summary?.winner||ui('لا يوجد فائز')}</h2>{(snap?.winner||summary?.winner)&&<p>{practice?ui('نتائج التدريب لا تدخل لوحة الصدارة'):('♛ '+ui('ملك الساحة')+' · '+ui('لقب لمدة 24 ساعة'))}</p>}</div>:<p>{ui(standalone?'مباراة عبر الإنترنت':'جولة حقيقية مع الموجودين في البث')}</p>}
        <div className="ca-feature-row"><span><b>20</b>{ui('لاعبًا')}</span><span><b>8:00</b>{ui('المدة القصوى')}</span><span><b>4</b>{ui('أسلحة')}</span></div>
        {practice&&<Button kind="ca-primary" onClick={onReplay}>{ui('العب مجددًا')}</Button>}
        {standalone?<Button kind="ca-primary" onClick={onClose}>{ui('العودة إلى قسم الألعاب')}</Button>:canCreate?<Button kind="ca-primary" testID="arena-create" disabled={status==='connecting'} onClick={openLobby}>{ui('افتح جولة جديدة')}</Button>:<p>{status==='connecting'||status==='offline'?ui('جاري الاتصال'):ui('بانتظار المضيف لفتح الجولة')}</p>}
        {!practice&&<><div className="ca-game-tools"><Button testID="arena-armory-open" onClick={()=>openPanel('armory')}>{ui('مخزن العتاد')}</Button><Button testID="arena-profile-open" onClick={()=>openPanel('profile')}>{ui('ملف الساحة')}</Button></div>
        <Button onClick={readLeaders}>{ui('لوحة الصدارة الأسبوعية')}</Button></>}
        <p className="ca-disclaimer">{ui('للتسلية فقط، دون دفع أو جوائز مالية')}</p>
      </div>}
    </section>}
    {win&&!roomHidden&&<WinnerEntrance winner={win} onDone={winDone} practice={practice}/>}
  </>;
}
function Hero(){
  return <div className="ca-hero">
    <img className="ca-island-logo ca-realistic-hero" src={heroURL} alt="" aria-hidden="true" />
    <span className="ca-kicker">CLIPI • LIVE BATTLE ROYALE</span><h1>{gameName()}</h1><p>{ui('آخر لاعب يبقى على قيد الحياة هو الفائز')}</p>
  </div>;
}
