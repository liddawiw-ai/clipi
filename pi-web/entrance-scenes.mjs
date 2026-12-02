function royalRoad(asset,scale=1.18,ms=3600){
  const margin=scale/2+.12;
  const y=x=>.60-.073*(x-.5);
  return {image:asset+'.webp',sound:asset+'.mp3',style:'royal-road',ms,poses:[
    [0,-margin,y(-margin),scale,-5],[1,1+margin,y(1+margin),scale,-5]
  ]};
}

// Each pose describes time, screen-space centre, relative width and bank in degrees.
export const entranceScenes={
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
  9:royalRoad('midnight-car',1.24,3750),
  10:royalRoad('olive-sport-suv'),
  11:royalRoad('pearl-sport-suv'),
  12:royalRoad('obsidian-sport-suv'),
  13:royalRoad('midnight-executive-suv',1.22,3850),
  14:royalRoad('royal-sedan',1.23,3900),
  15:royalRoad('cherry-supercar',1.18,3250),
  16:royalRoad('imperial-limousine',1.33,4050),
  17:{image:'royal-ocean-liner.webp',sound:'royal-ocean-liner.mp3',texture:'royal-ocean-water.jpg',style:'royal-sea',ms:5400,poses:[
    [0,-.99,.56,1.66,0],[1,1.99,.56,1.66,0]
  ]}
};
export const entranceAsset=name=>'/entrance-fx/v3/'+name;
export const entranceFiles=new Set(Object.values(entranceScenes)
  .flatMap(({image,sound,texture})=>texture?[image,sound,texture]:[image,sound]));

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
