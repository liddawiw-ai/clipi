// Uses only the four sound recordings supplied by the owner, decoded once per
// opened game. No audio is generated here. Never start audio outside gameplay.
export function createGuardianAudio(context, urls, fetchAudio=globalThis.fetch) {
  const buffers=new Map(), voices=new Set();
  const volume={hit:.32,boss:.85,defeat:.88,engine:.22};
  let muted=false,active=false,engineWanted=false,engine=null,disposed=false,lastHit=-Infinity;
  const stop=voice=>{
    if(!voice)return;
    voices.delete(voice);
    if(engine===voice)engine=null;
    try{voice.source.stop()}catch{}
    try{voice.source.disconnect();voice.gain.disconnect()}catch{}
  };
  const stopAll=()=>{for(const voice of [...voices])stop(voice)};
  const canPlay=()=>!disposed&&active&&!muted&&context.state==='running';
  function play(kind,loop=false) {
    const buffer=buffers.get(kind);
    if(!canPlay()||!buffer)return null;
    // Rapid volleys can hit several targets in one frame; limit concurrent hits.
    if(kind==='hit'){
      if(context.currentTime-lastHit<.12)return null;
      lastHit=context.currentTime;
      const hits=[...voices].filter(voice=>voice.kind==='hit');
      if(hits.length>=2)stop(hits[0]);
    }
    const source=context.createBufferSource(),gain=context.createGain();
    source.buffer=buffer;source.loop=loop;gain.gain.value=volume[kind];
    source.connect(gain);gain.connect(context.destination);
    const voice={source,gain,kind};voices.add(voice);
    source.onended=()=>{voices.delete(voice);if(engine===voice)engine=null;try{source.disconnect();gain.disconnect()}catch{}};
    try{source.start();return voice}catch{stop(voice);return null}
  }
  const syncEngine=()=>{
    if(engineWanted&&canPlay()){if(!engine)engine=play('engine',true)}
    else if(engine)stop(engine);
  };
  const ready=Promise.allSettled(Object.entries(urls).map(async([kind,url])=>{
    const response=await fetchAudio(url);
    if(!response.ok)throw new Error('Sound asset unavailable: '+kind);
    const buffer=await context.decodeAudioData(await response.arrayBuffer());
    if(!disposed){buffers.set(kind,buffer);if(kind==='engine')syncEngine()}
  }));
  return {
    ready,
    setMuted(value){muted=!!value;if(muted)stopAll();else syncEngine()},
    setActive(value){active=!!value;if(!active)stopAll();else syncEngine()},
    setEngine(value){engineWanted=!!value;syncEngine()},
    resume(){if(disposed)return;active=true;void context.resume().then(syncEngine).catch(()=>{});syncEngine()},
    play(kind){
      if(!active||disposed)return null;
      if(kind==='boss'||kind==='defeat'){
        engineWanted=false;
        stopAll();
      }
      return play(kind);
    },
    dispose(){disposed=true;active=false;stopAll();buffers.clear()},
  };
}
