const outerLips=[61,185,40,39,37,0,267,269,270,409,291,375,321,405,314,17,84,181,91,146];
const innerLips=[78,191,80,81,82,13,312,311,310,415,308,324,318,402,317,14,87,178,88,95];
const skinAreas=[
  [151,.24,.11],[54,.13,.086],[284,.13,.086],
  [205,.189,.126],[425,.189,.126],[187,.111,.102],[411,.111,.102],[175,.104,.056],
];
const features=[
  [[33,133,159,145],.78,.085],[[362,263,386,374],.78,.085],
  [[61,291,0,17],.63,.094],[[98,327,1,2],.64,.085],
];
const faceEffects=new Set(['soft','makeup','glam','hair','mustache','glasses','age','rabbit','dog','cat']);

export const faceLook=id=>faceEffects.has(id);

function feather(ctx,x,y,rx,ry,angle,color,strength){
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(rx,ry);
  const gradient=ctx.createRadialGradient(0,0,0,0,0,1);
  gradient.addColorStop(0,color+strength+')');
  gradient.addColorStop(.42,color+(strength*.72)+')');
  gradient.addColorStop(1,color+'0)');
  ctx.fillStyle=gradient;ctx.fillRect(-1,-1,2,2);ctx.restore();
}

function outline(ctx,points,at){
  points.forEach((id,i)=>{const p=at(id);if(i)ctx.lineTo(p.x,p.y);else ctx.moveTo(p.x,p.y);});
  ctx.closePath();
}

function midpoint(a,b){
  return {x:(a.x+b.x)/2,y:(a.y+b.y)/2};
}

function separation(a,b){
  return Math.hypot(b.x-a.x,b.y-a.y);
}

function createSkinSmoother(){
  const softened=document.createElement('canvas'),mask=document.createElement('canvas');
  const pix=softened.getContext('2d'),alpha=mask.getContext('2d');
  return (ctx,canvas,at,span,angle,amount)=>{
    const scale=Math.min(.57,430/Math.max(canvas.width,canvas.height));
    const width=Math.max(1,Math.round(canvas.width*scale)),height=Math.max(1,Math.round(canvas.height*scale));
    for(const layer of [softened,mask]){
      if(layer.width!==width||layer.height!==height){layer.width=width;layer.height=height;}
    }
    pix.clearRect(0,0,width,height);
    pix.save();
    if(typeof pix.filter==='string')pix.filter='blur('+Math.max(.85,span*.022*scale)+'px)';
    pix.drawImage(canvas,0,0,width,height);
    pix.restore();
    alpha.clearRect(0,0,width,height);
    for(const [id,rx,ry] of skinAreas){
      const p=at(id);
      feather(alpha,p.x*scale,p.y*scale,rx*span*scale,ry*span*scale,angle,'rgba(255,255,255,',.93);
    }
    alpha.save();alpha.globalCompositeOperation='destination-out';
    for(const [[left,right,top,bottom],width,height] of features){
      const a=at(left),b=at(right),center=midpoint(midpoint(a,b),midpoint(at(top),at(bottom)));
      feather(alpha,center.x*scale,center.y*scale,Math.max(span*.045,separation(a,b)*width)*scale,height*span*scale,angle,'rgba(255,255,255,',1);
    }
    alpha.restore();
    pix.save();pix.globalCompositeOperation='destination-in';pix.drawImage(mask,0,0);pix.restore();
    ctx.save();ctx.globalAlpha=.82*amount;ctx.drawImage(softened,0,0,canvas.width,canvas.height);ctx.restore();
  };
}

