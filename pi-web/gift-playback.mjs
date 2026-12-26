// Native media first avoids rerouting sound through a WebAudio context that
// iOS/LiveKit can suspend. Only use WebAudio if native playback was rejected.
export function startGiftAudio({source,startedAt,volume=1,context,audioFactory=()=>new Audio(),now=()=>performance.now(),events=window,fetcher=fetch,onUnavailable=()=>{},onBlocked=()=>{},onAudible=()=>{}}){
  const audio=audioFactory(),abort=new AbortController();
  let active=true,playing=false,pending=false,decoding=false,node,gain,failed=false;
  const offset=()=>Math.max(0,(now()-startedAt)/1000);
  const stopBuffer=()=>{if(node){try{node.stop()}catch{}node.disconnect();gain.disconnect();node=null;gain=null;}};
  function unavailable(){if(active&&!failed){failed=true;onUnavailable();}}
  async function fallback(){
    const ctx=context();
    if(!active||decoding||node||playing||ctx?.state!=='running')return;
    decoding=true;
    try{
      const response=await fetcher(source,{signal:abort.signal});
      if(!response.ok)throw Error('Sound unavailable');
      const clip=await ctx.decodeAudioData(await response.arrayBuffer());
      if(!active||playing||pending)return;
      const time=offset();
      if(time>=clip.duration)return;
      if(ctx.state!=='running'){onBlocked();return;}
      node=ctx.createBufferSource();gain=ctx.createGain();
      node.buffer=clip;gain.gain.value=Math.min(1,Math.max(0,volume));node.connect(gain);gain.connect(ctx.destination);
      node.start(0,time);onAudible();
    }catch(error){if(active&&error.name!=='AbortError'&&audio.error)unavailable();}
    finally{decoding=false;}
  }
  async function play(){
    if(!active||pending||playing||node)return;
    if(Number.isFinite(audio.duration)&&offset()>=audio.duration)return;
    pending=true;
    try{
      if(audio.readyState>=1&&Math.abs(audio.currentTime-offset())>.15)audio.currentTime=offset();
      await audio.play();
      if(!active){audio.pause();return;}
      stopBuffer();playing=true;onAudible();
    }catch(error){
      if(active&&error.name!=='AbortError'){
        onBlocked();
        void fallback();
      }
    }finally{pending=false;}
  }
  const ready=()=>{if(!playing)void play();};
  const error=()=>{if(!active)return;void fallback();if(context()?.state!=='running')unavailable();};
  const recover=()=>{if(active&&node&&context()?.state!=='running'){stopBuffer();}if(!playing&&!node)void play();};
  audio.preload='auto';audio.volume=Math.min(1,Math.max(0,volume));
  audio.addEventListener('loadedmetadata',ready);audio.addEventListener('canplay',ready);audio.addEventListener('error',error);
  for(const event of ['clipi-effects-ready','pointerup','touchend','keydown'])events.addEventListener(event,recover);
  audio.src=source;void play();
  return ()=>{
    active=false;abort.abort();audio.pause();audio.removeAttribute('src');audio.load?.();stopBuffer();
    audio.removeEventListener('loadedmetadata',ready);audio.removeEventListener('canplay',ready);audio.removeEventListener('error',error);
    for(const event of ['clipi-effects-ready','pointerup','touchend','keydown'])events.removeEventListener(event,recover);
  };
}
