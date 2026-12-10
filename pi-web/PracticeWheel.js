import React,{useEffect,useState} from 'react';
import {ui} from './interface-language.mjs';
import {trainingWheelAmounts,trainingWheelFoods,trainingWheelRoundAt,trainingWheelStartingBalance,trainingWheelTiming} from './training-wheel-rules.mjs';
import './practice-wheel.css';

function settle(state,now,seed){
  let balance=state.balance,last=state.last;
  const bets=[];
  for(const bet of state.bets){
    if(bet.round>now.round||(bet.round===now.round&&now.phase!=='result')){bets.push(bet);continue;}
    const winner=trainingWheelRoundAt(bet.round*trainingWheelTiming.round,seed).winner;
    const reward=bet.sector===winner?bet.stake*trainingWheelFoods[winner][2]:0;
    balance+=reward;
    last={round:bet.round,reward:(last?.round===bet.round?last.reward:0)+reward};
  }
  return {...state,clock:now,balance,bets,last};
}

export default function PracticeWheel(){
  const [seed]=useState(()=>crypto.getRandomValues(new Uint32Array(1))[0]);
  const [started]=useState(()=>performance.now());
  const [stake,setStake]=useState(trainingWheelAmounts[0]);
  const clock=()=>trainingWheelRoundAt(performance.now()-started,seed);
  const [state,setState]=useState(()=>({clock:clock(),balance:trainingWheelStartingBalance,bets:[],last:null}));
  useEffect(()=>{
    const timer=setInterval(()=>setState(previous=>settle(previous,clock(),seed)),200);
    return ()=>clearInterval(timer);
  },[started,seed]);
  function choose(sector){
    setState(previous=>{
      const now=clock(),current=settle(previous,now,seed);
      if(!now.betting||current.balance<stake)return current;
      return {...current,balance:current.balance-stake,bets:[...current.bets,{round:now.round,sector,stake}]};
    });
  }
  const round=state.clock;
  return <section className="clipi-wheel" aria-label={ui('عجلة الفواكه التدريبية')}>
    <div className="clipi-wheel-info"><strong>{ui('عجلة الفواكه التدريبية')}</strong>
      <span>{ui('رصيد التدريب')} · <bdi>{state.balance}</bdi></span></div>
    <p role="status">{ui(round.phase==='betting'?'اختر الفاكهة':round.phase==='spinning'?'العجلة تدور':'نتيجة الجولة')} · {round.remaining}</p>
    <div className="clipi-wheel-grid">{trainingWheelFoods.map(([icon,label,multiplier],sector)=>{
      const selected=state.bets.reduce((sum,bet)=>sum+(bet.sector===sector?bet.stake:0),0);
      return <button key={label} type="button" disabled={!round.betting||state.balance<stake}
        data-winner={round.phase==='result'&&sector===round.winner} onClick={()=>choose(sector)}>
        <span aria-hidden="true">{icon}</span><span>{ui(label)} ×{multiplier}</span>{selected>0&&<bdi>{selected}</bdi>}
      </button>;
    })}</div>
    {round.phase==='result'&&<p>{ui(trainingWheelFoods[round.winner][1])}{state.last?.round===round.round&&' · +'+state.last.reward}</p>}
    <div className="clipi-wheel-stakes" role="group" aria-label={ui('كمية ألماس التدريب')}>{trainingWheelAmounts.map(amount=>
      <button key={amount} type="button" aria-pressed={stake===amount} onClick={()=>setStake(amount)}>{amount}</button>)}</div>
  </section>;
}
