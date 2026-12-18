import React,{useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {entranceScenes,entranceAsset,entrancePose,entranceSurface} from './entrance-scenes.mjs';
import {dragonRenderer,softwareDragon} from './dragon-flight.mjs';
import EntranceSound,{loadEntranceSound} from './EntranceSound';
import {entranceCinema,entranceApproach} from './entrance-cinema.mjs';
import EntranceFilm from './EntranceFilm';
import {recordedEntranceByRide,recordedEntranceMediaPath} from '../worker/android-entrance-catalog.mjs';
import EntranceRibbon from './EntranceRibbon';
import {effectsContext,unlockEffectsAudio} from './effect-audio.mjs';
import {ui} from './interface-language.mjs';
import './entrances.css';

const entranceLight={sport:'#ff7562',sedan:'#b0d4ff',midnight:'#c39aff',jet:'#a1dbff',balloon:'#ffc880',
  rocket:'#ff9854',dragon:'#ff794b','royal-road':'#ffbe64','royal-sea':'#b6efff',
  'terrain-dust':'#bb963e','pearl-lights':'#eaefff','blue-reflection':'#6cc3ff','speed-trail':'#ff827c'};

const recordedMotion=Object.fromEntries(Object.entries(recordedEntranceByRide).map(([ride,clip])=>[ride,{
 image:recordedEntranceMediaPath(clip.id+'.webp'),still:recordedEntranceMediaPath(clip.id+'-still.webp'),sound:recordedEntranceMediaPath(clip.id+'.mp3'),
 style:'recorded',ms:clip.ms,poses:[[0,.5,.52,.88,0],[.45,.5,.49,.93,0],[1,.5,.48,1.01,0]]
}]));
const asset=name=>name.startsWith('/')?name:entranceAsset(name);
const roomLightScenes={
  21:{...entranceScenes[21],image:null,style:'room-stars'},
  22:{...entranceScenes[22],image:null,style:'room-portal'},
};


export default function EntranceStage(props){
 const cinema=entranceCinema(props.ride,{gift:props.gift});
 const [failed,setFailed]=useState(null);
 const attempt=failed?.ride===props.ride?failed.attempt:0;
 const roomFilm=props.inRoom&&Boolean(cinema?.recording||cinema?.fullScreen);
 if(props.inRoom&&!roomFilm)return <MotionStage {...props}/>;
 const video=attempt===0?cinema:attempt===1&&cinema?.backupVideo?{...cinema,...cinema.backupVideo}:null;
 if(video?.film&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  return <EntranceFilm key={props.ride+':'+attempt} {...props} scene={video}
    retry={attempt>0} onEnd={()=>props.onDone?.(true)}
    onFailure={()=>setFailed({ride:props.ride,attempt:attempt+1})}/>;
 if(cinema?.fallback)return <EntranceStill {...props} scene={cinema.fallback}/>;
 if(roomFilm)return <MotionStage {...props}/>;
 if(cinema?.road)return <MotionStage {...props} ride={0}/>;
 return <MotionStage {...props} cinema={cinema}/>;
}

function EntranceStill({scene,inRoom,muted,name,ribbon,avatar,host,gift,onDone}){
  const [started,setStarted]=useState(0);
  const [portrait]=useState(()=>inRoom&&window.matchMedia('(max-aspect-ratio: 4/3)').matches);
  const done=useRef(onDone);
  done.current=onDone;
  useEffect(()=>{
    const timer=setTimeout(()=>done.current?.(Boolean(started)),started?scene.ms:3500);
    return ()=>clearTimeout(timer);
  },[scene.ms,started]);
  const roomSize=inRoom&&scene.roomGift&&!scene.fullScreenGift;
  const still=<div className={'clipi-entry-stage '+(roomSize?'clipi-entry-in-room':inRoom?'clipi-entry-fullscreen':'clipi-entry-preview')}>
    <img className={'clipi-entry-film'+(scene.fitAspect?' clipi-entry-film-fit':'')+(started?' is-playing':'')} alt=""
      style={scene.fitAspect?{'--entry-film-aspect':scene.fitAspect}:undefined} src={portrait&&scene.portraitImage?scene.portraitImage:scene.image}
      onLoad={()=>setStarted(performance.now())} onError={()=>done.current?.(false)}/>
    {started>0&&scene.sound&&<EntranceSound source={scene.sound} startedAt={started} muted={muted}/>}
    {started>0&&name&&<EntranceRibbon gift={gift} name={name} sku={ribbon} avatar={avatar} role={host?'صاحب الغرفة':null}/>}
  </div>;
  return inRoom&&!roomSize?createPortal(still,document.body):still;
}

function MotionStage({cinema,ride,muted=false,name,ribbon,avatar,host=false,gift,onDone,inRoom=false}){
  const scene=(inRoom&&roomLightScenes[ride])||entranceScenes[ride]||recordedMotion[ride];
  const root=useRef(null),body=useRef(null),bitmap=useRef(null),surface=useRef(null),trail=useRef(null);
  const done=useRef(onDone),silent=useRef(muted);done.current=onDone;silent.current=muted;
  const [started,setStarted]=useState(0);
  const [locked,setLocked]=useState(()=>effectsContext()?.state!=='running');
  useEffect(()=>{
    const check=()=>setLocked(effectsContext()?.state!=='running');
    check();window.addEventListener('clipi-effects-ready',check);
    return ()=>window.removeEventListener('clipi-effects-ready',check);
  },[]);
  useEffect(()=>{
    const stage=root.current,figure=body.current,img=bitmap.current;
    let shown=false,disposed=false,finished=false,raf=0,timer=0,audioWait=0,renderer=null,canvas=null,resize;
    const duration=scene?.ms||2050, reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width=stage.clientWidth,height=stage.clientHeight;
    function measure(){
      width=stage.clientWidth;height=stage.clientHeight;
      if(scene?.contact&&width){
        const left=entranceSurface(scene.style,0),right=entranceSurface(scene.style,1);
        stage.style.setProperty('--entry-surface-left',left*100+'%');
        stage.style.setProperty('--entry-surface-right',right*100+'%');
        stage.style.setProperty('--entry-surface-angle',Math.atan2((right-left)*height,width)*180/Math.PI+'deg');
      }
    }
    if(window.ResizeObserver){resize=new ResizeObserver(measure);resize.observe(stage)}
    else window.addEventListener('resize',measure);
    function finish(){
      if(disposed||finished)return;
      finished=true;clearTimeout(timer);cancelAnimationFrame(raf);setStarted(0);done.current?.(shown);
    }
    function visibility(){if(document.hidden)finish()}
    document.addEventListener('visibilitychange',visibility);
    function start(visible){
      if(disposed||finished||document.hidden){if(document.hidden)finish();return}
      clearTimeout(timer);measure();
      shown=visible;
      if(visible&&scene.style==='dragon'&&!reduced){
        canvas=document.createElement('canvas');canvas.width=1152;canvas.height=768;
        renderer=dragonRenderer(canvas,img);
        if(!renderer){canvas=document.createElement('canvas');renderer=softwareDragon(canvas,img)}
        if(renderer){surface.current.appendChild(canvas);img.style.visibility='hidden'}
      }
      const clock=performance.now();
      stage.style.setProperty('--entry-duration',duration+'ms');
      stage.dataset.playing='true';
      const widescreen=!!scene?.contact;
      const road=cinema?.road;
      const stationary=visible&&reduced&&widescreen?
        entrancePose(scene.poses,.5):[.5,.48,.86,0];
      let lastDraw=-100;
      function draw(now){
        if(disposed||finished)return;
        const elapsed=now-clock,t=Math.min(1,Math.max(0,elapsed/duration));
        if(visible){
          const [x,y,scale,angle]=reduced?stationary:entrancePose(scene.poses,t);
          const aspect=img?img.naturalWidth/img.naturalHeight:1;
          const approach=road&&!reduced?entranceApproach(t):null;
          const naturalWidth=approach?width*approach.width:widescreen?width:Math.min(width,height*aspect*.94);
          const base=inRoom?Math.min(naturalWidth,width*.84,height*aspect*.80):naturalWidth,h=base/aspect;
          const scaleLimit=inRoom?Math.min(scale,width*.90/base,height*.87/h):scale;
          figure.style.width=base+'px';figure.style.height=h+'px';
          let anchorX=base/2,anchorY=h/2,rotation=angle,trackY=y*height;
          if(approach){
            anchorY=h*.93;trackY=approach.contact*height;rotation=0;
            if(trail.current)trail.current.style.transform='translate3d('+(approach.x*width)+'px,'+trackY+'px,0)';
          }else if(widescreen){
            const [px,py,rearX,rearY,frontX,frontY]=scene.contact;
            anchorX=base*px;anchorY=h*py;
            if(rearX!==undefined){
              const roadAngle=Math.atan2((entranceSurface(scene.style,1)-entranceSurface(scene.style,0))*height,width);
              const axleAngle=Math.atan2((frontY-rearY)*h,(frontX-rearX)*base);
              rotation+=(roadAngle-axleAngle)*180/Math.PI;
            }
            trackY=entranceSurface(scene.style,x)*height;
            figure.style.transformOrigin=anchorX+'px '+anchorY+'px';
            trail.current.style.transform='translate3d('+(x*width)+'px,'+trackY+'px,0)';
            trail.current.classList.toggle('is-skidding',!reduced&&t>.32&&t<.68);
          }
          figure.style.transform='translate3d('+((approach?.x??x)*width-anchorX)+'px,'+(trackY-anchorY)+'px,0) rotate('+rotation+'deg) scale('+(approach?1:scaleLimit)+')';
          figure.style.opacity=String(Math.max(0,Math.min(1,t/.07,(1-t)/.09)));
          if(renderer&&elapsed-lastDraw>=1000/30-1){
            lastDraw=elapsed;
            if(!renderer.draw(elapsed/1000)){img.style.visibility='visible';canvas.style.display='none'}
          }
        }
        if(t<1)raf=requestAnimationFrame(draw);else finish();
      }
      if(visible)setStarted(clock);
      draw(clock);timer=setTimeout(finish,duration+170);
    }
    // Listening for load before adding the source also handles cached artwork.
    async function ready(){
      if(img)img.onload=img.onerror=null;
      const sound=silent.current?null:loadEntranceSound(asset(scene.sound));
      if(sound)await Promise.race([sound,new Promise(resolve=>{audioWait=setTimeout(resolve,250)})]);
      if(!disposed&&!finished)start(!img||img.naturalWidth>0);
    }
    if(scene){
      timer=setTimeout(finish,5000);
      if(img){img.onload=ready;img.onerror=()=>start(false);img.src=asset(reduced&&scene.still?scene.still:scene.image)}
      else void ready();
    }else start(false);
    return ()=>{
      disposed=true;clearTimeout(timer);clearTimeout(audioWait);cancelAnimationFrame(raf);
      if(img){img.onload=img.onerror=null;img.style.visibility='visible'}
      renderer?.dispose();canvas?.remove();resize?.disconnect();window.removeEventListener('resize',measure);
      document.removeEventListener('visibilitychange',visibility);
    };
  },[scene,cinema,inRoom]);
  const scenery=scene?.style==='royal-road'?'road':scene?.style==='royal-sea'?'sea':null;
  return <div ref={root} className={'clipi-entry-stage'+(inRoom?' clipi-entry-in-room':'')} data-ride={ride}>
    {cinema&&scene&&<div className="clipi-entry-backdrop" style={{
      '--entrance-scenery':'url('+cinema.image+')','--entrance-tint':cinema.accent}} aria-hidden="true"/>}
    {scenery&&!cinema&&!inRoom&&<div className={'clipi-entry-scenery scenery-'+scenery}
      style={scene.texture?{'--entry-sea-texture':'url('+entranceAsset(scene.texture)+')'}:undefined} aria-hidden="true"/>}
    {scene?.effect&&<div ref={trail} className={'clipi-entry-trail trail-'+scene.effect} aria-hidden="true"><i/><i/></div>}
    {scene&&<div ref={body} className={'clipi-entry-body fx-'+scene.style+(scene.effect?' fx-'+scene.effect:'')}
      style={{'--entry-light':cinema?.accent||entranceLight[scene.effect]||entranceLight[scene.style]}} aria-hidden="true">
      <span className="clipi-entry-light"/>
      {scene.image&&<img ref={bitmap} alt="" draggable="false"/>}<span ref={surface} className="clipi-entry-rig"/>
      <i className="clipi-entry-highlight"/>
    </div>}
    {scene&&started>0&&locked&&!muted&&<button className="clipi-entry-enable" type="button" onClick={unlockEffectsAudio}>{ui('تشغيل الصوت')}</button>}
    {name&&<EntranceRibbon gift={gift} name={name} sku={ribbon} avatar={avatar} role={host?'صاحب الغرفة':null}/>}
    {scene&&started>0&&<EntranceSound source={asset(scene.sound)} startedAt={started} muted={muted}/>}
  </div>;
}
