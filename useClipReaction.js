import {useEffect,useRef,useState} from 'react';
import {reactionSnapshot,optimisticReaction,validReaction} from './short-reactions.mjs';

export function useClipReaction(save,onError){
 const model=useRef({saved:{reaction:null,total:null},desired:undefined,saving:false,confirmed:false});
 const alive=useRef(true);
 const [view,setView]=useState(model.current.saved);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[]);
 function render(){
   const m=model.current;
   if(alive.current)setView(m.desired===undefined?m.saved:optimisticReaction(m.saved,m.desired));
 }
 function initialize(data){const m=model.current;if(!m.confirmed){m.saved=reactionSnapshot(data);render();}}
 async function react(value,onTap){
   if(!validReaction(value))return;
   const m=model.current;m.desired=value;onTap?.();render();
   if(m.saving)return;
   m.saving=true;
   try{
     while(m.desired!==undefined){
       const target=m.desired;
       if(m.saved.total!==null&&target===m.saved.reaction){m.desired=undefined;break;}
       const result=await save(target);
       m.saved=reactionSnapshot(result);
       m.confirmed=true;if(m.desired===target)m.desired=undefined;render();
     }
   }catch{m.desired=undefined;if(alive.current)onError();}
   finally{m.saving=false;render();}
 }
 function like(wanted,onTap){
   const m=model.current,current=m.desired===undefined?m.saved.reaction:m.desired;
   return react(wanted===true?(current||'like'):current?null:'like',onTap);
 }
 return {...view,react,like,initialize};
}
