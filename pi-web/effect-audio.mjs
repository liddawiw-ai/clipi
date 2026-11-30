let context;
export const effectsContext=()=>context;
export function unlockEffectsAudio(){
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(!Audio)return;
  try{
    if(context?.state==='running')return;
    context??=new Audio();
    const pulse=context.createBufferSource();
    pulse.buffer=context.createBuffer(1,1,context.sampleRate);
    pulse.connect(context.destination);pulse.onended=()=>pulse.disconnect();pulse.start();
    Promise.resolve(context.resume()).then(()=>{
      if(context.state==='running')window.dispatchEvent(new Event('clipi-effects-ready'));
    }).catch(()=>{});
    if(context.state==='running')window.dispatchEvent(new Event('clipi-effects-ready'));
  }catch{}
}
for(const type of ['pointerdown','pointerup','touchend','keydown'])
  window.addEventListener(type,unlockEffectsAudio,{capture:true,passive:true});
