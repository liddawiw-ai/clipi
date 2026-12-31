// Native element fullscreen is only requested synchronously by a player
// gesture. Unsupported/denied APIs leave the CSS viewport overlay usable.
export function fullscreenElement(doc){return doc.fullscreenElement||doc.webkitFullscreenElement||null;}
export function canArenaFullscreen(element,doc){
 return !!element&&((doc.fullscreenEnabled!==false&&typeof element.requestFullscreen==='function')||
  (doc.webkitFullscreenEnabled!==false&&typeof element.webkitRequestFullscreen==='function'));
}
export function enterArenaFullscreen(element,doc){
 if(!canArenaFullscreen(element,doc)||fullscreenElement(doc))return Promise.resolve(false);
 const request=doc.fullscreenEnabled!==false&&element.requestFullscreen||element.webkitRequestFullscreen;
 try{return Promise.resolve(request.call(element)).then(()=>fullscreenElement(doc)===element,()=>false);}catch{return Promise.resolve(false);}
}
export function exitArenaFullscreen(element,doc){
 if(fullscreenElement(doc)!==element)return Promise.resolve(false);
 const exit=doc.exitFullscreen||doc.webkitExitFullscreen;
 if(typeof exit!=='function')return Promise.resolve(false);
 try{return Promise.resolve(exit.call(doc)).then(()=>true,()=>false);}catch{return Promise.resolve(false);}
}
export function arenaViewport(win){
 const v=win.visualViewport;
 const valid=n=>Number.isFinite(n)&&n>0;
 return {width:valid(v?.width)?v.width:win.innerWidth,height:valid(v?.height)?v.height:win.innerHeight,
  left:Number.isFinite(v?.offsetLeft)?v.offsetLeft:0,top:Number.isFinite(v?.offsetTop)?v.offsetTop:0};
}
