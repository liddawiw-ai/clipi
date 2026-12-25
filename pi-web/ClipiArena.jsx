import React,{useCallback,useEffect,useRef,useState} from 'react';
import {ui,isRTL} from './interface-language.mjs';
import {makeTerrain,drawArena} from './arena-art.mjs';
import './clipi-arena.css';

const uiCode={
  ARENA_UNAVAILABLE:'ساحة كليبي غير متاحة الآن',ARENA_VISIT:'أعد الدخول إلى الغرفة',ARENA_ROOM_ENDED:'انتهى البث',
  ARENA_NO_ROUND:'لا توجد جولة مفتوحة',ARENA_HOST_ONLY:'للمضيف فقط',ARENA_NEED_PLAYERS:'تحتاج الجولة إلى لاعبين على الأقل',
  ROUND_FULL:'الجولة ممتلئة',ROUND_RUNNING:'الجولة جارية',ARENA_RESULT:'انتظر انتهاء احتفال الفائز',
  ARENA_RETRY:'تعذر الاتصال بالساحة، نحاول مجددًا',ARENA_BUSY:'الساحة مزدحمة، حاول مجددًا',
};
const gameName=()=>ui('ساحة كليبي');
const errorText=code=>ui(uiCode[code]||'تعذر الاتصال بالساحة، نحاول مجددًا');
const weaponLabel=key=>ui({pistol:'مسدس',auto:'رشاش',scout:'قناصة'}[key]||'التقط سلاحًا');
const timeLabel=ms=>{const sec=Math.max(0,Math.ceil((ms||0)/1000));return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');};
const ZERO=()=>({x:0,y:0,fire:false,ax:null,ay:null});
const Button=({children,onClick,disabled,kind='',label,testID})=><button type="button" data-clipi-control="true" data-testid={testID}
  aria-label={label} className={'ca-button '+kind} disabled={disabled} onClick={onClick}>{children}</button>;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));

function ArenaCanvas({latest,mapRef,viewer,enabled,inputRef}){
  const canvasRef=useRef(null),viewRef=useRef({viewer,enabled}),miniRef=useRef(null);
  viewRef.current={viewer,enabled};
  useEffect(()=>{
    const canvas=canvasRef.current,mini=miniRef.current;if(!canvas)return;
    const c=canvas.getContext('2d',{alpha:false}),mc=mini?.getContext('2d',{alpha:false});if(!c)return;
    let raf,last=0,terrain=null,oldMap=null,lastMapDraw=0,cam=null;
    const draw=t=>{
      raf=requestAnimationFrame(draw);
      if(!viewRef.current.enabled||document.hidden||t-last<24)return;
      last=t;
      const entry=latest.current,map=mapRef.current;
      if(!entry?.state?.startedAt||!map||entry.state.id!==map.round)return;
      const state=entry.state,m=map.map;
      if(m!==oldMap){oldMap=m;terrain=makeTerrain(m);cam=null;}
      const width=Math.max(1,canvas.clientWidth),height=Math.max(1,canvas.clientHeight),dpr=Math.min(1.5,window.devicePixelRatio||1);
      if(canvas.width!==Math.ceil(width*dpr)||canvas.height!==Math.ceil(height*dpr)){
        canvas.width=Math.ceil(width*dpr);canvas.height=Math.ceil(height*dpr);
      }
      const subject=state.players.find(p=>p.id===viewRef.current.viewer&&p.alive)||state.players.find(p=>p.alive);
      // Keep a human body about 55–65 px on a phone; follow camera rather than
      // zooming the entire island into tiny dots. Spectators can select anyone.
      const zoom=clamp(width/350,.78,1.42),dt=clamp((t-entry.received)/1000,0,.12);
      const cx=subject?(subject.x+(subject.vx||0)*dt):m.w/2,cy=subject?(subject.y+(subject.vy||0)*dt-19):m.h/2;
      if(!cam)cam={x:cx,y:cy};
      const blend=.26;cam.x+=(cx-cam.x)*blend;cam.y+=(cy-cam.y)*blend;
      c.setTransform(dpr,0,0,dpr,0,0);
      drawArena(c,m,terrain,state,{width,height,zoom,cx:cam.x,cy:cam.y},t,entry.you,dt,inputRef.current);
      if(mc&&t-lastMapDraw>160){
        lastMapDraw=t;const w=mini.width,h=mini.height,sx=w/m.w,sy=h/m.h;mc.drawImage(terrain,0,0,w,h);
        if(state.zone){mc.beginPath();mc.ellipse(state.zone.x*sx,state.zone.y*sy,state.zone.r*sx,state.zone.r*sy,0,0,Math.PI*2);mc.strokeStyle='#ff9b9c';mc.lineWidth=1.5;mc.stroke();}
        for(const p of state.players)if(p.alive){mc.fillStyle=p.id===entry.you?'#dfffbe':'#ffe1ad';mc.beginPath();mc.arc(p.x*sx,p.y*sy,p.id===entry.you?2.8:1.6,0,Math.PI*2);mc.fill();}
      }
    };
    raf=requestAnimationFrame(draw);return()=>cancelAnimationFrame(raf);
  },[latest,mapRef,inputRef]);
  return <div className="ca-board" dir="ltr"><canvas className="ca-canvas" ref={canvasRef} aria-label={ui('جزيرة ساحة كليبي')}/>
    <canvas className="ca-minimap" ref={miniRef} width="138" height="103" aria-hidden="true"/></div>;
}