function makeup(ctx,at,span,tilt,amount,glam){
  ctx.save();
  ctx.globalCompositeOperation='soft-light';
  for(const [center,outer] of [[205,187],[425,411]]){
    const p=at(center),q=at(outer),cheek=midpoint(p,q);
    feather(ctx,p.x,p.y,span*.168,span*.102,tilt,glam?'rgba(218,92,133,':'rgba(219,119,130,',(.67+.18*glam)*amount);
    feather(ctx,cheek.x,cheek.y-span*.026,span*.15,span*.068,tilt,'rgba(252,216,183,',(.36+.24*glam)*amount);
    feather(ctx,cheek.x,cheek.y+span*.038,span*.155,span*.052,tilt,'rgba(102,57,55,',.28*amount);
  }
  for(const [upper,inner,outer] of [[159,133,33],[386,362,263]]){
    const p=at(upper),innerCorner=at(inner),outerCorner=at(outer),width=separation(innerCorner,outerCorner);
    feather(ctx,p.x,p.y-span*.041,width*.66,span*.039,tilt,'rgba(112,75,95,',(.42+.26*glam)*amount);
    feather(ctx,innerCorner.x,innerCorner.y-span*.015,width*.20,span*.024,tilt,'rgba(255,224,190,',.29*amount);
  }
  const top=at(0),bottom=at(17);
  const tint=ctx.createLinearGradient(top.x,top.y,bottom.x,bottom.y);
  tint.addColorStop(0,'rgba(164,45,85,'+(.65*amount)+')');
  tint.addColorStop(.60,'rgba(205,87,126,'+(.72*amount)+')');
  tint.addColorStop(1,'rgba(142,43,79,'+(.61*amount)+')');
  ctx.beginPath();outline(ctx,outerLips,at);outline(ctx,innerLips,at);
  ctx.fillStyle=tint;ctx.fill('evenodd');
  ctx.globalCompositeOperation='source-over';ctx.globalAlpha=(.13+.23*glam)*amount;
  ctx.fill('evenodd');
  ctx.restore();
}

function ellipse(ctx,x,y,rx,ry,angle,color){
  ctx.beginPath();ctx.ellipse(x,y,rx,ry,angle,0,2*Math.PI);
  ctx.fillStyle=color;ctx.fill();
}

function path(ctx,shape,fill,stroke,width){
  const line=new Path2D(shape);
  if(fill){ctx.fillStyle=fill;ctx.fill(line);}
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke(line);}
  return line;
}

function seededNoise(seed){
  let n=seed;
  return ()=>{
    n=(Math.imul(n,1664525)+1013904223)>>>0;
    return n/4294967296;
  };
}

const hairShape='M-.49 .19C-.58 .065 -.61 -.095 -.54 -.24C-.49 -.39 -.34 -.47 -.20 -.48C.02 -.53 .25 -.51 .40 -.411C.555 -.32 .607 -.15 .55 .031C.524 .114 .502 .156 .474 .198C.467 .086 .447 -.033 .385 -.10C.320 -.151 .306 -.144 .244 -.126C.163 -.097 .104 -.058 .041 -.038C-.040 -.009 -.108 -.017 -.179 .003C-.258 .021 -.296 .054 -.335 .068C-.385 .086 -.442 .095 -.49 .19Z';

function texturedHair(){
  const layer=document.createElement('canvas');
  layer.width=640;layer.height=480;
  const ctx=layer.getContext('2d');
  ctx.scale(490,490);ctx.translate(.653,.65);
  const shade=ctx.createLinearGradient(-.43,-.46,.46,.12);
  shade.addColorStop(0,'#161413');shade.addColorStop(.43,'#3b2d27');
  shade.addColorStop(.72,'#28201d');shade.addColorStop(1,'#141112');
  const silhouette=path(ctx,hairShape,shade);
  const rand=seededNoise(431);
  ctx.save();ctx.clip(silhouette);ctx.lineCap='round';
  for(let i=0;i<1250;i++){
    const x=-.70+rand()*1.39, y=-.53+rand()*.76, sweep=.07+rand()*.24;
    ctx.beginPath();ctx.moveTo(x,y);
    ctx.bezierCurveTo(x+sweep*.21,y-.04,x+sweep*.77,y-.07,x+sweep,y-.19-rand()*.087);
    ctx.lineWidth=.00065+rand()*.00165;
    ctx.strokeStyle=rand()>.51?'rgba(181,139,111,'+(.07+rand()*.23)+')':'rgba(9,7,8,'+(.12+rand()*.36)+')';
    ctx.stroke();
  }
  ctx.restore();
  for(let i=0;i<92;i++){
    const x=-.455+i*.0097, edge=.062-.146*Math.sin(i/92*Math.PI)+.023*Math.sin(i*.29);
    ctx.beginPath();ctx.moveTo(x+.012,edge-.028);
    ctx.quadraticCurveTo(x+.005,edge-.009,x,edge+rand()*.027);
    ctx.lineWidth=.0008+rand()*.0014;ctx.strokeStyle='rgba(36,25,22,'+(.18+rand()*.40)+')';ctx.stroke();
  }
  return layer;
}

