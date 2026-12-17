import {recordedEntranceByRide,recordedEntrancePath} from './android-entrance-catalog.mjs';
import {roomEntranceOverlay} from './room-entrance-overlays.mjs';

const scenes={
 1:['crimson-court','#e65663',true],
 2:['silver-court','#eddabd',true],
 3:['storm-altitude','#b4dfff'],
 4:['sunrise-clouds','#ffc390'],
 6:['launch-sky','#b596ff'],
 8:['ember-cavern','#ff723c'],
 9:['midnight-court','#7be9ff',true],
 10:['olive-drive','#a5d37d',true],
 11:['pearl-court','#c5ecff',true],
 12:['obsidian-tunnel','#bbcddb',true],
 13:['sapphire-court','#6cbaff',true],
 14:['gold-palace','#ffd27a',true],
 15:['cherry-tunnel','#ff638d',true],
 16:['imperial-court','#dbb770',true],
 18:['storm-cliffs','#ab92ff',false,'legend-fury',6996],
 19:['fire-canyon','#ff7b3f',false,'inferno-dragon',6072],
 21:['star-field','#efc47d'],
 22:['light-portal','#80d9ff'],
};
export function entranceCinema(ride,{gift=false,inRoom=false}={}){
 const entrance=inRoom&&!gift;
 const overlay=entrance&&roomEntranceOverlay(ride);
 if(overlay)return overlay;
 if(ride===25||ride===26||entrance&&ride===24){
  const original=recordedEntranceByRide[ride];
  const recording=entrance&&ride!==25?{...original,openRoom:true}:original;
  const poster=recordedEntrancePath(recording.id+'-still.webp');
  return {recording,film:recordedEntrancePath(recording.id+'.mp4'),poster,duration:recording.ms,
   fallback:{...recording,image:poster,ambient:null}};
 }
 if(ride===17)return {
  film:gift?'/entrance-cinema/golden-ship-fast-wide.mp4':'/entrance-cinema/royal-ship.mp4?v=golden-lion-heart-1',
  portraitFilm:gift?'/entrance-cinema/golden-ship-fast-portrait.mp4':null,
  backupVideo:{
   film:'/entrance-cinema/golden-ship-room-wide.mp4',
   portraitFilm:'/entrance-cinema/golden-ship-room-portrait.mp4'
  },
  poster:'/entrance-cinema/golden-lion-heart.webp',
  startupMs:6500,
  fallback:{
   id:'golden-ship-room',
   image:'/entrance-cinema/golden-ship-room-wide.webp',
   portraitImage:'/entrance-cinema/golden-ship-room-portrait.webp',
   sound:'/entrance-cinema/golden-ship-room.mp3',
   ms:8000,roomSafe:true,fullScreenStill:true
  },
  duration:16000,
  fullScreen:true
 };
 const recorded=recordedEntranceByRide[ride];
 if(recorded?.fullScreen)return {film:recordedEntrancePath(recorded.id+'.mp4'),duration:recorded.filmMs,fullScreen:true};
 const scene=scenes[ride];
 if(!scene)return null;
 const [background,accent,road,film,duration]=scene;
 const vehicle=road?'/entrance-cinema/car-room-'+ride:null;
 const recording=vehicle?{image:vehicle+'.webp',sound:vehicle+'.mp3',ms:3400}:null;
 return {image:'/entrance-cinema/'+background+'.webp',accent,road:Boolean(road),recording,
  film:vehicle?vehicle+'.mp4':film?'/entrance-cinema/'+film+'.mp4':null,
  duration:recording?.ms??duration};
}

export function entranceApproach(t){
 const distance=1/(1.03-.90*t);
 const x=.5+.026*t*t;
 const contact=.47+.36*Math.min(1.62,(distance-1)/4.9);
 const width=.11*distance;
 return {x,contact,width};
}
