import {isRetiredCarEntrance} from './entranceStyles.mjs';
import React,{useCallback,useEffect,useState} from 'react';
import EntranceStage from './EntranceStage';
import CustomGiftEffect from './CustomGiftEffect';
import GalaxySweeperEntrance,{galaxySweeperId} from './GalaxySweeperEntrance';

export function useRoomEntrances(minimized,blocked){
  const [queue,setQueue]=useState([]);
  const add=people=>{
    if(minimized)return;
    const visible=people.filter(p=>!blocked.includes(p.uid)&&(!isRetiredCarEntrance(Number(p.ride))||p.ribbon)).map(p=>isRetiredCarEntrance(Number(p.ride))?{...p,ride:0}:p);
    if(visible.length)setQueue(old=>old.concat(visible));
  };
  useEffect(()=>{
    if(minimized)setQueue([]);
    else if(blocked.length)setQueue(old=>old.filter(p=>!blocked.includes(p.uid)));
  },[minimized,blocked]);
  const finish=useCallback(person=>setQueue(old=>old[0]===person?old.slice(1):old),[]);
  return {current:queue[0],add,finish};
}

export function RoomEntrance({person,host,muted,onDone,gift,endpoint}){
  const media=person.managedEntrance;
  if(media?.id===galaxySweeperId)return <GalaxySweeperEntrance inRoom media={media} muted={muted} onDone={()=>onDone(person)}/>;
  if(media)return <CustomGiftEffect gift={[null,null,null,null,'فاخر',null,null,{
    path:media.video,mime:'video/mp4',audio:media.audio,size:'full',seconds:20,
  }]} endpoint={endpoint} muted={muted} onDone={()=>onDone(person)}/>;
  return <EntranceStage inRoom gift={gift} ride={Number(person.ride)} name={person.name} ribbon={person.ribbon} avatar={person.ribbonAvatar} host={host} muted={muted} onDone={()=>onDone(person)}/>;
}
