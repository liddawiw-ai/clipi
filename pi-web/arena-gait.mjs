// Distance-driven biped stride; visual-only, server movement unchanged.
export const GAIT_CYCLE_METERS=1.28;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=x=>x*x*(3-2*x);
export function gaitProfile(amount=1){
 const m=clamp(amount,0,1),run=smooth(clamp((m-.45)/.55,0,1)),idle=smooth(clamp(m/.10,0,1));
 return {cycle:GAIT_CYCLE_METERS*(.45+.55*m),stance:.66-.11*run,lift:(.065+.065*run)*idle,idle,run};
}
export function gaitFoot(phase,side,amount=1){
 const g=gaitProfile(amount),t=((phase+(side<0?.5:0))%1+1)%1,stance=g.stance;
 const span=g.cycle*stance,front=span*.5,back=-front;
 let reach,lift,pitch;
 if(t<stance){const u=t/stance;reach=front-span*u;lift=0;pitch=0;}
 else{const u=(t-stance)/(1-stance);reach=back+span*smooth(u);lift=g.lift*Math.sin(Math.PI*u)**1.25;pitch=.17*g.idle*Math.sin(Math.PI*u*2);}
 return {reach:reach*g.idle,lift,pitch,planted:t<stance};
}
export function advanceGait(phase,previousTravel,travel,amount){
 const distance=Number.isFinite(previousTravel)&&Number.isFinite(travel)?clamp((travel-previousTravel)/60,0,.25):0;
 return (phase+(amount>.035?distance/gaitProfile(amount).cycle:0))%1;
}

// World-space ground contact, sampled by the rendered (not requested) path.
// A stance foot is held on its actual ground point even while body yaw turns.
// A swing lands smoothly at its next contact; zero movement never advances phase.
export function createContactGait(){
 let phase=0,prior=null,feet=[null,null],amount=0,pivot=null;
 const mix=(a,b,t)=>a+(b-a)*t,lerp=(a,b,t)=>({x:mix(a.x,b.x,t),z:mix(a.z,b.z,t)});
 const hypot=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
 function sample({x,z,yaw,time,travel,velocityX=0,velocityZ=0,blend=0}){
  const pos={x,z},dt=prior?clamp((time-prior.time)/1000,0,.35):0;
  const distance=prior?hypot(pos,prior):0,teleport=!prior||distance>1.5||dt===0;
  const speed=Math.hypot(velocityX,velocityZ);
  const actual=teleport||!dt||speed<1?0:Math.min(distance/dt,speed/60);
  // Use actual travelled meters and speed. Network/collision corrections do
  // not create a spurious gait cycle at zero input.
  const moving=actual>.035,desired=clamp(actual/(158/60),0,1);
  amount=teleport?0:mix(amount,Math.min(clamp(blend,0,1),desired),1-Math.exp(-dt/(moving?.095:.065)));
  if(teleport){feet=[null,null];phase=0;pivot=null;}
  const pace=gaitProfile(amount);
  if(moving&&amount>.025)phase=(phase+Math.min(distance,actual*dt+.015)/pace.cycle)%1;
  const c=Math.cos(yaw),s=Math.sin(yaw),right={x:c,z:-s},facing={x:-s,z:-c};
  let dir=distance>.001&&moving?{x:(x-prior.x)/distance,z:(z-prior.z)/distance}:speed>1?{x:velocityX/speed,z:velocityZ/speed}:prior?.dir||facing;
  const nominal=(side,reach)=>({x:x+right.x*side*.159+dir.x*reach,z:z+right.z*side*.159+dir.z*reach});
  const local=(a)=>({x:c*(a.x-x)-s*(a.z-z),z:s*(a.x-x)+c*(a.z-z)});
  // A deliberate stationary turn can reposition one foot at a time. Aim
  // changes never drive the ordinary walking phase, especially at a wall.
  if(moving)pivot=null;
  else if(!pivot&&feet.every(Boolean)&&amount<.08){
   const offsets=feet.map((f,i)=>hypot(f.point,nominal(i===0?1:-1,0)));
   const index=offsets[0]>offsets[1]?0:1;
   if(offsets[index]>.22&&Math.abs(Math.atan2(Math.sin(yaw-(prior?.yaw??yaw)),Math.cos(yaw-(prior?.yaw??yaw))))>.008)
    pivot={index,from:feet[index].point,target:nominal(index===0?1:-1,0),start:time};
  }
  const turn=pivot;
  const contacts=feet.map((old,index)=>{
   const side=index===0?1:-1,g=gaitFoot(phase,side,amount),t=(phase+(index===1?.5:0))%1;
   const planted=g.planted,base=nominal(side,0);
   const neutral=nominal(side,g.reach),front=(pace.cycle*pace.stance)/2;
   if(!old)return {point:neutral,lift:0,pitch:0,planted:true,t};
   // Stop moving feet immediately after a real stop; finish lowering a
   // previously raised swing foot without walking cycles against an obstacle.
   if(!moving){
    if(turn&&turn.index===index){const f=clamp((time-turn.start)/180,0,1);if(f>=1)pivot=null;
     return {point:lerp(turn.from,turn.target,smooth(f)),lift:.045*Math.sin(Math.PI*f),pitch:0,planted:f>=1,t};
    }
    return {...old,lift:Math.max(0,old.lift-dt*.8),pitch:mix(old.pitch,0,1-Math.exp(-dt/.055)),planted:true,t};
   }
   if(planted&&old.planted&&hypot(old.point,base)<=.42)return {...old,lift:0,pitch:0,t};
   if(planted){
    // The planned touchdown came from the actual swing path. At most one
    // short correction for abrupt direction changes or after a long pause.
    const point=old.target&&hypot(old.target,base)<=.39?old.target:hypot(old.point,base)<=.4?old.point:neutral;
    return {point,lift:0,pitch:0,planted:true,t};
   }
   const progress=clamp((t-pace.stance)/(1-pace.stance),0,1);
   const goal=nominal(side,front+(1-t)*pace.cycle);
   const swing=old.planted||t<old.t||!old.start;
   const start=swing?old.point:old.start;
   const target=swing?goal:lerp(old.target,goal,1-Math.exp(-dt/.08));
   const initial=swing?progress:old.initial;
   const f=smooth(clamp((progress-initial)/Math.max(.06,1-initial),0,1));
   return {point:lerp(start,target,f),start,target,initial,lift:g.lift,pitch:g.pitch,planted:false,t};
  });
  feet=contacts;prior={x,z,time,travel,dir,yaw};
  return {phase,amount,pace,feet:contacts.map(f=>({...local(f.point),lift:f.lift,pitch:f.pitch,planted:f.planted,world:{...f.point}}))};
 }
 return {sample};
}
