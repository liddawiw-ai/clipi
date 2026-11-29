// Short, gesture-unlocked Foley. All sounds run locally, including during a network interruption.
let context=null, output=null, noise=null;
let enabled=true;
try{enabled=window.localStorage.getItem('clipi.game.sound')!=='off';}catch{}
export function soundEnabled(){return enabled;}
export function setGameSound(value){
  enabled=!!value;
  try{window.localStorage.setItem('clipi.game.sound',enabled?'on':'off');}catch{}
  if(enabled)unlockGameAudio();
  if(output)output.gain.setTargetAtTime(enabled ? .48 : 0,context.currentTime,.008);
}
export function unlockGameAudio(){
  if(!enabled)return;
  try{
    if(!context){
      const Audio=window.AudioContext||window.webkitAudioContext;
      if(!Audio)return;
      context=new Audio();
      output=context.createGain();output.gain.value=.48;output.connect(context.destination);
      noise=context.createBuffer(1,Math.ceil(context.sampleRate*.25),context.sampleRate);
      const data=noise.getChannelData(0);
      for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
    }
    if(context.state!=='running')void context.resume().catch(()=>{});
  }catch{}
}
function envelope(source,start,duration,level,filter){
  const gain=context.createGain();
  gain.gain.setValueAtTime(.0001,start);
  gain.gain.exponentialRampToValueAtTime(level,start+.003);
  gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
  source.connect(filter||gain);
  if(filter)filter.connect(gain);
  gain.connect(output);source.start(start);source.stop(start+duration);
  source.onended=()=>{source.disconnect();filter?.disconnect();gain.disconnect();};
}
function tone(start,frequency,end,duration,level){
  const osc=context.createOscillator();
  osc.frequency.setValueAtTime(frequency,start);
  osc.frequency.exponentialRampToValueAtTime(end,start+duration);
  envelope(osc,start,duration,level);
}
function rustle(start,hz,duration,level){
  const source=context.createBufferSource(),filter=context.createBiquadFilter();
  source.buffer=noise;filter.type='bandpass';filter.frequency.value=hz;filter.Q.value=.65;
  envelope(source,start,duration,level,filter);
}
export function gameSound(type,strength=1){
  if(!enabled||context?.state!=='running'||document.hidden)return;
  const t=context.currentTime;
  const hit=(start,hz,level)=>{tone(start,hz,hz*.65,.06,level);rustle(start,hz*3,.035,level*.85);};
  switch(type){
    case 'perk':
      tone(t,880,1320,.12,.12);tone(t+.06,1320,1760,.14,.08);break;
    case 'dice':
      [0,.048,.114,.204].forEach((offset,i)=>hit(t+offset,1020-i*145,.31-i*.045));break;
    case 'card':
      rustle(t,2700,.09,.43);rustle(t+.045,4400,.065,.21);break;
    case 'piece':
      hit(t,650,.29);tone(t+.012,310,195,.09,.12);break;
    case 'capture':
      hit(t,950,.33);hit(t+.085,520,.24);break;
    case 'shot':
      hit(t,1380,.16+.24*strength);tone(t,240,85,.11,.1+.13*strength);break;
    case 'collision':
      hit(t,1950,.33);tone(t,2950,2650,.037,.16);break;
    case 'pocket':
      hit(t,450,.24);tone(t+.018,155,54,.17,.32);break;
    case 'turn':
    case 'win': {
      const notes=type==='win'?[523.25,659.25,783.99,1046.5]:[440,659.25];
      notes.forEach((hz,i)=>tone(t+i*.086,hz,hz,.21,.14));break;
    }
  }
}
