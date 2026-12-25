// Original Clipi illustration, rendered once for terrain and procedurally
// animated for human characters. No game textures, music or borrowed artwork.
const SKIN=['#d7a578','#946245','#f1c29b','#b7815c'],HAIR=['#342923','#241f20','#6b4632','#322b26'];
const TAU=Math.PI*2,ellipse=(c,x,y,rx,ry,fill)=>{c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fillStyle=fill;c.fill();};
const line=(c,a,b,width,color)=>{c.beginPath();c.moveTo(...a);c.lineTo(...b);c.lineWidth=width;c.lineCap='round';c.strokeStyle=color;c.stroke();};
const polygon=(c,pts,fill,stroke=null,width=1)=>{c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke();}};
const rr=(c,x,y,w,h,r,fill)=>{c.beginPath();if(c.roundRect)c.roundRect(x,y,w,h,r);else c.rect(x,y,w,h);c.fillStyle=fill;c.fill();};
const mix=(a,b,t)=>a+(b-a)*t;
function coast(c,cx,cy,rx,ry){
  c.beginPath();for(let i=0;i<=100;i++){const a=i/100*TAU,k=1+.008*Math.cos(a*13)+.007*Math.sin(a*6);let x=cx+Math.cos(a)*rx*k,y=cy+Math.sin(a)*ry*k;i?c.lineTo(x,y):c.moveTo(x,y);}c.closePath();
}
export function makeTerrain(map){
  const canvas=document.createElement('canvas');canvas.width=map.w;canvas.height=map.h;const c=canvas.getContext('2d'),cx=map.w/2,cy=map.h/2;
  const ocean=c.createLinearGradient(0,0,map.w,map.h);ocean.addColorStop(0,'#123c4d');ocean.addColorStop(.55,'#246b75');ocean.addColorStop(1,'#123847');c.fillStyle=ocean;c.fillRect(0,0,map.w,map.h);
  for(let y=15;y<map.h;y+=42)for(let x=(y%90);x<map.w;x+=58){c.strokeStyle='rgba(135,221,211,.12)';c.lineWidth=1.4;c.beginPath();c.moveTo(x-8,y);c.quadraticCurveTo(x,y-4,x+14,y);c.stroke();}
  for(const [rx,ry,fill] of [[739,550,'#39868a'],[722,536,'#65b4ab'],[704,521,'#b1d4b4'],[692,516,'#d7c48e'],[669,493,'#78905c'],[656,481,'#4e7450']]){
    coast(c,cx,cy,rx,ry);c.fillStyle=fill;c.fill();
  }
  c.save();coast(c,cx,cy,656,481);c.clip();const grass=c.createRadialGradient(cx,cy,120,cx,cy,670);grass.addColorStop(0,'#718d57');grass.addColorStop(.64,'#547b50');grass.addColorStop(1,'#426b49');c.fillStyle=grass;c.fillRect(0,0,map.w,map.h);
  // Draw paths in a second pass (explicit styling, no per-frame terrain).
  for(const route of [[[280,330],[510,445],[750,520],[1020,510],[1260,340]],[[410,800],[640,710],[750,520],[950,670],[1140,820]],[[450,225],[570,380],[750,520],[840,770],[840,990]]]){
    c.beginPath();c.moveTo(...route[0]);for(let i=1;i<route.length-1;i++)c.quadraticCurveTo(...route[i],(route[i][0]+route[i+1][0])/2,(route[i][1]+route[i+1][1])/2);c.lineTo(...route.at(-1));c.lineCap='round';c.lineJoin='round';c.lineWidth=30;c.strokeStyle='#566548';c.stroke();c.lineWidth=24;c.strokeStyle='#ac9b6e';c.stroke();c.lineWidth=16;c.strokeStyle='#bead7e';c.stroke();
  }
  for(const dec of map.decorations){const {x,y,size,kind}=dec;if(kind===0){ellipse(c,x,y,size*2,size,'rgba(39,91,52,.31)');line(c,[x,y],[x-2,y-4],1,'#a7ba70');line(c,[x,y],[x+3,y-5],1,'#93a965');}
    else if(kind===1){ellipse(c,x,y,size,size*.6,'#9caa76');ellipse(c,x+2,y-1,1.3,1.3,'#cbcd9a');}
    else{ellipse(c,x,y,size*2.5,size*1.4,'rgba(126,165,92,.26)');}}
  c.restore();
  const roofs=['#9e614b','#697e88','#b58e55'];
  for(const o of map.obstacles){
    const{x,y}=o;
    if(o.kind==='house'){
      const {w,h}=o,l=x-w/2,t=y-h/2,b=y+h/2;
      rr(c,l+8,t+12,w+10,h+9,4,'rgba(24,48,37,.42)');
      rr(c,l-10,t-10,w+20,h+20,8,'#9b946c');rr(c,l-3,t-3,w+6,h+6,3,'#e2cba2');rr(c,l,t+5,w,h,2,'#a79a7c');
      polygon(c,[[l-4,t-4],[x,t-12],[l+w+4,t-4],[l+w+4,b-10],[x,b-1],[l-4,b-10]],roofs[o.style],'#4c4440',2);
      polygon(c,[[l-4,t-4],[x,t-12],[x,b-1],[l-4,b-10]],'rgba(255,235,190,.22)');
      line(c,[x,t-12],[x,b-1],2,'#e3bd88');
      for(let j=0;j<5;j++){const yy=t+5+j*h/6;line(c,[l-1,yy],[x-1,yy-5],.9,'rgba(34,34,30,.22)');line(c,[x+2,yy-5],[l+w+1,yy],.9,'rgba(34,34,30,.22)');}
      rr(c,x+w*.23,t+h*.1,10,15,1,'#5f5448');rr(c,x+w*.23,t+h*.1,10,4,1,'#b9a990');
      rr(c,x-7,b-5,14,10,2,'#3e4742');rr(c,l+7,b-4,13,6,1,'#b1cacc');rr(c,l+w-19,b-4,13,6,1,'#b1cacc');
    }else if(o.kind==='tree'){
      const r=o.r;
      ellipse(c,x+r*.35,y+r*.4,r*1.12,r*.75,'rgba(30,49,39,.39)');
      line(c,[x,y+r*.38],[x,y-r*.68],8,'#6b4f39');
      ellipse(c,x,y,r+2,r,'#2b533b');
      for(const [dx,dy,k] of [[-.4,-.22,.69],[.36,-.27,.66],[-.21,.33,.68],[.35,.35,.57],[-.06,-.47,.62]]){
        ellipse(c,x+r*dx,y+r*dy,r*k,r*k*.84,o.style%2?'#4c7750':'#376c46');
        ellipse(c,x+r*(dx-.1),y+r*(dy-.15),r*k*.63,r*k*.5,o.style%2?'#739961':'#5f9257');
      }
    }else{
      const r=o.r;ellipse(c,x+6,y+8,r*.98,r*.65,'rgba(25,42,34,.43)');
      polygon(c,[[x-r,y+r*.2],[x-r*.73,y-r*.62],[x-r*.1,y-r],[x+r*.66,y-r*.53],[x+r,y+r*.24],[x+.37*r,y+r*.75],[x-.54*r,y+.73*r]],'#777f78','#474e4c',2);
      polygon(c,[[x-r*.73,y-r*.62],[x-r*.1,y-r],[x+r*.66,y-r*.53],[x+.1*r,y+.15*r],[x-r,y+r*.2]],'#b5b9a8');
      polygon(c,[[x+.1*r,y+.15*r],[x+r*.66,y-r*.53],[x+r,y+r*.24],[x+.37*r,y+r*.75]],'#5d6765');
    }
  }
  return canvas;
}
function joint(c,a,b,d,w,base,highlight){
  line(c,a,b,w+1.4,'#1f3130');line(c,b,d,w+1.4,'#1f3130');
  line(c,a,b,w,base);line(c,b,d,w,base);
  line(c,[a[0]-.8,a[1]],[b[0]-.8,b[1]],w*.24,highlight);
}
// Articulated 3/4 human sprite, standing proportions ~7 head lengths.
// Arm swing opposes leg phase, feet plant at stride extremes; movement and
// aim are independent so diagonal/sideways walking remains readable.
export function drawHuman(c,p,now,own=false){
  const x=p.x,y=p.y,moving=Math.hypot(p.vx||0,p.vy||0)>8,aim=p.aim||0,face=Math.cos(aim),look=Math.sin(aim);
  const phase=moving?(p.travel||0)*.087+now*.0015:0,step=moving?Math.sin(phase):0,op=-step;
  const lift=moving?Math.abs(Math.cos(phase))*1.8:0;
  const skin=SKIN[p.variant%4],hair=HAIR[p.variant%4],body=p.color||'#6bc3c8';
  const front=look>=-.32,side=Math.abs(face)>.76,mirror=face<0?-1:1;
  c.save();c.translate(x,y);ellipse(c,1,2,15,7,'rgba(15,33,29,.5)');
  if(!p.alive){c.rotate(.8);rr(c,-5,-8,10,17,4,'#56615c');c.restore();return;}
  if(own){c.strokeStyle='#96fff0';c.lineWidth=1.7;c.beginPath();c.ellipse(0,1,17,9,0,0,TAU);c.stroke();}
  c.translate(0,-lift);
  // Full-height human anatomy: longer legs, narrower natural torso,
  // smaller head and articulated shoulder/elbow/hip/knee joints (six-to-seven
  // head heights). Texture is drawn with flat light/shadow facets, so 20
  // avatars remain cheap even on a low-end phone.
  const hips=[[-5,-24],[5,-24]],stride=8.5;
  const feet=[[-5.5+(side?mirror*step*stride:step*1.5),1+(!side?step*5:0)], [5.5+(side?mirror*op*stride:op*1.5),1+(!side?op*5:0)]];
  for(let i=0;i<2;i++){
    const a=hips[i],b=feet[i],k=[mix(a[0],b[0],.48)+(side?mirror*2.8:0),mix(a[1],b[1],.46)];
    joint(c,a,k,b,5.4,'#344851','#697e81');
    // Trouser seam, knee fold and fitted boot; not a floating game token.
    line(c,[k[0]-1.3,k[1]-1],[k[0]+1.5,k[1]+.5],1.25,'#263941');
    ellipse(c,b[0]+(side?mirror*1.8:0),b[1],3.7,2.6,'#1b292e');line(c,[b[0]-2,b[1]-1],[b[0]+2,b[1]-1],1,'#788b8b');
    line(c,[b[0]-2.7,b[1]+1.2],[b[0]+2.7,b[1]+1.2],1,'#17252b');
  }
  // Natural shoulder slope, fitted fabric, side seams and utility pockets.
  polygon(c,[[-3,-44],[3,-44],[8.5,-42],[10,-36],[6.4,-24],[-6.4,-24],[-10,-36],[-8.5,-42]],body,'#25383b',1);
  polygon(c,[[-8.5,-42],[-3,-43],[-1,-26],[-6.4,-24],[-10,-36]],'rgba(255,255,255,.18)');
  polygon(c,[[3,-44],[8.5,-42],[10,-36],[6.4,-24],[1,-26]],'rgba(17,36,40,.32)');
  line(c,[-6,-36],[-5,-29],.8,'rgba(34,45,45,.46)');line(c,[6,-36],[5,-29],.8,'rgba(26,40,41,.6)');
  rr(c,-6.7,-25.7,13.4,3.1,1,'#2b3737');rr(c,-1.5,-25.7,3,2.7,1,'#bfaa82');
  const shoulders=[[-9,-40],[9,-40]];
  const hands=shoulders.map((s,i)=>{
    const swing=(i?step:op)*(p.weapon?2.3:6.5);let wrist=[s[0]+(side?mirror*swing:(i?1.8:-1.8)),-24+swing*.65];
    if(p.weapon&&((face>=0&&i===1)||(face<0&&i===0)||!side&&front)){
      wrist=[s[0]+face*10,-34+look*8];
    }
    const elbow=[mix(s[0],wrist[0],.56)+(i?1.5:-1.5),mix(s[1],wrist[1],.55)];
    joint(c,s,elbow,wrist,4.6,body,'rgba(255,255,255,.24)');
    line(c,[elbow[0]-.9,elbow[1]],[elbow[0]+1.2,elbow[1]+.8],1,'#4a5957');ellipse(c,wrist[0],wrist[1],2.25,2.9,skin);return wrist;
  });
  if(!front){
    rr(c,-6.4,-41,12.8,16.2,2.5,'#344949');rr(c,-4.4,-39,8.8,11,1.6,'#66786b');
    rr(c,-4.4,-31.5,8.8,3,1,'#485d53');line(c,[-4,-40],[4,-40],.9,'#9da99a');
  }else{
    // Cloth collar, zipper, chest seams and subdued straps.
    line(c,[-3.5,-43],[0,-39.5],1.1,'#e0e6cf');line(c,[3.5,-43],[0,-39.5],1.1,'#e0e6cf');
    line(c,[0,-39.5],[0,-26.5],.65,'#3b5454');
    rr(c,-5.8,-36.7,4.6,5.4,.6,'rgba(44,61,58,.29)');rr(c,1.3,-36.7,4.6,5.4,.6,'rgba(44,61,58,.29)');
    line(c,[-5.5,-36.8],[-1.7,-36.8],.7,'rgba(246,251,222,.58)');
    line(c,[1.5,-36.8],[5.4,-36.8],.7,'rgba(246,251,222,.36)');
  }
  rr(c,-2.2,-47,4.4,5,1.7,skin);
  ellipse(c,face*.9,-50.5,4.5,5.8,'#392f2a');ellipse(c,face*.9,-50.4,4.05,5.15,skin);
  // Human head silhouette, nose/chin, hair and skin tone variation.
  if(front){
    polygon(c,[[-4,-51],[-4.4,-54.4],[0,-56.1],[4.4,-54.2],[4,-50.7],[2.5,-52.5],[-1.7,-52.8]],hair);
    const eyex=face*.9;c.fillStyle='#2d2524';c.fillRect(eyex-1.8,-50.4,.9,.85);c.fillRect(eyex+1,-50.4,.9,.85);
    line(c,[eyex,-50],[eyex+.3,-48.5],.6,'rgba(108,65,45,.72)');line(c,[eyex-.65,-47.8],[eyex+.75,-47.8],.55,'#7d4b45');
  }else{ellipse(c,0,-52,4.3,4.8,hair);line(c,[-2.2,-46.5],[2.2,-46.5],.8,'#53382c');}
  if(side){ellipse(c,mirror*3.9,-50,1.15,1.75,skin);}
  if(p.weapon){
    const h=hands[face<0?0:1],l=p.weapon==='scout'?17:p.weapon==='auto'?12:8;const end=[h[0]+face*l,h[1]+look*l*.67];
    line(c,h,end,p.weapon==='pistol'?3:4,'#25383e');line(c,[h[0],h[1]-1],[end[0],end[1]-1],1.1,'#b4cbcc');if(p.weapon==='scout')ellipse(c,mix(h[0],end[0],.45),mix(h[1],end[1],.45)-2,2.7,1.8,'#c1a76f');
  }
  c.restore();
  // Names and health bars remain screen-facing, independent of body turn.
  c.save();c.translate(x,y);c.font='bold 11px system-ui,sans-serif';c.textAlign='center';c.textBaseline='bottom';
  const label=(p.champion?'♛ ':'')+(p.name.length>14?p.name.slice(0,13)+'…':p.name);
  c.lineWidth=3;c.strokeStyle='rgba(12,27,33,.88)';c.strokeText(label,0,-63,84);c.fillStyle=own?'#a3fff4':'#fff5d9';c.fillText(label,0,-63,84);
  rr(c,-16,-62,32,3.8,1.8,'#243b3b');rr(c,-16,-62,32*p.health/100,3.8,1.8,p.health<35?'#ef806a':'#95d791');
  if(p.shield)rr(c,-16,-57.4,32*p.shield/60,2,1,'#74ccea');c.restore();
}
export function drawPickup(c,p,now){
  const bob=Math.sin(now*.004+p.id)*2,kind=p.kind,x=p.x,y=p.y;
  ellipse(c,x,y+5,9,4,'#304c3c99');c.save();c.translate(x,y+bob);
  rr(c,-9,-9,18,17,4,kind==='heal'?'#f5d4bd':kind==='shield'?'#bfe7ed':'#f0cc81');
  rr(c,-7,-7,14,13,3,kind==='heal'?'#a5493c':kind==='shield'?'#337c9f':'#66513c');
  if(kind==='heal'){line(c,[-4,0],[4,0],2.5,'#ffe9dd');line(c,[0,-4],[0,4],2.5,'#ffe9dd');}
  else if(kind==='shield'){polygon(c,[[-4,-4],[4,-4],[4,1],[0,5],[-4,1]],'#a9effa');}
  else{line(c,[-4,-1],[kind==='scout'?6:4,-1],3,'#f7dda4');line(c,[-2,0],[-2,3],2,'#f7dda4');if(kind==='auto')line(c,[2,1],[1,4],2,'#f7dda4');}
  c.restore();
}
export function drawArena(c,map,terrain,state,view,now,ownId,delta=0,local=null){
  const {width,height,zoom,cx,cy}=view,ww=width/zoom,hh=height/zoom,left=cx-ww/2,top=cy-hh/2;
  c.fillStyle='#173f4c';c.fillRect(0,0,width,height);c.save();c.scale(zoom,zoom);c.translate(-left,-top);
  c.drawImage(terrain,0,0);
  const z=state.zone;
  if(z){
    c.beginPath();c.rect(-500,-500,map.w+1000,map.h+1000);c.arc(z.x,z.y,z.r,0,TAU,true);c.fillStyle='rgba(116,38,80,.25)';c.fill('evenodd');
    c.beginPath();c.arc(z.x,z.y,z.r,0,TAU);c.strokeStyle='#ff8885';c.lineWidth=2.2;c.stroke();
    c.setLineDash([8,7]);c.beginPath();c.arc(z.x,z.y,z.next,0,TAU);c.strokeStyle='#fff0a88e';c.lineWidth=1.1;c.stroke();c.setLineDash([]);
  }
  const visible=(x,y,pad)=>x>left-pad&&x<left+ww+pad&&y>top-pad&&y<top+hh+pad;
  for(const p of state.pickups)if(visible(p.x,p.y,20))drawPickup(c,p,now);
  for(const p of state.players.filter(p=>p.alive).sort((a,b)=>a.y-b.y)){
    const x=p.x+(p.vx||0)*delta,y=p.y+(p.vy||0)*delta;
    if(visible(x,y,65))drawHuman(c,{...p,x,y,travel:(p.travel||0)+Math.hypot(p.vx||0,p.vy||0)*delta},now,p.id===ownId);
  }
  for(const s of state.shots){
    const x=s.x+s.vx*delta,y=s.y+s.vy*delta;if(!visible(x,y,14))continue;
    const speed=Math.hypot(s.vx,s.vy)||1,len=s.kind==='scout'?15:9;
    line(c,[x-s.vx/speed*len,y-s.vy/speed*len],[x,y],s.kind==='scout'?3.1:2.2,s.kind==='auto'?'#90e6ff':'#ffdfa7');
    ellipse(c,x,y,2,2,'#fff7d5');
  }
  c.restore();
}
