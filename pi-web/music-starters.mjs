export const musicStarters=[
  {id:'olive',title:'وتر الزيتون',english:'Olive Strings'},
  {id:'morning',title:'خطوة الصباح',english:'Morning Steps'},
  {id:'amber',title:'ضوء العنبر',english:'Amber Light'}
];
const scores=[
  {notes:[57,60,62,64,67,64,62,60,55,59,62,64,62,59,57,55],root:[45,43,41,43],beat:.47,brightness:2},
  {notes:[60,64,67,72,69,67,64,62,65,69,72,74,72,67,64,60],root:[48,45,41,43],beat:.36,brightness:3},
  {notes:[64,71,69,67,62,67,69,71,60,64,67,69,62,66,69,64],root:[40,43,48,50],beat:.58,brightness:1}
];
export function starterMusic(index){
  const {notes,root,beat,brightness}=scores[index];
  const rate=22050,frames=Math.round(rate*notes.length*beat*2);
  const wav=Buffer.alloc(44+frames*2);
  wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);
  wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);
  wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*2,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);
  wav.write('data',36);wav.writeUInt32LE(frames*2,40);
  const frequency=n=>2*Math.PI*440*2**((n-69)/12);
  for(let i=0;i<frames;i++){
    const t=i/rate,step=Math.floor(t/beat),local=t%beat,group=t%(beat*4);
    const melody=frequency(notes[step%notes.length])*local;
    const bass=frequency(root[Math.floor(step/4)%root.length])*group;
    const edge=Math.min(1,t/.02,(frames/rate-t)/.12);
    const lead=(Math.sin(melody)+.25*Math.sin(melody*brightness))*.35*Math.min(1,local/.012)*Math.exp(-5*local);
    const low=(Math.sin(bass)+.15*Math.sin(2*bass))*.24*Math.min(1,group/.025)*Math.exp(-2*group);
    wav.writeInt16LE(Math.round(32767*edge*(lead+low)),44+i*2);
  }
  return wav;
}