function texturedMustache(){
  const layer=document.createElement('canvas');
  layer.width=512;layer.height=160;
  const ctx=layer.getContext('2d'),rand=seededNoise(911);
  ctx.scale(690,690);ctx.translate(.371,.10);
  const shade=ctx.createLinearGradient(0,-.058,0,.085);
  shade.addColorStop(0,'#45322690');shade.addColorStop(.46,'#2b2422de');shade.addColorStop(1,'#20181920');
  path(ctx,'M-.30 .061Q-.143 -.068 -.012 -.042Q0 -.028 .012 -.042Q.143 -.068 .30 .061Q.258 .105 .025 .037Q0 .019 -.025 .037Q-.258 .105 -.30 .061Z',shade);
  ctx.lineCap='round';
  for(let i=0;i<900;i++){
    const x=(rand()-.5)*.59, rise=Math.pow(Math.abs(x)/.30,1.55)*.076;
    const y=-.048+rise+rand()*(.045-Math.abs(x)*.07);
    ctx.beginPath();ctx.moveTo(x,y);
    ctx.quadraticCurveTo(x+Math.sign(x)*.009,y+.018,x+Math.sign(x)*(.009+rand()*.02),y+.014+rand()*.042);
    ctx.lineWidth=.00065+rand()*.0011;
    ctx.strokeStyle=rand()>.67?'rgba(192,169,153,'+(.11+rand()*.38)+')':'rgba(25,20,19,'+(.19+rand()*.65)+')';ctx.stroke();
  }
  return layer;
}

function glasses(ctx,at,span,amount){
  const eyes=[[33,133,159,145],[362,263,386,374]].map(([left,right,top,bottom])=>{
    const a=at(left),b=at(right),height=separation(at(top),at(bottom));
    return {center:midpoint(a,b),width:Math.max(span*.22,separation(a,b)*1.35),height:Math.max(span*.155,height*2.27),tilt:Math.atan2(b.y-a.y,b.x-a.x)};
  });
  const [left,right]=eyes;
  ctx.save();ctx.globalAlpha=amount;ctx.lineCap='round';
  const rim=ctx.createLinearGradient(left.center.x,left.center.y,right.center.x,right.center.y);
  rim.addColorStop(0,'#635443');rim.addColorStop(.47,'#252125');rim.addColorStop(1,'#463b37');
  for(const eye of eyes){
    ctx.save();ctx.translate(eye.center.x,eye.center.y);ctx.rotate(eye.tilt);
    const w=eye.width/2,h=eye.height/2;
    const frame=new Path2D();
    frame.moveTo(-w*.81,-h*.72);
    frame.bezierCurveTo(-w*.30,-h*1.04,w*.60,-h*.99,w*.86,-h*.62);
    frame.bezierCurveTo(w*1.06,-h*.20,w*.95,h*.74,w*.37,h*.93);
    frame.bezierCurveTo(-w*.62,h*1.1,-w*.98,h*.38,-w*.91,-h*.17);
    frame.closePath();
    const glass=ctx.createLinearGradient(-w,-h,w,h);
    glass.addColorStop(0,'#b9bfcf46');glass.addColorStop(.48,'#81899c0a');glass.addColorStop(1,'#4d455c22');
    ctx.fillStyle=glass;ctx.fill(frame);
    ctx.lineWidth=span*.014;ctx.strokeStyle='#312925';ctx.stroke(frame);
    ctx.lineWidth=span*.004;ctx.strokeStyle='#d6b799a0';ctx.stroke(frame);
    ctx.restore();
  }
  const a=left.center,b=right.center;
  ctx.beginPath();ctx.moveTo(a.x+left.width*.45,a.y);
  ctx.quadraticCurveTo((a.x+b.x)/2,(a.y+b.y)/2-span*.061,b.x-right.width*.45,b.y);
  ctx.lineWidth=span*.011;ctx.strokeStyle=rim;ctx.stroke();
  ctx.restore();
}

