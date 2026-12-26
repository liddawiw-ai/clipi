// Original fictional arcade sound cues, synthesized once locally. The owner's
// existing engine and defeat recordings remain unchanged, with a fallback if decoding fails.
export function synthGuardianCue(kind,sampleRate=22050){
  const seconds={fire:.115,enemy:.48,boss:2.65,defeat:1.15,hit:.12}[kind];
  if(!seconds)return null;
  const out=new Float32Array(Math.ceil(seconds*sampleRate));
  let seed=kind==='boss'?775:kind==='enemy'?446:109,low=0,phase=0;
  for(let i=0;i<out.length;i++){
    const t=i/sampleRate,p=t/seconds;
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const noise=seed/2147483648-1;
    low+=.12*(noise-low);
    const onset=Math.min(1,t/.006),end=Math.max(0,1-p);
    let sample;
    if(kind==='fire'){
      const pulse=Math.pow(Math.max(0,Math.sin(t*2*Math.PI*41)),2);
      phase+=2*Math.PI*(650-420*p)/sampleRate;
      sample=(noise*.67+Math.sin(phase)*.25)*pulse*Math.exp(-t*17);
    }else if(kind==='enemy'||kind==='hit'){
      phase+=2*Math.PI*(160-105*p)/sampleRate;
      sample=(noise*.2+low*.9+Math.sin(phase)*.35)*Math.exp(-p*5);
    }else{
      phase+=2*Math.PI*(90-51*p)/sampleRate;
      const bursts=.56+.44*Math.pow(Math.max(0,Math.sin(t*2*Math.PI*4.1)),4);
      sample=(low*1.35+noise*.11+Math.sin(phase)*.43)*bursts*Math.exp(-p*3);
    }
    out[i]=Math.max(-.88,Math.min(.88,sample*onset*Math.min(1,end*7)));
  }
  return out;
}
export function createGuardianAudio(context, urls, fetchAudio=globalThis.fetch) {
  const buffers=new Map(), voices=new Set();
  const volume={hit:.19,fire:.24,enemy:.39,boss:.85,defeat:.88,engine:.17};
  const synthesized=new Set(),limits={fire:2,hit:2,enemy:2},last=new Map();
  let muted=false,active=false,engineWanted=false,engine=null,disposed=false;
  const master=context.createGain();master.gain.value=.95;master.connect(context.destination);
  const syncMaster=()=>{const sum=[...voices].reduce((total,v)=>total+volume[v.kind],0);master.gain.value=Math.min(.95,.86/Math.max(.86,sum));};
  if(typeof context.createBuffer==='function')for(const kind of ['fire','enemy','boss','defeat','hit']){
    try{const samples=synthGuardianCue(kind,context.sampleRate||22050),buffer=context.createBuffer(1,samples.length,context.sampleRate||22050);
      buffer.getChannelData(0).set(samples);buffers.set(kind,buffer);synthesized.add(kind);
    }catch{}
  }
  const stop=voice=>{
    if(!voice)return;
    voices.delete(voice);syncMaster();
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
    if(limits[kind]){
      const interval=kind==='fire'?.065:kind==='enemy'?.085:.12;
      if(context.currentTime-(last.get(kind)??-Infinity)<interval)return null;
      last.set(kind,context.currentTime);
      const matching=[...voices].filter(voice=>voice.kind===kind);
      if(matching.length>=limits[kind])stop(matching[0]);
      if(voices.size>=7){const expendable=[...voices].find(v=>v.kind!=='engine');if(expendable)stop(expendable);else return null;}
    }
    const source=context.createBufferSource(),gain=context.createGain();
    source.buffer=buffer;source.loop=loop;gain.gain.value=volume[kind];
    source.connect(gain);gain.connect(master);
    const voice={source,gain,kind};voices.add(voice);syncMaster();
    source.onended=()=>{voices.delete(voice);syncMaster();if(engine===voice)engine=null;try{source.disconnect();gain.disconnect()}catch{}};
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
    if(!disposed){if(!synthesized.has(kind)||kind==='defeat'||kind==='hit')buffers.set(kind,buffer);if(kind==='engine')syncEngine()}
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
    dispose(){disposed=true;active=false;stopAll();buffers.clear();try{master.disconnect()}catch{}},
  };
}
