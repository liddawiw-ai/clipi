import React,{Suspense} from 'react';
import {ui} from './interface-language.mjs';
import './clipi-games.css';
import moonRallyArt from './assets/arena/moon-rally.jpg';

const skyGuardian=React.lazy(()=>import('./ClipiSkyGuardian'));
const moonRally=React.lazy(()=>import('./ClipiMoonRally'));
const clipiWorld=React.lazy(()=>import('./ClipiWorld'));
const worldIcon='data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><rect width="96" height="96" rx="19" fill="#1e5071"/><path d="M7 57L45 38 89 56 51 81Z" fill="#52be8f"/><path d="M51 81V91L89 65V56Z" fill="#234e51"/><path d="M7 57V66L51 91V81Z" fill="#306b64"/><rect x="40" y="30" width="19" height="26" rx="2" fill="#e6ac59"/><rect x="43" y="14" width="13" height="15" rx="3" fill="#ffd1a8"/><path d="M34 31H40V52H34ZM59 31H65V52H59Z" fill="#2a9fd1"/><path d="M40 56H48V68H40ZM51 56H59V68H51Z" fill="#26374b"/><path d="M73 12L77 21 86 25 77 29 73 38 69 29 60 25 69 21Z" fill="#fff0a5"/></svg>');
export const arcadeGames=[
  {id:'clipi-world',label:'عالم كليبي',image:worldIcon,Component:clipiWorld},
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

export default function ClipiGames({game,challenge,userName,uid,onExit}){
  const Game=game.Component;
  return <Suspense fallback={<div className="clipi-games-loading" role="status" dir="rtl">{ui('جارٍ تحميل اللعبة…')}</div>}>
    <Game uid={uid} edition="pi" userName={userName} initialChallenge={game.id==='moon-rally'?challenge:null} onExit={onExit}/>
  </Suspense>;
}
