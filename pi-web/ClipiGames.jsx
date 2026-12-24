import React,{Suspense} from 'react';
import {ui,isRTL} from './interface-language.mjs';
import './clipi-games.css';
import moonRallyArt from './assets/arena/moon-rally.jpg';

const skyGuardian=React.lazy(()=>import('./ClipiSkyGuardian'));
const moonRally=React.lazy(()=>import('./ClipiMoonRally'));
export const arcadeGames=[
  {
    id:'sky-guardian',
    label:'حارس سماء كليبي',
    image:'/game-art/sky-guardian.svg',
    Component:skyGuardian,
  },
  {
    id:'moon-rally',
    label:'رالي وادي القمر',
    image:moonRallyArt,
    Component:moonRally,
  },
];

export default function ClipiGames({game,challenge,userName,uid,request,onExit}){
  const Game=game.Component;
  return <Suspense fallback={<div className="clipi-games-loading" role="status" dir={isRTL()?'rtl':'ltr'}>{ui('جارٍ تحميل اللعبة…')}</div>}>
    <Game userName={userName} uid={uid} request={request} initialChallenge={game.id==='moon-rally'?challenge:null} onExit={onExit}/>
  </Suspense>;
}
