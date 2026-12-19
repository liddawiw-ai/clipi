let context;
export const effectsContext=()=>context;
const videoSources=new WeakMap();
const entranceProfile={gain:1.45,limit:-6,knee:3,ratio:12,attack:.003};
const giftProfile={gain:5,limit:-2,knee:0,ratio:20,attack:.001,compress:true};

function connectEffectAudio(audio,source,profile,normalization=1){
  const gain=audio.createGain();
  gain.gain.value=profile.gain;
  const limiter=audio.createDynamicsCompressor();
  limiter.threshold.value=profile.limit;
  limiter.knee.value=profile.knee;
  limiter.ratio.value=profile.ratio;
  limiter.attack.value=profile.attack;
  const nodes=[];
  if(profile.compress){
    const input=audio.createGain();
    input.gain.value=normalization;
    const compressor=audio.createDynamicsCompressor();
    compressor.threshold.value=-24;
    compressor.knee.value=12;
    compressor.ratio.value=5;
    compressor.attack.value=.005;
    compressor.release.value=.18;
    nodes.push(input,compressor);
  }
  nodes.push(gain,limiter);
  if(profile.compress){
    // Catch fast transients that can pass through the compressor's attack.
    const peakGuard=audio.createWaveShaper();
    peakGuard.curve=Float32Array.from({length:1025},(_,i)=>{
      const value=(i-512)/512;
      const level=Math.abs(value);
      return level<=.58?value:Math.sign(value)*(.58+.26*Math.tanh((level-.58)/.26));
    });
    peakGuard.oversample='2x';
    nodes.push(peakGuard);
  }
  let tail=source;
  for(const node of nodes){
    tail.connect(node);
    tail=node;
  }
  tail.connect(audio.destination);
  return ()=>{
    source.disconnect();
    for(const node of nodes)node.disconnect();
  };
}

function boostEffectVideo(video,profile){
  let disconnect;
  function connect(){
    if(disconnect||context?.state!=='running')return;
    try{
      const source=videoSources.get(video)??context.createMediaElementSource(video);
      videoSources.set(video,source);
      disconnect=connectEffectAudio(context,source,profile);
    }catch{}
  }
  window.addEventListener('clipi-effects-ready',connect);
  connect();
  return ()=>{
    window.removeEventListener('clipi-effects-ready',connect);
    disconnect?.();
  };
}

export function boostEntranceVideo(video){
  return boostEffectVideo(video,entranceProfile);
}
export function boostGiftVideo(video){
  return boostEffectVideo(video,giftProfile);
}
export function connectGiftBuffer(audio,source,normalization){
  return connectEffectAudio(audio,source,giftProfile,normalization);
}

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
