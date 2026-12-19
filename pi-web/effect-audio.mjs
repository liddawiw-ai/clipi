let context;
export const effectsContext=()=>context;
const videoSources=new WeakMap();
function boostEffectVideo(video,profile){
  let source,gain,limiter,compressor,peakGuard;
  function connect(){
    if(source||context?.state!=='running')return;
    try{
      gain=context.createGain();
      gain.gain.value=profile.gain;
      limiter=context.createDynamicsCompressor();
      limiter.threshold.value=profile.limit;
      limiter.knee.value=profile.knee;
      limiter.ratio.value=profile.ratio;
      limiter.attack.value=profile.attack;
      if(profile.compress){
        compressor=context.createDynamicsCompressor();
        compressor.threshold.value=-24;
        compressor.knee.value=12;
        compressor.ratio.value=5;
        compressor.attack.value=.005;
        compressor.release.value=.18;
        // Catch fast transients that can pass through the compressor's attack.
        peakGuard=context.createWaveShaper();
        peakGuard.curve=Float32Array.from({length:1025},(_,i)=>{
          const value=(i-512)/512;
          const level=Math.abs(value);
          return level<=.58?value:Math.sign(value)*(.58+.26*Math.tanh((level-.58)/.26));
        });
        peakGuard.oversample='2x';
      }
      source=videoSources.get(video)??context.createMediaElementSource(video);
      videoSources.set(video,source);
      if(compressor){
        source.connect(compressor);
        compressor.connect(gain);
      }else source.connect(gain);
      gain.connect(limiter);
      if(peakGuard){
        limiter.connect(peakGuard);
        peakGuard.connect(context.destination);
      }else limiter.connect(context.destination);
    }catch{}
  }
  window.addEventListener('clipi-effects-ready',connect);
  connect();
  return ()=>{
    window.removeEventListener('clipi-effects-ready',connect);
    source?.disconnect();
    compressor?.disconnect();
    gain?.disconnect();
    limiter?.disconnect();
    peakGuard?.disconnect();
  };
}
export function boostEntranceVideo(video){
  return boostEffectVideo(video,{gain:1.45,limit:-6,knee:3,ratio:12,attack:.003});
}
export function boostGiftVideo(video){
  return boostEffectVideo(video,{compress:true,gain:5,limit:-2,knee:0,ratio:20,attack:.001});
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
