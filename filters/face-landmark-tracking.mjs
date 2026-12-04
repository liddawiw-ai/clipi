const poseLandmarks=[1,10,33,133,152,234,263,362,454];
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,(a.z-b.z)*.65);

export function stabilizeFaceLandmarks(){
  let last,lastTime;
  return (next,time)=>{
    const elapsed=time-lastTime;
    lastTime=time;
    if(!next||!last||elapsed<=0||elapsed>160){
      last=next;
      return next;
    }
    const span=Math.max(.05,distance(next[454],next[234]));
    const motion=poseLandmarks.reduce((sum,id)=>sum+distance(next[id],last[id]),0)/(poseLandmarks.length*span);
    if(motion>.46){
      last=next;
      return next;
    }
    last=next.map((point,id)=>{
      const old=last[id],movement=distance(point,old)/span;
      const response=clamp((Math.max(motion,movement*.45)-.005)/.075,0,1);
      const weight=1-Math.pow(1-(.20+.76*response),clamp(elapsed/33,.5,1.6));
      return {x:old.x+(point.x-old.x)*weight,y:old.y+(point.y-old.y)*weight,z:old.z+(point.z-old.z)*weight};
    });
    return last;
  };
}
