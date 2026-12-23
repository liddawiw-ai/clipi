// Original hardware-inspired sci-fi arcade artwork. Canvas-native gradients keep
// the game lightweight and sharp on phones without downloading external sprites.
const backgroundCache=new WeakMap();
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const path=(ctx,points)=>{
  ctx.beginPath();ctx.moveTo(...points[0]);for(const p of points.slice(1))ctx.lineTo(...p);ctx.closePath();
};
function panel(ctx,points,fill,line='#182937',width=1){
  path(ctx,points);ctx.fillStyle=fill;ctx.fill();
  if(line){ctx.strokeStyle=line;ctx.lineWidth=width;ctx.stroke();}
}
function linear(ctx,x1,y1,x2,y2,stops){
  const g=ctx.createLinearGradient(x1,y1,x2,y2);stops.forEach(([p,c])=>g.addColorStop(p,c));return g;
}
function radial(ctx,x,y,r,stops){
  const g=ctx.createRadialGradient(x,y,0,x,y,r);stops.forEach(([p,c])=>g.addColorStop(p,c));return g;
}
function ellipse(ctx,x,y,rx,ry,fill){
  ctx.fillStyle=fill;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill();
}
function light(ctx,x,y,r,color){
  ctx.fillStyle=radial(ctx,x,y,r,[[0,color],[1,'#00000000']]);ctx.fillRect(x-r,y-r,r*2,r*2);
}
function rib(ctx,x,y,length,color){
  ctx.strokeStyle=color;ctx.lineWidth=.9;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+length,y);ctx.stroke();
}
function tower(ctx,x,y,w,h,index){
  const front=linear(ctx,x,y,x+w,y+h,[[0,'#17384b'],[.27,'#39596b'],[.58,'#101f2d'],[1,'#081420']]);
  const shoulder=w*.2;
  panel(ctx,[[x,y+h],[x,y+18],[x+shoulder,y],[x+w-shoulder,y],[x+w,y+18],[x+w,y+h]],front,'#243d4f',1);
  panel(ctx,[[x+w*.58,y],[x+w-shoulder,y],[x+w,y+18],[x+w,y+h],[x+w*.58,y+h]],'#081a2a9e',null);
  ctx.fillStyle='#3d6d7c';ctx.fillRect(x+w*.16,y+21,w*.06,h-21);
  for(let row=29;row<h-8;row+=13){
    for(let col=.32;col<.86;col+=.25){
      ctx.fillStyle=(Math.floor(row/13+col*7+index)%4===0)?'#ebc977b8':'#438ba480';
      ctx.fillRect(x+w*col,y+row,Math.max(2,w*.07),3);
    }
  }
  ctx.fillStyle='#526f80';ctx.fillRect(x+w*.43,y-12,w*.13,13);
  light(ctx,x+w*.5,y-13,10,'#7fe6ff99');ellipse(ctx,x+w*.5,y-13,1.8,1.8,'#dffcfc');
}
function renderBackground(ctx,w,h){
  ctx.fillStyle=linear(ctx,0,0,w*.65,h,[[0,'#05101f'],[.35,'#123149'],[.64,'#20354a'],[1,'#080f19']]);ctx.fillRect(0,0,w,h);
  // Atmospheric planet and orbital ice ring.
  const px=w*.77,py=h*.19,pr=Math.min(48,w*.14);
  light(ctx,px,py,pr*2.7,'#6daec34d');
  ctx.save();ctx.translate(px,py);ctx.rotate(-.30);
  ctx.strokeStyle='#b8d9e762';ctx.lineWidth=4;ctx.beginPath();ctx.ellipse(0,0,pr*1.65,pr*.26,0,0,Math.PI*2);ctx.stroke();ctx.restore();
  ellipse(ctx,px,py,pr,pr,radial(ctx,px-pr*.36,py-pr*.3,pr*1.65,[[0,'#d1f0ea'],[.25,'#91b2ad'],[.58,'#38546b'],[1,'#0e2030']]));
  ctx.save();ctx.beginPath();ctx.arc(px,py,pr,0,Math.PI*2);ctx.clip();
  for(let i=0;i<9;i++){ctx.strokeStyle=i%2?'#d8efdb14':'#0e30453b';ctx.lineWidth=2+i%3;ctx.beginPath();ctx.ellipse(px,py+(i-4)*pr*.22,pr*.97,6+i, -.18,0,Math.PI*2);ctx.stroke();}
  ctx.restore();
  ctx.save();ctx.translate(px,py);ctx.rotate(-.3);ctx.strokeStyle='#d6e8df99';ctx.lineWidth=2.4;ctx.beginPath();ctx.ellipse(0,0,pr*1.65,pr*.26,0,0,Math.PI);ctx.stroke();ctx.restore();
  for(let i=0;i<75;i++){const x=(i*109.81+13)%w,y=(i*67.19+21)%(h*.68);ellipse(ctx,x,y,i%8===0?1.35:.65,i%8===0?1.35:.65,i%8===0?'#def6eabb':'#9ecde26b');}
  const horizon=h*.76;
  for(let k=0;k<3;k++){
    const depth=k+1;ctx.fillStyle=['#163344','#112837','#0c1f2d'][k];
    ctx.beginPath();ctx.moveTo(0,h);
    for(let i=0;i<=12;i++)ctx.lineTo(w*i/12,horizon-depth*12+Math.sin(i*2.8+depth)*17+Math.cos(i*.9+depth)*15);
    ctx.lineTo(w,h);ctx.fill();
  }
  const base=h*.91,scale=Math.max(.72,w/420);
  // Multi-tier armored city, original silhouettes with lighted panels.
  for(let i=0;i<9;i++){const th=(19+(i*31)%67)*scale,tw=w/10.4;tower(ctx,i*w/9-tw*.1,base-th*.84,tw,th,i);}
  const center=w*.5,platform=Math.min(w*.52,265),fortHeight=65*scale;
  panel(ctx,[[center-platform/2,base],[center-platform*.40,base-fortHeight*.66],[center-platform*.21,base-fortHeight],[center+platform*.21,base-fortHeight],[center+platform*.4,base-fortHeight*.66],[center+platform/2,base]],linear(ctx,0,base-fortHeight,0,base,[[0,'#4a697d'],[.28,'#213845'],[.7,'#0f202b'],[1,'#08121b']]),'#80a6b070',1.2);
  panel(ctx,[[center-14,base-fortHeight],[center-11,base-fortHeight*1.65],[center+9,base-fortHeight*1.65],[center+16,base-fortHeight]],linear(ctx,center-15,0,center+15,0,[[0,'#182e3e'],[.45,'#698fa4'],[1,'#122635']]),'#577785');
  for(let i=0;i<7;i++) {const x=center-platform*.35+i*platform*.115;ctx.fillStyle='#70cfed88';ctx.fillRect(x,base-20*scale,platform*.072,3);}
  ctx.fillStyle=linear(ctx,0,base,0,h,[[0,'#345361'],[.3,'#142a36'],[1,'#06111b']]);ctx.fillRect(0,base,w,h-base);
  light(ctx,center,base-10,platform*.58,'#6fd8ef28');
  ctx.strokeStyle='#6cb7c35c';ctx.beginPath();ctx.moveTo(0,h-42);ctx.lineTo(w,h-42);ctx.stroke();
  ctx.fillStyle='#81e8fb81';for(let i=0;i<15;i++)ctx.fillRect(w*i/15+2,h-43,5,2);
}
export function drawCitadel(ctx,w,h,time){
  const pixelScale=ctx.canvas.width/Math.max(w,1);
  let cache=backgroundCache.get(ctx);
  if(!cache||cache.w!==w||cache.h!==h||cache.pixelScale!==pixelScale){
    const surface=ctx.canvas.ownerDocument?.createElement('canvas');
    if(!surface){renderBackground(ctx,w,h);return;}
    surface.width=Math.round(w*pixelScale);surface.height=Math.round(h*pixelScale);
    const g=surface.getContext('2d');g.scale(pixelScale,pixelScale);renderBackground(g,w,h);
    cache={w,h,pixelScale,surface};backgroundCache.set(ctx,cache);
  }
  ctx.drawImage(cache.surface,0,0,w,h);
  for(let i=0;i<14;i++){
    const x=(i*97+31)%w,y=(i*89+11)%(h*.62);
    ctx.globalAlpha=.22+.37*(.5+.5*Math.sin(time*1.7+i));ellipse(ctx,x,y,1,1,'#c7f8ff');
  }ctx.globalAlpha=1;
}
const silver=ctx=>linear(ctx,-25,-26,25,31,[[0,'#ecf6f9'],[.24,'#8baebf'],[.42,'#344d5f'],[.56,'#c8dde6'],[.8,'#426071'],[1,'#142c40']]);
const dark=ctx=>linear(ctx,-18,-30,20,30,[[0,'#536d82'],[.42,'#111e2d'],[.76,'#253c4c'],[1,'#071723']]);
const blue=ctx=>linear(ctx,-12,-20,10,5,[[0,'#e9ffff'],[.4,'#5ce0ff'],[1,'#1253a0']]);
function armour(ctx,points,fill){panel(ctx,points,fill,'#152634',1)}
function bolt(ctx,x,y){ellipse(ctx,x,y,1.1,1.1,'#111d28');ellipse(ctx,x-.2,y-.3,.5,.5,'#bdcbd2');}
export function drawGuardian(ctx,state,name,time){
  if(state.invulnerable>0&&Math.floor(time*13)%2===0)return;
  ctx.save();ctx.translate(state.player.x,state.player.y+Math.sin(time*8)*1.4);
  const hull=silver(ctx),carbon=dark(ctx),glass=blue(ctx);
  const flare=8+Math.sin(time*24)*3;
  light(ctx,0,27,30,'#22c5ff5c');
  for(const side of [-1,1]){
    ctx.save();ctx.scale(side,1);
    // Leg thrusters, wing-shaped shoulder panels and separate forearm armor.
    armour(ctx,[[2,9],[12,8],[16,22],[12,31],[4,29],[2,19]],carbon);
    armour(ctx,[[12,2],[23,1],[25,13],[20,24],[13,21]],hull);
    armour(ctx,[[13,-15],[24,-12],[29,-3],[25,4],[16,0]],hull);
    armour(ctx,[[19,-4],[29,1],[27,11],[21,15],[17,7]],carbon);
    armour(ctx,[[17,13],[22,14],[21,17],[17,17]],glass);bolt(ctx,24,-3);
    panel(ctx,[[6,27],[12,27],[14,33+flare],[9,36+flare],[5,32]],linear(ctx,0,26,0,45,[[0,'#e4ffff'],[.4,'#24c8ffb0'],[1,'#29baff00']]),null);
    ctx.restore();
  }
  armour(ctx,[[-13,-14],[13,-14],[18,-2],[13,19],[-13,19],[-18,-2]],hull);
  armour(ctx,[[-12,-9],[12,-9],[9,7],[0,12],[-9,7]],carbon);
  panel(ctx,[[-7,-5],[7,-5],[4,4],[0,8],[-4,4]],glass,'#b0f5ff');
  rib(ctx,-10,13,20,'#d8f4fa80');bolt(ctx,-11,4);bolt(ctx,11,4);
  // Angular titanium helmet, no cartoon facial features.
  armour(ctx,[[-13,-15],[-15,-26],[-8,-35],[8,-35],[15,-26],[13,-15],[6,-10],[-6,-10]],hull);
  armour(ctx,[[-11,-26],[11,-26],[9,-17],[0,-15],[-9,-17]],carbon);
  panel(ctx,[[-10,-24],[10,-24],[8,-20],[-8,-20]],glass,'#8fdef0',.75);
  light(ctx,0,-22,17,'#35d7ff54');bolt(ctx,-13,-25);bolt(ctx,13,-25);
  if(state.shield>0||state.invulnerable>0){
    ctx.strokeStyle=state.shield>0?'#82e7ffc0':'#e9d08388';ctx.lineWidth=2;
    ctx.beginPath();ctx.ellipse(0,1,36,43,0,0,Math.PI*2);ctx.stroke();
  }
  ctx.fillStyle='#e8f9ff';ctx.font='600 10px system-ui';ctx.textAlign='center';ctx.textBaseline='top';
  ctx.shadowColor='#000';ctx.shadowBlur=4;ctx.fillText(name,0,39);ctx.restore();
}
export function drawDrone(ctx,enemy,time){
  const r=enemy.radius,wobble=Math.sin(time*5+enemy.phase)*1.8;
  ctx.save();ctx.translate(enemy.x,enemy.y+wobble);ctx.scale(r/19,r/19);
  const glow=enemy.type==='bat'?'#fa926779':enemy.type==='glitch'?'#d47bff99':'#fae27e77',accent=enemy.type==='bat'?'#ff9965':enemy.type==='glitch'?'#dd85ff':'#efd377';
  const hull=linear(ctx,-27,-17,23,21,[[0,'#b6bdc4'],[.27,'#626b80'],[.48,'#202936'],[.63,'#959da5'],[1,'#343242']]);
  const carbon=linear(ctx,-12,-17,8,17,[[0,'#485365'],[.5,'#111a29'],[1,'#292a3d']]);
  light(ctx,0,8,37,glow);
  for(const direction of [-1,1]){
    ctx.save();ctx.scale(direction,1);
    const wing=enemy.type==='bat'?[[5,-10],[21,-18],[29,-9],[21,2],[12,12],[4,6]]:enemy.type==='fuzz'?[[5,-10],[16,-15],[24,-4],[24,11],[13,17],[5,9]]:[[4,-12],[17,-21],[26,-15],[22,1],[28,9],[11,16],[4,7]];
    armour(ctx,wing,hull);armour(ctx,[[8,-5],[19,-8],[23,-1],[19,6],[12,8]],carbon);
    panel(ctx,[[11,-4],[20,-6],[19,-2],[12,0]],accent,'#342b35',.5);
    bolt(ctx,22,-9);bolt(ctx,16,12);
    panel(ctx,[[10,11],[15,11],[16,22],[11,20]],linear(ctx,0,10,0,22,[[0,'#fff5d8'],[.5,glow],[1,'#00000000']]),null);
    ctx.restore();
  }
  armour(ctx,[[-11,-10],[0,-18],[11,-10],[15,3],[8,14],[-8,14],[-15,3]],hull);
  armour(ctx,[[-9,-9],[9,-9],[10,1],[0,9],[-10,1]],carbon);
  panel(ctx,[[-6,-5],[6,-5],[5,0],[0,5],[-5,0]],accent,'#fff4e2',.65);
  light(ctx,0,0,12,glow);
  if(enemy.maxHp>1){ctx.fillStyle='#101824';ctx.fillRect(-13,-26,26,3);ctx.fillStyle=accent;ctx.fillRect(-13,-26,26*clamp(enemy.hp/enemy.maxHp,0,1),3);}
  ctx.restore();
}
export function drawCapitalShip(ctx,boss,time){
  if(!boss)return;
  ctx.save();ctx.translate(boss.x,boss.y+Math.sin(time*2.4)*4);
  const scale=clamp(ctx.canvas.clientWidth/390,.78,1.14);ctx.scale(scale,scale);
  const hull=linear(ctx,-80,-40,64,55,[[0,'#c7bdc3'],[.20,'#7e5465'],[.38,'#392e42'],[.55,'#a18a93'],[.73,'#593748'],[1,'#251e32']]);
  const darkPanel=linear(ctx,-30,-45,20,45,[[0,'#78606a'],[.45,'#211d2c'],[1,'#3b283b']]);
  light(ctx,0,2,114,'#d34f7470');
  for(const direction of [-1,1]){
    ctx.save();ctx.scale(direction,1);
    armour(ctx,[[12,-31],[37,-55],[64,-47],[102,-15],[69,-2],[57,24],[33,40],[12,25]],hull);
    armour(ctx,[[32,-35],[57,-36],[79,-17],[57,-9],[44,21],[25,27]],darkPanel);
    armour(ctx,[[38,-17],[63,-20],[69,-13],[52,1],[44,9]],hull);
    panel(ctx,[[43,-11],[59,-13],[49,3],[42,5]],'#f0848b','#d8c2bb',1);
    armour(ctx,[[50,9],[69,9],[66,29],[57,34],[45,26]],darkPanel);
    panel(ctx,[[53,28],[64,26],[68,49],[58,55],[50,43]],linear(ctx,0,29,0,55,[[0,'#ffedbc'],[.5,'#f05b6c9c'],[1,'#dc397900']]),null);
    for(let i=0;i<5;i++)bolt(ctx,33+i*8,-32+i*3);
    ctx.restore();
  }
  armour(ctx,[[-26,-40],[0,-57],[26,-40],[36,-8],[27,30],[0,47],[-27,30],[-36,-8]],hull);
  armour(ctx,[[-19,-32],[0,-41],[19,-32],[18,-5],[0,8],[-18,-5]],darkPanel);
  panel(ctx,[[-13,-27],[13,-27],[11,-15],[0,-7],[-11,-15]],radial(ctx,0,-19,20,[[0,'#fff0cc'],[.5,'#fb8b80'],[1,'#9b2044']]),'#f2b6a1',1.7);
  light(ctx,0,-19,35,'#ff6c7457');
  armour(ctx,[[-17,9],[0,19],[17,9],[13,30],[0,39],[-13,30]],darkPanel);
  ctx.fillStyle='#e3ab94';for(let i=0;i<5;i++)ctx.fillRect(-11+i*5,22,3,8);
  ctx.restore();
}
