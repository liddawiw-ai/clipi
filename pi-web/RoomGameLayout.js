import React,{useEffect,useRef,useState} from 'react';
import {Text,TouchableOpacity,View} from 'react-native';
import MicFace from './MicFace';
import {ui} from './interface-language.mjs';
import {colorForSeat} from './RaceBoards';
import './room-game.css';

const positions=['bottom','left','top','right'];

export function GamePlayerMic({person,viewer,host,act,onPress,micOn,secured}){
  const anchor=useRef(null),action=useRef(act);
  action.current=act;
  const [portrait,setPortrait]=useState(null);
  useEffect(()=>{
    if(!person.uid||person.uid===viewer||person.avatar||person.seat>0||host)return;
    let current=true;
    action.current('giftRecipient',{recipient:person.uid}).then(result=>{
      if(current)setPortrait(result.recipient?.avatar||null);
    }).catch(()=>{});
    return()=>{current=false;};
  },[person.uid,person.avatar,person.seat,viewer,host]);
  const localMuted=person.uid===viewer&&micOn===false;
  return <TouchableOpacity ref={anchor} accessibilityRole="button" accessibilityLabel={person.name}
    onPress={()=>onPress(anchor.current)} style={{minWidth:40,alignItems:'center',gap:1}}>
    <MicFace compact person={{...person,avatar:person.avatar||portrait}} host={host} speaking={person.uid===viewer&&micOn&&!person.muted}/>
    <Text selectable dataSet={{clipiSelectable:'true'}} numberOfLines={1} style={{maxWidth:'100%',color:'#fff',fontSize:11,textAlign:'center'}}>{person.name}</Text>
    {secured!=null&&<Text style={{color:'#f5d693',fontSize:9}}>{secured}/4</Text>}
    {(person.muted||localMuted)&&<Text accessibilityLabel={ui('الميكروفون مكتوم')} style={{fontSize:9,position:'absolute',top:13,right:0}}>🔇</Text>}
  </TouchableOpacity>;
}

export default function RoomGameLayout({game,players,viewerSeat,people,looks,renderSeat,running,children}){
  const active=running&&game.winner===null;
  return <div className={'clipi-room-game-grid'+(game.count===2?' clipi-game-duel':'')} dir="ltr" data-testid={'room-'+game.kind+'-table'}>
    <View style={{minHeight:0,minWidth:0,gridArea:'board'}}>{children}</View>
    {Array.from({length:game.count},(_,index)=>{
      const person=people.find(row=>row.uid===players[index]);
      const relative=(index-viewerSeat+game.count)%game.count;
      const offset=game.count===2?relative*2:(index-viewerSeat+4)%4;
      const current=active&&players.length>=2&&game.turn===index;
      const frame=looks.find(look=>look.uid===person?.uid&&look.item==='frame');
      return <div key={person?.uid||index} data-seat={positions[offset]} data-player={person?.uid}
        aria-current={current?'true':undefined} data-turn={current?'true':undefined} className="clipi-game-seat"
        style={{gridArea:positions[offset],'--seat-color':frame?.color||(game.kind==='pool'?'#77bca7':colorForSeat(game,index))}}>
        {person?renderSeat(person,{secured:running&&game.kind!=='pool'?game.pieces[index].filter(piece=>game.kind==='jackaroo'?piece>=64:piece===56).length:null}):<span aria-label={ui('مقعد فارغ')}>🎙</span>}
      </div>;
    })}
  </div>;
}
