import React,{useEffect,useRef,useState} from 'react';
import GiftMark from './GiftMark';
import EffectClipSound from './EntranceSound';
import {giftScores} from './giftScores';
import {giftScenes} from './gift-scenes.mjs';
import {ui} from './interface-language.mjs';
import './gift-effect.css';

const artwork={
  'waltz':'/gift-scenes/wedding-couple.webp',
  'ember-dragon':'/entrance-fx/v3/ember-dragon.webp',
  'rocket':'/entrance-fx/v3/rocket.png',
  'jet':'/entrance-fx/v3/jet.png',
  'gold-racer':'/entrance-fx/v3/midnight-car.webp',
  'lincoln':'/entrance-fx/v3/pearl-sport-suv.webp',
  'rolls':'/entrance-fx/v3/royal-sedan.webp',
  'sports-car':'/entrance-fx/v3/cherry-supercar.webp',
};
const particles=Array.from({length:28},(_,i)=>{
  const angle=i*2.39996;
  const distance=.55+(i%7)*.085;
  return {x:Math.cos(angle)*distance,y:Math.sin(angle)*distance,delay:(i%9)*.058,turn:(i%2?1:-1)*(120+i*23),scale:.48+(i%5)*.17};
});

function Bird({fire}){
  return <div className={'bird-flight'+(fire?' fire':'')}><div className="bird">
    <i className="far wing"/><i className="tail"/><i className="body"/><i className="head"/><i className="bill"/><i className="eye"/><i className="near wing"/>
  </div></div>;
}

function Subject({gift,scene,asset}){
  const [failed,setFailed]=useState(false);
  const image=artwork[scene]||artwork[asset];
  if(image&&!failed&&scene==='waltz')return <div className="gift-waltz-couple">
    <img className="gift-waltz-body" draggable="false" alt="" src={image} onError={()=>setFailed(true)}/>
    <img className="gift-waltz-veil" draggable="false" alt="" src={image}/>
    <img className="gift-waltz-skirt" draggable="false" alt="" src={image}/>
  </div>;
  if(image&&!failed)return <img draggable="false" alt="" src={image} onError={()=>setFailed(true)}/>;
  if(gift[3]==='phoenix')return <Bird fire={gift[1]==='نسر ناري'}/>;
  return <GiftMark gift={gift} size={clampMark()}/>;
}
function clampMark(){
  return Math.round(Math.min(230,Math.max(115,Math.min(window.innerWidth,window.innerHeight)*.52)));
}

export default function GiftEffect({gift,muted,onDone,moral}){
  const scene=giftScenes[gift[1]], score=giftScores[gift[1]];
  const [movement,color,accent,trail,asset]=scene||['pulse','#ffda86','✦','confetti'];
  const duration=movement==='waltz'?7450:3600;
  const complete=useRef(onDone),startedAt=useRef(performance.now());
  complete.current=onDone;
  useEffect(()=>{
    const timer=setTimeout(()=>complete.current(),duration);
    return ()=>clearTimeout(timer);
  },[duration,gift[1]]);
  return <div className={`gift-scene gift-motion-${movement} gift-trail-${trail}`} style={{'--gift-color':color,'--gift-duration':duration+'ms'}}>
    {score&&<EffectClipSound source={score.sound} startedAt={startedAt.current} muted={muted} kind="gift"/>}
    <div className="gift-scene-glow"/>
    <div className="gift-scene-halo"><i/><i/><i/></div>
    {(movement==='waltz'||movement==='drive'||movement==='drift')&&<div className="gift-scene-floor"/>}
    <div className="gift-scene-particles">{particles.map((p,i)=><i key={i} style={{
      '--gift-x':p.x*57+'vw','--gift-y':p.y*55+'dvh','--gift-delay':p.delay+'s','--gift-turn':p.turn+'deg','--gift-particle-size':p.scale,
    }}>{accent}</i>)}</div>
    <div className="gift-scene-subject" aria-hidden="true"><Subject gift={gift} scene={movement} asset={asset}/></div>
    <div className="gift-scene-title" dir="auto" aria-hidden="true">{ui(gift[1])}{moral&&' · '+ui('دعم معنوي')}</div>
  </div>;
}