function TouchControls({inputRef,active,onChange,release}){
  const joy=useRef(null),fire=useRef(null),[thumb,setThumb]=useState([0,0]),[shooting,setShooting]=useState(false);
  const activeRef=useRef(active);activeRef.current=active;
  function emit(){onChange();}
  function changeJoy(e){
    const j=joy.current;if(!j||j.id!==e.pointerId)return;
    const x=(e.clientX-j.x)/39,y=(e.clientY-j.y)/39,n=Math.max(1,Math.hypot(x,y));
    inputRef.current.x=x/n;inputRef.current.y=y/n;setThumb([x/n*33,y/n*33]);emit();
  }
  function changeFire(e){
    const f=fire.current;if(!f||f.id!==e.pointerId)return;const x=e.clientX-f.x,y=e.clientY-f.y,n=Math.hypot(x,y);
    if(n>9){inputRef.current.ax=x/n;inputRef.current.ay=y/n;}else{inputRef.current.ax=null;inputRef.current.ay=null;}emit();
  }
  function upJoy(e){if(joy.current?.id!==e.pointerId)return;joy.current=null;inputRef.current.x=0;inputRef.current.y=0;setThumb([0,0]);emit();}
  function upFire(e){if(fire.current?.id!==e.pointerId)return;fire.current=null;inputRef.current.fire=false;inputRef.current.ax=null;inputRef.current.ay=null;setShooting(false);emit();}
  useEffect(()=>{
    if(!active){joy.current=null;fire.current=null;setThumb([0,0]);setShooting(false);release();return;}
    const keys=new Set();
    const update=()=>{
      const x=Number(keys.has('d')||keys.has('ArrowRight'))-Number(keys.has('a')||keys.has('ArrowLeft')),y=Number(keys.has('s')||keys.has('ArrowDown'))-Number(keys.has('w')||keys.has('ArrowUp')),n=Math.max(1,Math.hypot(x,y));
      inputRef.current.x=x/n;inputRef.current.y=y/n;inputRef.current.fire=keys.has(' ');
      setThumb([x/n*33,y/n*33]);setShooting(inputRef.current.fire);onChange();
    };
    const allowed=['a','s','d','w','ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '];
    const down=e=>{if(!activeRef.current||!allowed.includes(e.key)||/INPUT|TEXTAREA/.test(document.activeElement?.tagName))return;e.preventDefault();keys.add(e.key);update();};
    const up=e=>{if(keys.delete(e.key)){e.preventDefault();update();}};
    const stop=()=>{keys.clear();joy.current=null;fire.current=null;setThumb([0,0]);setShooting(false);release();};
    window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',stop);document.addEventListener('visibilitychange',stop);
    return()=>{window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',stop);document.removeEventListener('visibilitychange',stop);release();};
  },[active,inputRef,onChange,release]);
  if(!active)return null;
  return <div className="ca-touch" dir="ltr">
    <button type="button" data-clipi-control="true" aria-label={ui('عصا الحركة')} className="ca-joystick" data-testid="arena-joystick"
      onPointerDown={e=>{if(joy.current)return;e.preventDefault();const r=e.currentTarget.getBoundingClientRect();joy.current={id:e.pointerId,x:r.left+r.width/2,y:r.top+r.height/2};e.currentTarget.setPointerCapture(e.pointerId);changeJoy(e);}}
      onPointerMove={changeJoy} onPointerUp={upJoy} onPointerCancel={upJoy} onLostPointerCapture={upJoy}>
      <span className="ca-joy-guide" aria-hidden="true">✦</span><span className="ca-stick" style={{transform:'translate('+thumb[0]+'px,'+thumb[1]+'px)'}}/></button>
    <button type="button" data-clipi-control="true" aria-label={ui('إطلاق')} className={'ca-fire '+(shooting?'active':'')} data-testid="arena-fire"
      onPointerDown={e=>{if(fire.current)return;e.preventDefault();fire.current={id:e.pointerId,x:e.clientX,y:e.clientY};e.currentTarget.setPointerCapture(e.pointerId);inputRef.current.fire=true;setShooting(true);changeFire(e);}}
      onPointerMove={changeFire} onPointerUp={upFire} onPointerCancel={upFire} onLostPointerCapture={upFire}>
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
function WinnerEntrance({winner,onDone}){
  useEffect(()=>{const t=setTimeout(onDone,7000);return()=>clearTimeout(t);},[winner.id,onDone]);
  return <div className="ca-winner-entrance" role="status" data-testid="arena-winner-entrance" aria-live="polite" dir={isRTL()?'rtl':'ltr'}>
    <div className="ca-winner-rays"/><div className="ca-winner-border">
    <svg viewBox="0 0 180 128" className="ca-crown" aria-hidden="true"><defs><linearGradient id="ca-crown-gold" x1=".15" y1="0" x2=".95" y2="1"><stop stopColor="#fff6d0"/><stop offset=".42" stopColor="#eac56d"/><stop offset="1" stopColor="#8a591e"/></linearGradient></defs><path d="M20 30L56 63L90 15L124 63L160 30L148 102H32Z" fill="url(#ca-crown-gold)" stroke="#fff3b7" strokeWidth="3"/><path d="M33 84H147V107H33Z" fill="#bc8233" stroke="#ffedae" strokeWidth="3"/><path d="M90 55L102 71L90 88L78 71Z" fill="#157f74" stroke="#d9ffec" strokeWidth="2"/>{[20,90,160].map((x,i)=><circle key={x} cx={x} cy={i===1?15:30} r="7" fill="#fff1ae"/>)}</svg>
      <span className="ca-winner-kicker">{gameName()}</span>
      <strong>{winner.name}</strong><span>{ui('ملك الساحة')} · {ui('لقب لمدة 24 ساعة')}</span>
    </div>
  </div>;
}

export default function ClipiArena({roomId,act,summary,visible,roomHidden=false,onOpen,onClose,isHost,speakerMuted}){
  const actRef=useRef(act),summaryRef=useRef(summary),sock=useRef(null),gen=useRef(0),wanted=useRef(null),retry=useRef(null),disposed=useRef(false),connecting=useRef(false),attempts=useRef(0);
  const latest=useRef(null),mapRef=useRef(null),you=useRef(null),inputRef=useRef(ZERO()),lastSend=useRef(0),hudAt=useRef(0),eventCursor=useRef({round:null,id:0}),knownWinner=useRef(new Set());
  const [status,setStatus]=useState('idle'),[snap,setSnap]=useState(null),[issue,setIssue]=useState(''),[leader,setLeader]=useState(null),[leaderOpen,setLeaderOpen]=useState(false),[leaderBusy,setLeaderBusy]=useState(false),[focus,setFocus]=useState(null),[win,setWin]=useState(null),[news,setNews]=useState(null);
  const [clock,setClock]=useState(0);
  useEffect(()=>{if(!visible)return;const t=setInterval(()=>setClock(performance.now()),250);return()=>clearInterval(t);},[visible]);
  const remaining=snap?Math.max(0,snap.remaining-Math.max(0,clock-(latest.current?.received||clock))):0;
  const [audio,setAudio]=useState(false),audioCtx=useRef(null),audioAllowed=useRef(false);
  audioAllowed.current=audio&&!speakerMuted;actRef.current=act;summaryRef.current=summary;
  const winDone=useCallback(()=>setWin(null),[]);
  const emit=useCallback((op,extra={})=>{
    const socket=sock.current,id=latest.current?.state?.id||wanted.current;
    if(!id||socket?.readyState!==WebSocket.OPEN)return false;
    socket.send(JSON.stringify({round:id,op,...extra}));return true;
  },[]);
  const sendInput=useCallback((force=false)=>{
    const time=performance.now();if(!force&&time-lastSend.current<65)return;
    lastSend.current=time;emit('input',inputRef.current);
  },[emit]);
  const change=useCallback(()=>sendInput(),[sendInput]);
  const release=useCallback(()=>{inputRef.current=ZERO();sendInput(true);},[sendInput]);
  function events(round,items,finished,winner,endedAt){
    if(eventCursor.current.round!==round)eventCursor.current={round,id:0};
    const newer=(items||[]).filter(e=>e.id>eventCursor.current.id).sort((a,b)=>a.id-b.id);
    if(newer.length){
      eventCursor.current.id=newer.at(-1).id;
      const out=newer.filter(e=>e.type==='out'&&Date.now()-e.time<15000).at(-1);
      if(out){setNews(out);if(audioAllowed.current)sound(audioCtx.current,'out');}
    }
    if(finished&&winner&&Date.now()-(endedAt||Date.now())<18000&&!knownWinner.current.has(round)){
      knownWinner.current.add(round);if(knownWinner.current.size>64)knownWinner.current.delete(knownWinner.current.values().next().value);
      setWin({id:round,name:winner});if(audioAllowed.current)sound(audioCtx.current,'win');
    }
  }
  const handleState=useRef(null);
  handleState.current=(st)=>{
    if(!st||!Array.isArray(st.players))return;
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
    gen.current++;clearTimeout(retry.current);retry.current=null;connecting.current=false;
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
      const ticket=directTicket?{ticket:directTicket,round}:await actRef.current('arenaTicket',{create:false});
      if(serial!==gen.current||disposed.current)return;
      if(!ticket?.ticket||typeof ticket.round!=='string')throw Error('ARENA_TICKET');
      wanted.current=ticket.round;
      const url=new URL('/arena/socket/'+encodeURIComponent(roomId),location.origin);url.protocol=location.protocol==='https:'?'wss:':'ws:';
      const ws=new WebSocket(url.href,['clipi-arena.v1','clipi-arena-ticket.'+ticket.ticket]);sock.current=ws;
      ws.onopen=()=>{if(serial!==gen.current){ws.close();return;}connecting.current=false;setStatus('online');};
      ws.onmessage=e=>{
        if(serial!==gen.current)return;
        let m;try{m=JSON.parse(e.data);}catch{return;}
        if(m.kind==='hello'){you.current=m.you;return;}
        if(m.kind==='map'){mapRef.current={round:m.round,map:m.map};return;}
        if(m.kind==='state')handleState.current(m.state);
        if(m.kind==='error')setIssue(errorText(m.code));
      };
      ws.onclose=retryLater;ws.onerror=()=>{if(serial===gen.current)setIssue(errorText('ARENA_RETRY'));};
    }catch(e){
      if(serial!==gen.current||disposed.current)return;
      const code=e?.message;setIssue(errorText(code));
      if(code==='ARENA_NO_ROUND'||code==='ARENA_VISIT'||code==='ARENA_ROOM_ENDED'||e?.status===403||e?.status===410){
        connecting.current=false;wanted.current=null;setStatus('idle');return;
      }
      retryLater();
    }
  };
  useEffect(()=>{disposed.current=false;return()=>{disposed.current=true;release();disconnect();audioCtx.current?.close?.().catch(()=>{});};},[roomId,disconnect,release]);
  useEffect(()=>{
    if(!summary?.id)return;
    // Room polls advertise lobbies to every viewer; connect without touching
    // LiveKit or the user's existing mic, camera, or playback state.
    events(summary.id,summary.events,summary.status==='finished',summary.winner,summary.until-60000);
    if(wanted.current!==summary.id&&!connecting.current){
      latest.current=null;setSnap(null);attempts.current=0;void connectRef.current(summary.id);
    }
  },[summary?.id,summary?.status,summary?.events?.at(-1)?.id]);
  useEffect(()=>{if(!news)return;const t=setTimeout(()=>setNews(v=>v?.id===news.id?null:v),6500);return()=>clearTimeout(t);},[news?.id,summary?.id]);
  const my=snap?.players.find(p=>p.id===snap.you),playing=visible&&!roomHidden&&status==='online'&&snap?.status==='running'&&!!my?.alive;
  useEffect(()=>{
    if(!playing){release();return;}
    const t=setInterval(()=>{if(!document.hidden)sendInput(true);},85);return()=>{clearInterval(t);release();};
  },[playing,release,sendInput]);
  useEffect(()=>{if(!visible)setLeaderOpen(false);},[visible]);
  async function openLobby(){
    if(connecting.current)return;connecting.current=true;setStatus('connecting');setIssue('');
    try{
      const result=await actRef.current('arenaTicket',{create:true});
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
  async function toggleSound(){
    if(!audio){try{const Audio=window.AudioContext||window.webkitAudioContext;if(Audio){audioCtx.current??=new Audio();await audioCtx.current.resume();}}catch{}}
    setAudio(v=>!v);
  }
  const inRound=snap?.id===wanted.current||!!summary?.id,phase=snap?.status||summary?.status,alive=snap?.players.filter(p=>p.alive)||[];
  const viewer=my?.alive?my.id:(alive.find(p=>p.id===focus)?.id||alive[0]?.id);
  useEffect(()=>{if(!win)return;const timer=setTimeout(()=>setWin(null),7000);return()=>clearTimeout(timer);},[win?.id]);
  const canCreate=isHost&&(!inRound||phase==='finished'||status==='idle'&&!summary);
  const hide=()=>{release();onClose();};
  return <>
    {(summary||snap&&phase!=='finished')&&!visible&&!roomHidden&&<div className="ca-room-strip" data-testid="arena-spectator-strip" dir={isRTL()?'rtl':'ltr'}>
      <button type="button" className="ca-strip-open" onClick={onOpen} data-clipi-control="true"><span>◈</span> {gameName()} <b>{phase==='running'?ui('شاهد الجولة'):ui('انضم إلى الجولة')}</b></button>
      {news&&<span key={news.id} role="status" className="ca-strip-news">{news.name} · {ui('خرج من الجولة')}</span>}
    </div>}
    {visible&&!roomHidden&&<section className="ca-shell" aria-label={gameName()} data-testid="clipi-arena" dir={isRTL()?'rtl':'ltr'}>
      <header className="ca-top">
        <button type="button" className="ca-back" aria-label={ui('العودة إلى البث')} onClick={hide}>‹</button>
        <div className="ca-brand"><span className="ca-brand-icon">◈</span><div><b>{gameName()}</b><small>CLIPI ARENA</small></div></div>
        <span className="ca-online"><i/> {status==='online'?ui('متصل'):status==='connecting'?ui('جاري الاتصال'):'LIVE'}</span>
        <Button kind="ca-trophy" label={ui('لوحة الصدارة الأسبوعية')} onClick={readLeaders}>♜</Button>
        <Button label={ui('صوت اللعبة')} kind="ca-trophy" onClick={toggleSound}>{audio?'♪':'♩'}</Button>
      </header>
      {issue&&<div role="status" className="ca-error">{issue}<button onClick={()=>setIssue('')} aria-label={ui('إغلاق')}>×</button></div>}
      {leaderOpen?<div className="ca-leaders">
        <div className="ca-leaders-title"><Button onClick={()=>setLeaderOpen(false)}>{ui('رجوع')}</Button><h2>{ui('لوحة الصدارة الأسبوعية')}</h2></div>
        {leaderBusy?<p>{ui('جارٍ تحميل اللعبة…')}</p>:<><p>{ui('ترتيب اللاعبين حسب الانتصارات هذا الأسبوع')}</p>
        {!!leader?.titleUntil&&<aside>♛ {ui('ملك الساحة')} · {ui('اللقب فعال لمدة')+' '+Math.ceil(Math.max(0,leader.titleUntil-Date.now())/3600000)+'h'}</aside>}
        {leader?.leaders?.length?<ol>{leader.leaders.map(row=><li key={row.rank}><strong>{String(row.rank).padStart(2,'0')}</strong><span>{row.name}</span><b>{row.wins} {ui('انتصارات')}</b></li>)}</ol>:<p>{ui('لا توجد انتصارات هذا الأسبوع بعد')}</p>}</>}
      </div>:phase==='running'&&snap?<div className="ca-match">
        <div className="ca-hud" dir="ltr"><div><small>{ui('الباقون')}</small><b data-testid="arena-alive">{alive.length}<span>/{snap.players.length}</span></b></div>
          <div className="ca-clock"><b>{timeLabel(remaining)}</b><small>{ui('دائرة الخطر')} · {timeLabel(snap.zone?.until)}</small></div>
          <div><small>{my?.alive?weaponLabel(my.weapon):ui('متفرج')}</small><b>{my?.kills??'◉'}</b></div></div>
        <div className="ca-board-wrap">
          <ArenaCanvas latest={latest} mapRef={mapRef} viewer={viewer} enabled={visible&&!roomHidden} inputRef={inputRef}/>
          {my?.alive?<div className="ca-player-status"><span>❤ {my.health}</span><span>⬡ {my.shield}</span>
            <div className="ca-health"><i style={{width:my.health+'%'}}/></div></div>:<div className="ca-spectator-badge">◉ {ui('متفرج')} · {alive.find(p=>p.id===viewer)?.name}</div>}
          {news&&<div className="ca-match-news" role="status">{news.name} · {ui('خرج من الجولة')}{news.by?' · '+news.by:''}</div>}
          <TouchControls inputRef={inputRef} active={playing&&!leaderOpen} onChange={change} release={release}/>
          {!playing&&my&&!my.alive&&<div className="ca-eliminated">{ui('خرجت من الجولة، تابع كمشاهد')}</div>}
        </div>
        {!my?.alive&&<div className="ca-camera-list" aria-label={ui('اختر لاعبًا للمشاهدة')}>{alive.map(p=><Button key={p.id} kind={viewer===p.id?'ca-selected':''} onClick={()=>setFocus(p.id)}>{p.champion?'♛ ':''}{p.name}</Button>)}</div>}
        <div className="ca-match-foot"><span>◉ {ui('البث مستمر')}</span>{my?.alive&&<Button onClick={()=>{release();if(window.confirm(ui('هل تريد مغادرة الجولة؟')))emit('leave');}}>{ui('مغادرة الجولة')}</Button>}</div>
      </div>:phase==='lobby'&&snap?<div className="ca-lobby">
        <Hero/>
        <div className="ca-lobby-status"><div><small>{ui('اللاعبون')}</small><strong>{snap.players.length}<span>/20</span></strong></div><div><small>{ui('بداية الجولة')}</small><strong>{timeLabel(remaining)}</strong></div></div>
        <div className="ca-roster">{Array.from({length:20},(_,i)=>{const p=snap.players[i];return <div key={i} className={'ca-seat '+(p?'occupied':'')}><span style={p?{background:p.color}:undefined}>{p?(p.champion?'♛':p.name[0]):'+'}</span><small>{p?.name||ui('مقعد فارغ')}</small></div>;})}</div>
        {my?<Button onClick={()=>emit('leave')}>{ui('مغادرة الجولة')}</Button>:<Button kind="ca-primary" testID="arena-join" disabled={status!=='online'||snap.players.length>=20} onClick={()=>emit('join')}>{ui('انضم إلى الجولة')}</Button>}
        {isHost&&<div className="ca-lobby-actions"><Button kind="ca-gold" testID="arena-start" disabled={status!=='online'||snap.players.length<2} onClick={()=>emit('start')}>{ui('ابدأ الجولة')}</Button><Button onClick={()=>emit('cancel')}>{ui('إلغاء الجولة')}</Button></div>}
        <p className="ca-disclaimer">{ui('للتسلية فقط، دون دفع أو جوائز مالية')}</p>
      </div>:<div className="ca-lobby">
        <Hero/>
        {phase==='finished'?<div className="ca-result"><small>{ui('انتهت الجولة')}</small><h2>{snap?.players.find(p=>p.id===snap.winner)?.name||summary?.winner||ui('لا يوجد فائز')}</h2>{(snap?.winner||summary?.winner)&&<p>♛ {ui('ملك الساحة')} · {ui('لقب لمدة 24 ساعة')}</p>}</div>:<p>{ui('جولة حقيقية مع الموجودين في البث')}</p>}
        <div className="ca-feature-row"><span><b>20</b>{ui('لاعبًا')}</span><span><b>3:00</b>{ui('المدة القصوى')}</span><span><b>3</b>{ui('أسلحة')}</span></div>
        {canCreate?<Button kind="ca-primary" testID="arena-create" disabled={status==='connecting'} onClick={openLobby}>{ui('افتح جولة جديدة')}</Button>:<p>{status==='connecting'||status==='offline'?ui('جاري الاتصال'):ui('بانتظار المضيف لفتح الجولة')}</p>}
        <Button onClick={readLeaders}>{ui('لوحة الصدارة الأسبوعية')}</Button>
        <p className="ca-disclaimer">{ui('للتسلية فقط، دون دفع أو جوائز مالية')}</p>
      </div>}
    </section>}
    {win&&!roomHidden&&<WinnerEntrance winner={win} onDone={winDone}/>}
  </>;
}
function Hero(){
  return <div className="ca-hero"><svg className="ca-island-logo" viewBox="0 0 320 126" aria-hidden="true">
    <defs><linearGradient id="ca-isle-grad"><stop stopColor="#658d61"/><stop offset="1" stopColor="#346b5d"/></linearGradient><linearGradient id="ca-ocean-grad" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#2d8e86"/><stop offset="1" stopColor="#16474d"/></linearGradient></defs>
    <ellipse cx="160" cy="80" rx="147" ry="44" fill="url(#ca-ocean-grad)" opacity=".7"/><ellipse cx="160" cy="72" rx="132" ry="41" fill="#8fae91"/><ellipse cx="160" cy="69" rx="125" ry="38" fill="#e1cd96"/><ellipse cx="160" cy="62" rx="116" ry="34" fill="url(#ca-isle-grad)"/>
    <path d="M74 68Q121 48 167 66T251 60M125 40Q156 59 184 88" stroke="#d5b47d" strokeWidth="7" fill="none" strokeLinecap="round"/>
    {[[97,51],[225,51],[197,80],[77,74],[246,70]].map(([x,y],i)=><g key={i}><ellipse cx={x+4} cy={y+10} rx="15" ry="5" fill="#234d40"/><path d={'M'+x+' '+(y+7)+'v-15'} stroke="#ac8961" strokeWidth="5"/><circle cx={x} cy={y-7} r="12" fill="#3a7251"/><circle cx={x-4} cy={y-11} r="7" fill="#81a56b"/></g>)}
    {[[141,52],[190,58]].map(([x,y],i)=><g key={i}><rect x={x-18} y={y-9} width="36" height="23" rx="2" fill="#e8c58b"/><path d={'M'+(x-21)+' '+(y-9)+'l21 -13 21 13 -21 13z'} fill={i?'#738a8e':'#bb745a'} stroke="#342d2b"/><rect x={x-4} y={y+6} width="8" height="8" fill="#50453b"/></g>)}
    <ellipse cx="160" cy="62" rx="102" ry="37" fill="none" stroke="#f5b293" strokeDasharray="6 4" strokeWidth="2"/>
  </svg><span className="ca-kicker">CLIPI • LIVE BATTLE ROYALE</span><h1>{gameName()}</h1><p>{ui('آخر لاعب يبقى على قيد الحياة هو الفائز')}</p></div>;
}
