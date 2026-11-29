import React from 'react';
import {games} from './TableRules.mjs';
import {ui} from './interface-language.mjs';
import './game-gallery.css';

const about = {
  ludo: 'من لاعبين إلى أربعة · نرد وأربعة أحجار لكل لاعب',
  jackaroo: 'أربعة لاعبين · كل لاعبين متقابلين فريق',
  pool: 'لاعبان · بلياردو الثماني كرات'
};
export function GameCover({kind, onPress}) {
  const Component = onPress ? 'button' : 'div';
  return <Component className={'arena-cover arena-'+kind} onClick={onPress} aria-label={onPress ? ui(games[kind]) : undefined}>
    <img className="arena-cover-art" alt="" src={'/game-art/'+kind+'.jpg'} />
    <span className="arena-cover-type"><strong>{ui(games[kind])}</strong><small>{ui(about[kind])}</small></span>
    {onPress && <span aria-hidden="true" className="arena-open">⌄</span>}
  </Component>;
}
const symbols = {
  world: <><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18M5 7h14M5 17h14"/></>,
  friends: <><circle cx="9" cy="8" r="3"/><path d="M2 20v-2a7 7 0 0 1 14 0v2M16 5a3 3 0 0 1 0 6m2 3c2.8.7 4 2.6 4 5"/></>,
  close: <path d="m6 6 12 12M18 6 6 18"/>,
  rules: <><path d="M12 6c-3-2-6-2-10-1v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-4-1-7-1-10 1Zm0 0v14"/></>,
  sound: <><path d="M3 9h4l5-4v14l-5-4H3ZM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/></>,
  muted: <><path d="M3 9h4l5-4v14l-5-4H3Zm13 1 5 5m0-5-5 5"/></>,
  shop: <><path d="M4 8h16l1 13H3Zm4 1V7a4 4 0 0 1 8 0v2"/></>,
  rank: <><path d="M7 3h10v5a5 5 0 0 1-10 0Zm10 2h4v2a4 4 0 0 1-5 4M7 5H3v2a4 4 0 0 0 5 4m4 2v5m-5 3h10m-8-3h6"/></>,
};
export function GameIcon({name}) {
  return <svg aria-hidden="true" focusable="false" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">{symbols[name]}</svg>;
}
export function ModeButton({icon,label,onClick,disabled}) {
  return <button type="button" disabled={disabled} className={'arena-mode mode-'+icon} onClick={onClick}><span><GameIcon name={icon}/></span>{label}</button>;
}

export function RoomGameSwitch({selected,onSelect}) {
  return <div className="arena-switch">{Object.keys(games).map(kind=><button type="button" key={kind} aria-pressed={kind===selected} onClick={()=>onSelect(kind)}>
    <img alt="" src={'/game-art/'+kind+'.jpg'}/>{ui(games[kind])}
  </button>)}</div>;
}