function age(ctx,at,span,tilt,amount){
  ctx.save();ctx.globalCompositeOperation='multiply';
  for(const id of [145,374]){
    const p=at(id);
    feather(ctx,p.x,p.y+span*.047,span*.12,span*.059,tilt,'rgba(90,53,73,',.27*amount);
  }
  for(const id of [205,425,168]){
    const p=at(id);
    feather(ctx,p.x,p.y+span*.061,span*.12,span*.09,tilt,'rgba(133,93,70,',.18*amount);
  }
  ctx.restore();
  const center=at(168),rand=seededNoise(1610);
  ctx.save();ctx.translate(center.x,center.y);ctx.rotate(tilt);ctx.scale(span,span);
  ctx.globalCompositeOperation='soft-light';ctx.lineCap='round';
  for(let i=0;i<86;i++){
    const x=(rand()-.5)*.52,y=-.29+rand()*.16,len=.015+rand()*.071;
    const fold=.003+rand()*.012;
    const shadow=ctx.createLinearGradient(x,y,x+len,y+.004);
    shadow.addColorStop(0,'#5b3d3900');shadow.addColorStop(.45,'rgba(76,51,49,'+(.23*amount)+')');shadow.addColorStop(1,'#5b3d3900');
    ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+len*.52,y+fold,x+len,y+.004);
    ctx.lineWidth=.0019+rand()*.0024;ctx.strokeStyle=shadow;ctx.stroke();
  }
  for(const side of [-1,1]){
    ctx.save();ctx.scale(side,1);
    for(let i=0;i<5;i++){
      const x=.317+i*.018,y=.025+i*.019;
      const shade=ctx.createLinearGradient(x,y,x+.102,y+.05);
      shade.addColorStop(0,'#3e2b2900');shade.addColorStop(.42,'rgba(82,52,57,'+(.32*amount)+')');shade.addColorStop(1,'#3e2b2900');
      ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+.059,y+.014,x+.102,y+.05);
      ctx.strokeStyle=shade;ctx.lineWidth=.004;ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}

