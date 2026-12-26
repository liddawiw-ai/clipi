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
