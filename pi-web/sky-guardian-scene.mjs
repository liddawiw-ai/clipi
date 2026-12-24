import {GUARDIAN_SPRITES} from './sky-guardian-sprites.mjs';
import {guardianAircraftById} from './sky-guardian-catalog.mjs';
import {bossDimensions} from './sky-guardian-rules.mjs';
// Original hardware-inspired sci-fi arcade artwork. Canvas-native gradients keep
// the game lightweight and sharp on phones without downloading external sprites.
const backgroundCache=new WeakMap();
const sprites=new Map();
function spriteFor(kind){
  if(typeof Image==='undefined'||!GUARDIAN_SPRITES[kind])return null;
  if(!sprites.has(kind)){
    const img=new Image();img.decoding='async';img.src=GUARDIAN_SPRITES[kind];sprites.set(kind,img);
  }
  const img=sprites.get(kind);
  return img.complete&&img.naturalWidth>0?img:null;
}
export function preloadGuardianSprites(){
  for(const kind of Object.keys(GUARDIAN_SPRITES))spriteFor(kind);
}
function drawSprite(ctx,kind,width){
  const img=spriteFor(kind);
  if(!img)return false;
  const height=width*img.naturalHeight/img.naturalWidth;
  ctx.drawImage(img,-width/2,-height/2,width,height);
  return true;
}
function droneHealth(ctx,enemy,accent){
  if(enemy.maxHp>1){
    ctx.fillStyle='#101824';ctx.fillRect(-13,-27,26,4);ctx.fillStyle=accent;
    ctx.fillRect(-13,-27,26*clamp(enemy.hp/enemy.maxHp,0,1),4);
  }
}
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
  const aircraft=guardianAircraftById(state.aircraft);
  ctx.save();ctx.translate(state.player.x,state.player.y+Math.sin(time*8)*1.4);
  const {color,core}=aircraft,flare=28+Math.sin(time*22)*7;
  light(ctx,0,29,37,color+'52');
  for(const x of [-9,9]){
    const plume=linear(ctx,x,24,x,24+flare,[[0,core],[.20,color],[.52,color+'88'],[1,color+'00']]);
    ctx.fillStyle=plume;ctx.beginPath();ctx.moveTo(x-5,24);ctx.quadraticCurveTo(x-4,42,x,24+flare);
    ctx.quadraticCurveTo(x+3,40,x+5,24);ctx.closePath();ctx.fill();
  }
  if(!drawSprite(ctx,aircraft.art,96)){
    // Safe artwork fallback while the small local aircraft image decodes.
    const hull=linear(ctx,-45,-34,38,34,[[0,'#e1f1f5'],[.35,'#637e91'],[.6,'#243c50'],[1,'#152330']]);
    panel(ctx,[[0,-38],[9,-12],[43,20],[17,18],[9,32],[-9,32],[-17,18],[-43,20],[-9,-12]],hull,'#bbdbe6',1);
    panel(ctx,[[0,-24],[6,-4],[5,12],[-5,12],[-6,-4]],'#0f283d',color,1);
    panel(ctx,[[-10,-3],[-30,15],[-18,12]],color+'8c','#375961');
    panel(ctx,[[10,-3],[30,15],[18,12]],color+'8c','#375961');
  }
  if(state.shield>0||state.invulnerable>0){
    ctx.strokeStyle=state.shield>0?'#82e7ffc0':'#e9d08388';ctx.lineWidth=2;
    ctx.beginPath();ctx.ellipse(0,0,49,44,0,0,Math.PI*2);ctx.stroke();
  }
  ctx.fillStyle='#e8f9ff';ctx.font='600 10px system-ui';ctx.textAlign='center';ctx.textBaseline='top';
  ctx.shadowColor='#000';ctx.shadowBlur=4;ctx.fillText(name,0,42);ctx.restore();
}
export function drawDrone(ctx,enemy,time){
  const r=enemy.radius,wobble=Math.sin(time*5+enemy.phase)*1.8;
  ctx.save();ctx.translate(enemy.x,enemy.y+wobble);ctx.scale(r/19,r/19);
  const glow=enemy.type==='bat'?'#fa926779':enemy.type==='glitch'?'#d47bff99':'#fae27e77',accent=enemy.type==='bat'?'#ff9965':enemy.type==='glitch'?'#dd85ff':'#efd377';
  const hull=linear(ctx,-27,-17,23,21,[[0,'#b6bdc4'],[.27,'#626b80'],[.48,'#202936'],[.63,'#959da5'],[1,'#343242']]);
  const carbon=linear(ctx,-12,-17,8,17,[[0,'#485365'],[.5,'#111a29'],[1,'#292a3d']]);
  light(ctx,0,-4,38,glow);
  // Authentic beveled, lit geometry is used once the local transparent sprite is
  // decoded. The original vector drone remains a safe immediate fallback.
  if(drawSprite(ctx,enemy.type,61)){
    droneHealth(ctx,enemy,accent);ctx.restore();return;
  }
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
  droneHealth(ctx,enemy,accent);
  ctx.restore();
}
export function drawCapitalShip(ctx,boss,time){
  if(!boss)return;
  ctx.save();ctx.translate(boss.x,boss.y+Math.sin(time*2.4)*4);
  const sceneWidth=ctx.canvas.clientWidth||ctx.canvas.width/Math.max(1,ctx.getTransform().a);
  const target=bossDimensions(sceneWidth).width;
  const hull=linear(ctx,-80,-40,64,55,[[0,'#c7bdc3'],[.20,'#7e5465'],[.38,'#392e42'],[.55,'#a18a93'],[.73,'#593748'],[1,'#251e32']]);
  const darkPanel=linear(ctx,-30,-45,20,45,[[0,'#78606a'],[.45,'#211d2c'],[1,'#3b283b']]);
  light(ctx,0,2,114,'#d34f7470');
  if(drawSprite(ctx,'boss',target)){ctx.restore();return;}
  ctx.scale(target/208,target/208);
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

// Bright jade bolts are never confused with the warm hostile orbs. The dual
// outline and white core preserve contrast on very bright mobile displays.
export function drawArcadeBolt(ctx,shot,aircraft=guardianAircraftById()){
  ctx.save();ctx.translate(shot.x,shot.y);
  ctx.rotate(Math.atan2(shot.vx,-shot.vy));
  const gradient=linear(ctx,0,16,0,-13,[[0,aircraft.color+'00'],[.38,aircraft.color],[.82,aircraft.core],[1,'#ffffff']]);
  ctx.strokeStyle=gradient;ctx.lineWidth=5;ctx.lineCap='round';
  ctx.shadowColor=aircraft.color;ctx.shadowBlur=11;ctx.beginPath();ctx.moveTo(0,15);ctx.lineTo(0,-10);ctx.stroke();
  ctx.shadowBlur=0;ctx.strokeStyle=aircraft.core;ctx.lineWidth=2.1;ctx.beginPath();ctx.moveTo(0,-3);ctx.lineTo(0,-11);ctx.stroke();ctx.restore();
}
export function drawHostileOrb(ctx,shot){
  ctx.save();ctx.translate(shot.x,shot.y);
  light(ctx,0,0,12,'#ff4d407b');ellipse(ctx,0,0,6.7,6.7,'#661823');
  ellipse(ctx,0,0,5.1,5.1,radial(ctx,-1.6,-1.6,7,[[0,'#fff4d9'],[.34,'#ffb075'],[.68,'#ff624b'],[1,'#9e213e']]));
  ctx.restore();
}
const cells={
  heart:{color:'#ff8898',shape:'heart'},shield:{color:'#55dcff',shape:'shield'},
  power:{color:'#ffcf6e',shape:'power'},speed:{color:'#e3efff',shape:'speed'},
  spread:{color:'#f9a356',shape:'spread'},magnet:{color:'#f4a3e0',shape:'magnet'},
  slow:{color:'#9faeff',shape:'slow'},pulse:{color:'#63ffe7',shape:'pulse'}
};
function cellIcon(ctx,kind,color){
  ctx.fillStyle=color;ctx.strokeStyle=color;ctx.lineWidth=2;ctx.lineJoin='round';ctx.lineCap='round';
  switch(kind){
    case 'heart':
      ctx.beginPath();ctx.moveTo(0,7);ctx.bezierCurveTo(-13,-1,-8,-9,0,-4);ctx.bezierCurveTo(8,-9,13,-1,0,7);ctx.fill();break;
    case 'shield':
      path(ctx,[[-7,-6],[0,-9],[7,-6],[6,1],[0,8],[-6,1]]);ctx.stroke();ctx.beginPath();ctx.moveTo(-3,0);ctx.lineTo(0,3);ctx.lineTo(3,-2);ctx.stroke();break;
    case 'power':
      path(ctx,[[2,-9],[-6,1],[-1,1],[-3,9],[7,-2],[1,-2]]);ctx.fill();break;
    case 'speed':
      for(const x of [-4,3]){ctx.beginPath();ctx.moveTo(x-3,-6);ctx.lineTo(x+3,0);ctx.lineTo(x-3,6);ctx.stroke();}break;
    case 'spread':
      ctx.beginPath();ctx.moveTo(0,8);ctx.lineTo(0,-8);ctx.moveTo(0,7);ctx.lineTo(-7,-5);ctx.moveTo(0,7);ctx.lineTo(7,-5);ctx.stroke();
      for(const x of [-7,0,7])ellipse(ctx,x,x===0?-8:-5,2.2,2.2,color);break;
    case 'magnet':
      ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(-6,6);ctx.lineTo(-6,-1);ctx.arc(0,-1,6,Math.PI,0);ctx.lineTo(6,6);ctx.stroke();
      ctx.strokeStyle='#fff0fc';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-6,4);ctx.lineTo(-6,7);ctx.moveTo(6,4);ctx.lineTo(6,7);ctx.stroke();break;
    case 'pulse':
      ctx.beginPath();ctx.arc(0,0,7.2,0,Math.PI*2);ctx.stroke();
      ctx.beginPath();ctx.arc(0,0,3.3,0,Math.PI*2);ctx.stroke();
      ctx.beginPath();ctx.moveTo(-10,0);ctx.lineTo(-7,0);ctx.moveTo(7,0);ctx.lineTo(10,0);ctx.moveTo(0,-10);ctx.lineTo(0,-7);ctx.moveTo(0,7);ctx.lineTo(0,10);ctx.stroke();break;
    case 'slow':
      ctx.lineWidth=1.8;ctx.beginPath();ctx.arc(0,0,7.4,0,Math.PI*2);ctx.stroke();
      ctx.beginPath();ctx.moveTo(0,-5);ctx.lineTo(0,0);ctx.lineTo(4,2);ctx.stroke();
      break;
  }
}
export function drawPowerCell(ctx,drop,time){
  const kind=drop.kind,design=cells[kind]||cells.power;
  ctx.save();ctx.translate(drop.x,drop.y+Math.sin(time*5+drop.x*.04)*1.5);
  light(ctx,0,0,26,design.color+'70');
  // Beveled octagonal capsule, legible fixed symbol, rotating orbital dashes.
  panel(ctx,[[-9,-15],[9,-15],[15,-9],[15,9],[9,15],[-9,15],[-15,9],[-15,-9]],linear(ctx,-13,-14,13,14,[[0,'#e5edf1'],[.22,'#53667b'],[.43,'#192d43'],[.70,'#728292'],[1,'#0c1421']]),'#122134',1);
  panel(ctx,[[-8,-12],[8,-12],[12,-8],[12,8],[8,12],[-8,12],[-12,8],[-12,-8]],'#0c1a2d',design.color,1.1);
  ctx.save();ctx.rotate(time*1.4);ctx.strokeStyle=design.color;ctx.lineWidth=1;ctx.setLineDash([8,9]);ctx.beginPath();ctx.arc(0,0,18.3,0,Math.PI*2);ctx.stroke();ctx.restore();
  cellIcon(ctx,design.shape,design.color);
  ctx.restore();
}
export function drawAidField(ctx,state,width,height,time){
  const {player,aids}=state;
  if(state.pulse>0){
    const amount=1-state.pulse/.75;
    ctx.save();ctx.strokeStyle='#6fffe8'+Math.round((1-amount)*235).toString(16).padStart(2,'0');
    ctx.lineWidth=4*(1-amount)+1;ctx.beginPath();ctx.arc(player.x,player.y,28+amount*132,0,Math.PI*2);ctx.stroke();ctx.restore();
  }
  if(aids?.slow>0){
    const g=radial(ctx,width*.5,height*.52,Math.max(width,height)*.57,[[0,'#7890ff00'],[.78,'#849cff0c'],[1,'#9ca4ff38']]);
    ctx.fillStyle=g;ctx.fillRect(0,0,width,height);
    ctx.save();ctx.strokeStyle='#a4bcff55';ctx.lineWidth=2;ctx.setLineDash([14,18]);ctx.lineDashOffset=-time*22;
    ctx.strokeRect(5,5,width-10,height-10);ctx.restore();
  }
  if(aids?.magnet>0){
    ctx.save();ctx.translate(player.x,player.y);ctx.strokeStyle='#f5a8df52';ctx.lineWidth=1.6;
    ctx.setLineDash([6,10]);ctx.lineDashOffset=time*28;
    ctx.beginPath();ctx.arc(0,0,150,0,Math.PI*2);ctx.stroke();
    ctx.strokeStyle='#f7b0e3a0';ctx.beginPath();ctx.arc(0,0,43+Math.sin(time*4)*3,0,Math.PI*2);ctx.stroke();
    ctx.restore();
  }
}