function animal(ctx,id,at,span,tilt,amount){
  const forehead=at(10),nose=at(1);
  ctx.save();ctx.translate(forehead.x,forehead.y);ctx.rotate(tilt);ctx.scale(span,span);
  ctx.globalAlpha=amount;
  for(const side of [-1,1]){
    ctx.save();ctx.scale(side,1);
    if(id==='rabbit'){
      const fur=ctx.createLinearGradient(.10,-.48,.36,-.18);
      fur.addColorStop(0,'#b49fa1');fur.addColorStop(.43,'#fff1ee');fur.addColorStop(1,'#dfc7cb');
      ellipse(ctx,.245,-.285,.10,.36,.23,fur);
      const inner=ctx.createLinearGradient(.195,-.43,.30,-.17);
      inner.addColorStop(0,'#f1b4bd');inner.addColorStop(1,'#ab5475');
      ellipse(ctx,.248,-.296,.055,.27,.23,inner);
    }else if(id==='dog'){
      const fur=ctx.createLinearGradient(.32,-.16,.60,.23);
      fur.addColorStop(0,'#b78b6d');fur.addColorStop(.43,'#815139');fur.addColorStop(1,'#4e342d');
      path(ctx,'M.31 -.04C.49 -.22 .61 -.05 .57 .17C.55 .35 .42 .32 .40 .18Z',fur);
      path(ctx,'M.39 .015Q.51 -.04 .49 .20Q.46 .24 .43 .16Z','#b87859');
    }else{
      const fur=ctx.createLinearGradient(.23,-.29,.51,.03);
      fur.addColorStop(0,'#896d7f');fur.addColorStop(.49,'#514456');fur.addColorStop(1,'#2d2533');
      path(ctx,'M.14 .045Q.26 -.062 .37 -.34Q.53 -.21 .50 .075Z',fur);
      path(ctx,'M.243 .019Q.312 -.137 .375 -.261Q.449 -.148 .436 .037Z','#bc7593');
    }
    ctx.restore();
  }
  ctx.restore();
  ctx.save();ctx.translate(nose.x,nose.y);ctx.rotate(tilt);ctx.scale(span,span);
  ctx.globalAlpha=amount;
  if(id==='dog'){
    path(ctx,'M-.122 -.011C-.097 -.07 .097 -.07 .122 -.011C.13 .068 .041 .104 0 .099C-.041 .104 -.13 .068 -.122 -.011Z','#302331');
    ellipse(ctx,-.037,-.014,.033,.015,-.1,'#a6848f');
  }else{
    path(ctx,'M-.075 .037Q-.08 -.003 0 .002Q.08 -.003 .075 .037Q.044 .082 0 .091Q-.044 .082 -.075 .037Z',id==='cat'?'#9e4b69':'#c26b84');
    path(ctx,'M0 .09v.05q-.04 .035 -.081 .017m.081-.017q.04 .035 .081 .017',null,'#614053',.013);
    for(const side of [-1,1]){
      ctx.save();ctx.scale(side,1);
      path(ctx,'M.102 .089Q.19 .056 .274 .068M.108 .12Q.204 .111 .278 .134M.104 .151Q.184 .156 .254 .196',null,id==='cat'?'#f6d7e3':'#9f526e',.012);
      ctx.restore();
    }
  }
  ctx.restore();
}

export function createFaceEffects(){
  let smooth,hairTexture,tacheTexture;
  return (ctx,canvas,points,look)=>{
    if(!points?.[454]||!faceLook(look.id))return false;
    const at=id=>({x:points[id].x*canvas.width,y:points[id].y*canvas.height});
    const left=at(234),right=at(454);
    const span=Math.hypot(right.x-left.x,right.y-left.y);
    const tilt=Math.atan2(right.y-left.y,right.x-left.x);
    if(span<2)return false;
    const {id,intensity}=look;
    if(id==='soft'||id==='makeup'||id==='glam'){
      smooth??=createSkinSmoother();
      smooth(ctx,canvas,at,span,tilt,intensity*(id==='soft'?1:.64));
      if(id!=='soft')makeup(ctx,at,span,tilt,intensity,Number(id==='glam'));
    }else if(id==='age'){
      age(ctx,at,span,tilt,intensity);
    }else if(id==='glasses'){
      glasses(ctx,at,span,intensity);
    }else if(id==='hair'||id==='mustache'){
      const forehead=at(10),nose=at(2),lip=at(0),mouthLeft=at(61),mouthRight=at(291);
      const stache=id==='mustache',anchor=stache?midpoint(nose,lip):forehead;
      ctx.save();ctx.translate(anchor.x,anchor.y);ctx.rotate(tilt);
      ctx.globalAlpha=intensity;
      if(stache){
        tacheTexture??=texturedMustache();
        const width=Math.min(span*.78,separation(mouthLeft,mouthRight)*1.57);
        const height=Math.min(span*.17,Math.max(span*.058,separation(nose,lip)*1.32));
        ctx.drawImage(tacheTexture,-width/2,-height*.44,width,height);
      }else{
        hairTexture??=texturedHair();
        const height=Math.max(span*.74,separation(forehead,at(168))*2.77);
        ctx.drawImage(hairTexture,-span*.653,-height*.64,span*1.306,height*.98);
      }
      ctx.restore();
    }else{
      animal(ctx,id,at,span,tilt,intensity);
    }
    return true;
  };
}
