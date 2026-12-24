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
function rng(seed){
  let value=seed>>>0;
  return ()=>{value=(Math.imul(value,1664525)+1013904223)>>>0;return value/4294967296;};
}
function galaxy(ctx,x,y,r,tilt,seed,palette){
  const rand=rng(seed);
  ctx.save();ctx.translate(x,y);ctx.rotate(tilt);ctx.scale(1,.43);
  light(ctx,0,0,r*1.3,palette[0]+'20');
  light(ctx,0,0,r*.52,palette[1]+'45');
  // Individually placed stars form two spiral arms and interlocking dust lanes.
  for(let arm=0;arm<2;arm++){
    for(let i=0;i<350;i++){
      const p=i/350,dist=(.13+.84*p)*r,angle=arm*Math.PI+p*5.0;
      const spread=(.03+.10*p)*r;
      const sx=Math.cos(angle)*dist+(rand()-.5)*spread,sy=Math.sin(angle)*dist+(rand()-.5)*spread;
      const radius=.28+rand()*(p<.5?1.10:.65);
      ctx.globalAlpha=(.10+.59*rand())*(1-p*.66);
      ellipse(ctx,sx,sy,radius,radius,rand()>.65?'#f2f5ff':palette[rand()>.55?0:1]);
    }
  }
  ctx.globalAlpha=1;
  light(ctx,0,0,r*.21,'#adc4ff5c');
  light(ctx,0,0,r*.11,'#eaf3ff8c');
  ellipse(ctx,0,0,Math.max(2,r*.018),Math.max(2,r*.018),'#fff5dc');
  ctx.restore();
}
function renderBackground(ctx,w,h){
  const rand=rng(43327);
  ctx.fillStyle=linear(ctx,0,0,w,h,[[0,'#030612'],[.29,'#0a1330'],[.57,'#07172b'],[.82,'#0c1023'],[1,'#030711']]);
  ctx.fillRect(0,0,w,h);
  // Large, subtle nebula clouds: the middle remains dark enough for all shots,
  // enemy silhouettes, and pickup indicators to read on small phone screens.
  for(let i=0;i<30;i++){
    const p=i/29,x=w*(.11+.66*p)+Math.sin(i*1.2)*w*.17,y=h*(.02+.86*p)+(rand()-.5)*h*.13;
    const r=w*(.18+rand()*.36),color=i%3===0?'#5147a227':i%3===1?'#27628e24':'#733b9e17';
    light(ctx,x,y,r,color);
  }
  for(let i=0;i<240;i++){
    const x=rand()*w,y=rand()*h,r=.26+rand()*.69;
    ctx.globalAlpha=.13+rand()*.49;
    ellipse(ctx,x,y,r,r,i%7===0?'#d8c4ff':i%9===0?'#f5d9b4':'#c9e8ff');
  }
  ctx.globalAlpha=1;
  galaxy(ctx,w*.22,h*.22,Math.min(w*.34,h*.17),-.58,77,['#7475e5','#b77bbb']);
  galaxy(ctx,w*.85,h*.63,Math.min(w*.30,h*.14),.35,619,['#38a5c7','#b1c5ff']);
  // A distant planetary limb and subtle orbital defense horizon retain the
  // previous game's defended world below the player's actual play area.
  const px=w*.50,py=h*1.19,pr=Math.max(w*.84,h*.26);
  light(ctx,px,py-pr*.82,pr*.72,'#347abe34');
  ellipse(ctx,px,py,pr,pr,radial(ctx,px-pr*.24,py-pr*.70,pr*2,[[0,'#284961'],[.45,'#142b49'],[.78,'#0a172b'],[1,'#030710']]));
  ctx.save();ctx.beginPath();ctx.ellipse(px,py,pr,pr,0,0,Math.PI*2);ctx.clip();
  for(let i=0;i<7;i++){
    ctx.strokeStyle=i%2?'#8db8dc12':'#06152e63';ctx.lineWidth=4+i%3;
    ctx.beginPath();ctx.ellipse(px,py+(i-3)*pr*.14,pr*.95,pr*.24,-.16,0,Math.PI*2);ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle='#83c7f636';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,h-42);ctx.lineTo(w,h-42);ctx.stroke();
  for(let i=0;i<13;i++){ctx.fillStyle='#77c8e754';ctx.fillRect(w*i/13+2,h-42.5,4,1.5);}
  // A few larger starlights have miniature diffraction spikes, not distracting
  // full-screen flashes. Each position is stable across frames and restarts.
  for(let i=0;i<9;i++){
    const x=(i*137.3+53)%w,y=(i*81.8+85)%h;
    light(ctx,x,y,6.5,'#b5d9ff30');ellipse(ctx,x,y,1.15,1.15,'#e4f4ff');
    ctx.strokeStyle='#b5d9ff44';ctx.lineWidth=.6;
    ctx.beginPath();ctx.moveTo(x-4,y);ctx.lineTo(x+4,y);ctx.moveTo(x,y-4);ctx.lineTo(x,y+4);ctx.stroke();
  }
}
export function drawCitadel(ctx,w,h,time){
  const pixelScale=ctx.canvas.width/Math.max(w,1);
  let cache=backgroundCache.get(ctx);
  if(!cache||cache.w!==w||cache.h!==h||cache.pixelScale!==pixelScale){
    const surface=ctx.canvas.ownerDocument?.createElement('canvas');
    if(!surface)renderBackground(ctx,w,h);
    else{
      surface.width=Math.round(w*pixelScale);surface.height=Math.round(h*pixelScale);
      const g=surface.getContext('2d');g.scale(pixelScale,pixelScale);renderBackground(g,w,h);
      cache={w,h,pixelScale,surface};backgroundCache.set(ctx,cache);
    }
  }
  if(cache?.surface)ctx.drawImage(cache.surface,0,0,w,h);
  // Two slow parallax star layers, well behind the collidable asteroid field.
  for(let i=0;i<45;i++){
    const x=(i*107.71+13)%w,y=(i*83.51+29+time*(i%4===0?17:6))%h;
    ctx.globalAlpha=.18+.32*(.5+.5*Math.sin(time*1.6+i));
    const r=i%8===0?1.35:.7;
    ellipse(ctx,x,y,r,r,i%5===0?'#d0c5ff':'#c5edff');
    if(i%8===0){ctx.strokeStyle='#b5d9ff35';ctx.lineWidth=.8;ctx.beginPath();ctx.moveTo(x,y-6);ctx.lineTo(x,y-1);ctx.stroke();}
  }
  ctx.globalAlpha=1;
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

// Distinct irregular, beveled asteroids are real collidable arcade objects.
// Outline, facets, and crater marks rotate with each asteroid.
const rockOutlines=[
 [[-.96,-.22],[-.62,-.79],[.02,-1.02],[.66,-.70],[.99,-.04],[.77,.61],[.27,.96],[-.43,.80],[-.93,.43]],
 [[-.95,-.57],[-.28,-.95],[.40,-.83],[.92,-.30],[.83,.36],[.34,1.01],[-.27,.78],[-.88,.39]],
 [[-.91,-.05],[-.55,-.94],[.16,-.82],[.82,-.62],[1.02,.21],[.48,.89],[-.13,.98],[-.78,.56]],
 [[-.99,-.18],[-.75,-.69],[-.13,-.97],[.52,-.76],[.88,-.25],[.75,.60],[.20,.96],[-.56,.91],[-.92,.32]]
];
export function drawAsteroid(ctx,rock){
  const r=rock.radius,points=rockOutlines[rock.kind%rockOutlines.length].map(([x,y])=>[x*r,y*r]);
  ctx.save();ctx.translate(rock.x,rock.y);ctx.rotate(rock.angle);
  const tint=rock.kind%2===0?'#485b70':'#645267',edge=rock.kind%2===0?'#aab6c9':'#c2a6af';
  light(ctx,0,0,r*1.35,'#b3abc217');
  const metal=linear(ctx,-r,-r,r,r,[[0,edge],[.22,tint],[.48,'#394153'],[.78,'#202735'],[1,'#101723']]);
  panel(ctx,points,metal,'#c0ccdd8a',1);
  ctx.save();path(ctx,points);ctx.clip();
  for(let i=0;i<points.length;i++){
    const current=points[i],next=points[(i+1)%points.length],center=[Math.sin(i*2+rock.kind)*r*.22,Math.cos(i*1.4)*r*.29];
    panel(ctx,[current,next,center],i%3===0?'#d0c5ce24':i%3===1?'#070c164d':'#6f7c902d',null);
  }
  // Machined-looking geological fracture seams and craters on the lit edge.
  for(const [x,y,rx,ry] of [[-.28,-.24,.29,.17],[.34,.25,.20,.14],[-.15,.47,.14,.09]]){
    ellipse(ctx,x*r,y*r,rx*r,ry*r,'#11192383');
    ellipse(ctx,(x-.045)*r,(y-.045)*r,rx*r*.80,ry*r*.76,'#7883983d');
    ctx.strokeStyle='#b8c3d145';ctx.lineWidth=.8;ctx.beginPath();ctx.ellipse(x*r,y*r,rx*r,ry*r,0,Math.PI,Math.PI*1.9);ctx.stroke();
  }
  ctx.strokeStyle='#1b23357c';ctx.lineWidth=1;
  ctx.beginPath();ctx.moveTo(-r*.82,r*.12);ctx.lineTo(-r*.24,r*.04);ctx.lineTo(r*.15,r*.23);ctx.lineTo(r*.67,-r*.07);ctx.stroke();
  ctx.restore();ctx.restore();
  if(rock.maxHp>1){
    const bar=r*1.3;ctx.fillStyle='#0d1420';ctx.fillRect(rock.x-bar/2,rock.y-r-6,bar,2.5);
    ctx.fillStyle='#e6bea2';ctx.fillRect(rock.x-bar/2,rock.y-r-6,bar*clamp(rock.hp/rock.maxHp,0,1),2.5);
  }
}
const blastPalettes={
  enemy:{hot:'#fff8c4',warm:'#ffc34e',outer:'#ff6144'},
  rock:{hot:'#f9efe3',warm:'#d6bd9c',outer:'#7e8fa2'},
  impact:{hot:'#ffffff',warm:'#a2dfff',outer:'#42b7ff'},
  boss:{hot:'#fff7d0',warm:'#ffb14d',outer:'#ff385e'},
  player:{hot:'#fff8d8',warm:'#ffb54f',outer:'#ff5269'}
};
export function drawBlast(ctx,blast){
  const p=clamp(1-blast.life/blast.max,0,1),fade=1-p,palette=blastPalettes[blast.kind]||blastPalettes.enemy;
  const r=blast.radius*(.16+p*.84);
  ctx.save();ctx.translate(blast.x,blast.y);
  // Smoke lobes expand and become translucent before the hot core disappears.
  if(blast.kind!=='impact'){
    for(let i=0;i<7;i++){
      const angle=i*Math.PI*2/7+blast.seed,dist=r*(.39+.12*Math.sin(i*2));
      ctx.globalAlpha=fade*.25;
      light(ctx,Math.cos(angle)*dist,Math.sin(angle)*dist,r*.45,'#4b354d9a');
    }
  }
  ctx.globalAlpha=Math.min(1,fade*1.65);
  light(ctx,0,0,r*.90,palette.outer+'82');
  const core=radial(ctx,0,0,Math.max(1,r*.70),[[0,palette.hot],[.22,palette.warm],[.54,palette.outer+'b0'],[1,palette.outer+'00']]);
  ctx.fillStyle=core;ctx.beginPath();ctx.arc(0,0,r*.67,0,Math.PI*2);ctx.fill();
  ctx.globalAlpha=fade*.85;
  ctx.strokeStyle=palette.warm;ctx.lineWidth=Math.max(.7,3.8*fade);
  ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.stroke();
  if(blast.kind==='player'||blast.kind==='boss'){
    ctx.globalAlpha=fade*.48;ctx.strokeStyle=palette.outer;ctx.lineWidth=2;
    ctx.beginPath();ctx.arc(0,0,r*1.23,0,Math.PI*2);ctx.stroke();
  }
  ctx.restore();
}
export function drawDebris(ctx,p){
  const fade=clamp(p.life/p.max,0,1);ctx.save();ctx.translate(p.x,p.y);ctx.globalAlpha=fade;
  ctx.fillStyle=p.color;ctx.strokeStyle=p.color;
  if(p.shard){
    ctx.rotate(p.angle);ctx.shadowBlur=0;
    panel(ctx,[[-p.size*.7,-p.size*.35],[p.size*.9,-p.size*.17],[p.size*.24,p.size*.64]],p.color,null);
  }else{
    ctx.shadowColor=p.color;ctx.shadowBlur=5;ctx.beginPath();ctx.arc(0,0,Math.max(.4,p.size*fade),0,Math.PI*2);ctx.fill();
  }
  ctx.restore();
}
export function drawBossWarning(ctx,boss,width){
  if(!boss)return;
  const d=bossDimensions(width),y=boss.y+28;
  if(boss.warning){
    ctx.save();ctx.strokeStyle=boss.phase===3?'#ff506d9d':'#ffae60a0';ctx.lineWidth=1.6;
    ctx.setLineDash([6,8]);ctx.lineDashOffset=-boss.warning.remaining*32;
    for(const angle of boss.warning.angles){
      ctx.beginPath();ctx.moveTo(boss.x,y);
      ctx.lineTo(boss.x+Math.sin(angle)*118,y+Math.cos(angle)*118);ctx.stroke();
    }
    ctx.restore();
    light(ctx,boss.x,y,17,'#ff7666a3');
  }
  if(boss.shieldFor>0){
    ctx.save();ctx.strokeStyle='#87caffba';ctx.lineWidth=2;
    ctx.setLineDash([10,5]);ctx.lineDashOffset=boss.shieldFor*28;
    ctx.beginPath();ctx.ellipse(boss.x,boss.y,d.width*.53,d.height*.58,0,0,Math.PI*2);ctx.stroke();ctx.restore();
  }
}
