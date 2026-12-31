// Presentation-only gesture policy. Server remains authoritative.
export const arenaLookYaw=(yaw,screenDx)=>yaw+(Number.isFinite(screenDx)?screenDx:0)*.009;
// Screen-space camera presentation only. Pitch does not alter the game's
// planar simulation or its authoritative rules.
export const arenaLookPitch=(pitch,dy)=>Math.max(-.95,Math.min(.95,pitch-(Number.isFinite(dy)?dy:0)*.006));
export const gamePointerDelta=(x,y,rotated=false)=>rotated?{x:y,y:-x}:{x,y};
// iOS WebViews may cancel secondary touch pointer capture. Native touch
// identifiers remain independent; mouse/pen use pointer capture if offered.
export function bindArenaGesture(el,{down,move,up}){
 const point=(id,x,y)=>({pointerId:id,clientX:x,clientY:y,preventDefault(){}});
 const touch=(fn,cancel=false)=>e=>{
  if(e.cancelable)e.preventDefault();
  for(const t of e.changedTouches)if(!t.target||el.contains(t.target))fn?.(point('touch:'+t.identifier,t.clientX,t.clientY),cancel);
 };
 const pointer=(fn,cancel=false)=>e=>{
  if(e.pointerType==='touch')return;
  if(e.cancelable)e.preventDefault();
  if(fn===down)try{el.setPointerCapture(e.pointerId)}catch{}
  fn?.(e,cancel);
 };
 const handlers={touchstart:touch(down),touchmove:touch(move),touchend:touch(up),touchcancel:touch(up,true),
  pointerdown:pointer(down),pointermove:pointer(move),pointerup:pointer(up),pointercancel:pointer(up,true),lostpointercapture:pointer(up,true)};
 for(const [type,handler] of Object.entries(handlers))el.addEventListener(type,handler,{passive:false});
 return()=>{for(const [type,handler] of Object.entries(handlers))el.removeEventListener(type,handler)};
}
