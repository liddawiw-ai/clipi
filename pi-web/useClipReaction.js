import {useEffect,useRef,useState} from 'react';
function normalize(value){
  const reaction=value.reaction===undefined?(value.liked?'like':null):value.reaction;
  const reactions=value.reactions??value.likes??null;
  return {reaction,likes:reactions,liked:reaction!==null,counts:value.reactionCounts??{like:reactions||0}};
}
export function useClipReaction(save,onError){
  const model=useRef({confirmed:normalize({}),queued:undefined,saving:false,committed:false});
  const alive=useRef(true);
  const [view,setView]=useState(model.current.confirmed);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[]);
  function render(){
    const {confirmed,queued}=model.current;
    const reaction=queued===undefined?confirmed.reaction:queued;
    const likes=confirmed.likes===null?null:Math.max(0,confirmed.likes+Number(reaction!==null)-Number(confirmed.reaction!==null));
    const counts={...confirmed.counts};
    if(reaction!==confirmed.reaction){if(confirmed.reaction)counts[confirmed.reaction]=Math.max(0,(counts[confirmed.reaction]||0)-1);if(reaction)counts[reaction]=(counts[reaction]||0)+1}
    if(alive.current)setView({reaction,likes,liked:reaction!==null,counts});
  }
  function initialize(initial){if(!model.current.committed&&!model.current.saving){model.current.confirmed=normalize(initial);render()}}
  async function select(wanted,onTap){
    const state=model.current;state.queued=wanted;onTap?.();render();
    if(state.saving)return;
    state.saving=true;
    try{while(state.queued!==undefined){
      const target=state.queued;
      if(target===state.confirmed.reaction&&state.confirmed.likes!==null){state.queued=undefined;break}
      state.confirmed=normalize(await save(target,state.confirmed.reaction));state.committed=true;
      if(state.queued===target)state.queued=undefined;render();
    }}catch{state.queued=undefined;if(alive.current)onError()}finally{state.saving=false;render()}
  }
  function like(wanted,onTap){
    const state=model.current,current=state.queued===undefined?state.confirmed.reaction:state.queued;
    return select(wanted===true?(current||'like'):wanted===false?null:(current?null:'like'),onTap);
  }
  return {...view,like,select,initialize}
}
