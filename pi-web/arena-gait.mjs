// Presentation-only biped animation. Distance-driven stance/swing avoids a
// time-driven dance or sliding feet. No changes to authoritative movement.
export const GAIT_CYCLE_METERS=1.28;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=x=>x*x*(3-2*x);
export function gaitFoot(phase,side,amount=1){
 const t=((phase+(side<0?.5:0))%1+1)%1,stance=.55;
 const span=GAIT_CYCLE_METERS*stance,front=span*.5,back=-front;
 let reach,lift,pitch;
 if(t<stance){const u=t/stance;reach=front-span*u;lift=0;pitch=.10*Math.max(0,(u-.82)/.18);}
 else{const u=(t-stance)/(1-stance);reach=back+span*smooth(u);lift=.13*Math.sin(Math.PI*u)**1.25;pitch=.17*Math.sin(Math.PI*u*2);}
 return {reach:reach*amount,lift:lift*amount,pitch:pitch*amount,planted:t<stance};
}
export function advanceGait(phase,previousTravel,travel,amount){
 const distance=Number.isFinite(previousTravel)&&Number.isFinite(travel)?clamp((travel-previousTravel)/60,0,.25):0;
 return (phase+(amount>.035?distance/GAIT_CYCLE_METERS:0))%1;
}
