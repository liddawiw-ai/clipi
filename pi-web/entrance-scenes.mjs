const roadSlope=.073;
export function entranceSurface(style,x){
  return style==='royal-sea'?.64:.69-roadSlope*(x-.5);
}

function royalRoad(asset,effect,contact,{scale=1.18,ms=3600,beats=[]}={}){
  const margin=scale/2+.25;
  const route=[[0,-margin,0],...beats,[1,1+margin,0]];
  return {image:asset+'.webp',sound:asset+'.mp3',style:'royal-road',effect,contact,ms,
    poses:route.map(([t,x,bank])=>[t,x,entranceSurface('royal-road',x),scale,bank])};
}

// Each pose describes time, screen-space centre, relative width and bank in degrees.
const shopScene=(image,sound,style)=>({image,sound,style,ms:3200,poses:[
 [0,.5,.49,.70,0],[.25,.5,.49,.92,0],[.68,.5,.49,1.05,0],[1,.5,.49,1.15,0]
]});
export const entranceScenes={
  21:shopScene('store-stars.webp','balloon.mp3','balloon'),
  22:shopScene('store-portal.webp','jet.mp3','jet'),
  1:{image:'ferrari.png',sound:'ferrari.mp3',style:'sport',ms:3240,poses:[
    [0,-.65,.64,.48,-5],[.20,-.05,.61,.73,-2],[.43,.45,.54,1.10,0],[.63,.52,.53,1.24,1],[.82,.82,.56,1.49,2],[1,2.12,.65,1.84,3]]},
  2:{image:'mercedes.png',sound:'mercedes.mp3',style:'sedan',ms:3240,poses:[
    [0,-.68,.59,.65,-3],[.24,.01,.57,.84,-1],[.45,.48,.55,1.13,0],[.66,.52,.55,1.23,0],[.84,.90,.56,1.38,1],[1,2.02,.58,1.50,2]]},
  3:{image:'jet.png',sound:'jet.mp3',style:'jet',ms:3240,poses:[
    [0,-.52,.68,.26,9],[.23,-.01,.60,.56,4],[.46,.40,.49,1.04,-2],[.61,.55,.42,1.42,-8],[.79,1.11,.30,1.71,-13],[1,2.02,.10,1.25,-20]]},
  4:{image:'balloon.png',sound:'balloon.mp3',style:'balloon',ms:3240,poses:[
    [0,.36,1.36,.63,-8],[.24,.43,.88,.80,-3],[.47,.51,.51,.96,3],[.63,.54,.44,1.02,4],[.83,.56,.10,1.06,-1],[1,.61,-.70,.97,-6]]},
  6:{image:'rocket.png',sound:'rocket.mp3',style:'rocket',ms:3240,poses:[
    [0,-.27,1.32,.48,-9],[.23,.18,.84,.81,-5],[.45,.47,.54,1.08,-2],[.63,.58,.42,1.36,0],[.83,.97,.02,1.10,4],[1,1.50,-.65,.58,8]]},
  8:{image:'ember-dragon.webp',sound:'ember-dragon.mp3',style:'dragon',ms:4350,poses:[
    [0,.21,-.25,.31,-22],[.15,.32,.11,.58,-17],[.30,.42,.35,.96,-9],[.41,.49,.48,1.43,-3],
    [.54,.51,.48,1.86,1],[.69,.50,.46,2.12,0],[.78,.52,.42,2.35,-3],[.89,.64,.05,2.83,-12],[1,.88,-1.23,3.1,-22]]},
  9:royalRoad('midnight-car','midnight-glow',[.52,.97,.40,.96,.65,.97],{scale:1.24,ms:3750,beats:[[.40,.40,0],[.60,.61,0]]}),
  10:royalRoad('olive-sport-suv','terrain-dust',[.37,.916,.12,.87,.61,.96],{beats:[[.39,.27,1],[.62,.58,-1]]}),
  11:royalRoad('pearl-sport-suv','pearl-lights',[.37,.916,.12,.87,.61,.96],{ms:3900,beats:[[.38,.30,0],[.61,.63,0]]}),
  12:royalRoad('obsidian-sport-suv','blackout-flash',[.37,.916,.12,.87,.61,.96],{ms:3550,beats:[[.32,.32,0],[.53,.59,0]]}),
  13:royalRoad('midnight-executive-suv','blue-reflection',[.39,.925,.15,.885,.63,.962],{scale:1.22,ms:3850,beats:[[.42,.34,0],[.66,.62,0]]}),
  14:royalRoad('royal-sedan','gold-reflection',[.41,.91,.15,.865,.67,.953],{scale:1.23,ms:4200,beats:[[.38,.24,0],[.72,.71,0]]}),
  15:royalRoad('cherry-supercar','speed-trail',[.36,.875,.16,.80,.56,.947],{ms:2850,beats:[[.49,.36,0],[.68,.76,0]]}),
  16:royalRoad('imperial-limousine','brake-skid',[.47,.869,.19,.793,.75,.945],{scale:1.33,ms:4550,
    beats:[[.28,.38,0],[.41,.55,-5],[.55,.59,5],[.69,.68,1]]}),
  17:{image:'royal-ocean-liner.webp',sound:'royal-ocean-liner.mp3',texture:'royal-ocean-water.jpg',style:'royal-sea',effect:'wake',
    contact:[.50,.955],ms:5400,poses:[
      [0,-.99,entranceSurface('royal-sea',0),1.66,0],[1,1.99,entranceSurface('royal-sea',1),1.66,0]
    ]}
};
export const entranceAsset=name=>(name.startsWith('store-')?'/store-art/':'/entrance-fx/v3/')+name;
export const entranceFiles=new Set(Object.values(entranceScenes)
  .flatMap(({image,sound,texture})=>texture?[image,sound,texture]:[image,sound]).filter(name=>!name.startsWith('store-')));

// Hermite interpolation with a monotonic tangent at each knot keeps movement smooth at a pause.
export function entrancePose(poses,t){
  let j=0;
  while(j<poses.length-2&&t>poses[j+1][0])j++;
  const a=poses[j],b=poses[j+1],dt=b[0]-a[0],u=Math.max(0,Math.min(1,(t-a[0])/dt));
  function tangent(i,k){
    const row=poses[i],prev=poses[i-1],next=poses[i+1];
    const left=prev?(row[k]-prev[k])/(row[0]-prev[0]):0,right=next?(next[k]-row[k])/(next[0]-row[0]):0;
    if(!prev)return right;
    if(!next)return left;
    return left*right>0?2*left*right/(left+right):0;
  }
  return [1,2,3,4].map(k=>(2*u**3-3*u*u+1)*a[k]+(u**3-2*u*u+u)*dt*tangent(j,k)
    +(-2*u**3+3*u*u)*b[k]+(u**3-u*u)*dt*tangent(j+1,k));
}
