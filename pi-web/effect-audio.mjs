let context;
export const effectsContext=()=>context;
const videoSources=new WeakMap();
export function boostEntranceVideo(video){
  let source,gain,limiter;
  function connect(){
    if(source||context?.state!=='running')return;
    try{
      gain=context.createGain();
      gain.gain.value=1.45;
      limiter=context.createDynamicsCompressor();
      limiter.threshold.value=-6;
      limiter.knee.value=3;
      limiter.ratio.value=12;
      limiter.attack.value=.003;
      source=videoSources.get(video)??context.createMediaElementSource(video);
      videoSources.set(video,source);
      source.connect(gain);
      gain.connect(limiter);
      limiter.connect(context.destination);
    }catch{}
  }
  window.addEventListener('clipi-effects-ready',connect);
  connect();
  return ()=>{
    window.removeEventListener('clipi-effects-ready',connect);
    source?.disconnect();
    gain?.disconnect();
    limiter?.disconnect();
  };
}
export function unlockEffectsAudio(){
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(!Audio)return;
  try{
    if(context?.state==='running')return;
    if(!context){
      context=new Audio();
      context.addEventListener('statechange',()=>{
        if(context.state==='running')window.dispatchEvent(new Event('clipi-effects-ready'));
      });
    }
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
