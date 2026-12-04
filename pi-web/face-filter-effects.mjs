const outerLips=[61,185,40,39,37,0,267,269,270,409,291,375,321,405,314,17,84,181,91,146];
const innerLips=[78,191,80,81,82,13,312,311,310,415,308,324,318,402,317,14,87,178,88,95];
const skinAreas=[
  [151,.24,.11],[54,.13,.086],[284,.13,.086],
  [205,.189,.126],[425,.189,.126],[187,.111,.102],[411,.111,.102],[175,.104,.056],
];
const faceOval=[
  10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,
  152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109,
];
const protectedFeatures=[
  [33,246,161,160,159,158,157,173,133,155,154,153,145,144,163,7],
  [362,398,384,385,386,387,388,466,263,249,390,373,374,380,381,382],
  outerLips,
];
const features=[
  [[33,133,159,145],.78,.085],[[362,263,386,374],.78,.085],
  [[61,291,0,17],.63,.094],[[98,327,1,2],.64,.085],
];
const faceEffects=new Set(['soft','clear','makeup','glam','hair','mustache','glasses','age','rabbit','dog','cat','monkey']);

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

function offset(origin,angle,x,y){
  const cos=Math.cos(angle),sin=Math.sin(angle);
  return {x:origin.x+x*cos-y*sin,y:origin.y+x*sin+y*cos};
}

function fullFaceSkinMask(ctx,at,span,scale){
  const scaled=id=>{
    const {x,y}=at(id);
    return {x:x*scale,y:y*scale};
  };
  const edge=Math.max(1,span*scale*.035);
  ctx.save();
  ctx.fillStyle='#fff';
  ctx.lineJoin='round';
  ctx.beginPath();outline(ctx,faceOval,scaled);ctx.fill();
  ctx.globalCompositeOperation='destination-out';
  ctx.strokeStyle='#fff';
  for(const [width,opacity] of [[2,.19],[1.4,.32],[.8,.53],[.3,.86]]){
    ctx.lineWidth=edge*width;ctx.globalAlpha=opacity;ctx.stroke();
  }
  for(const feature of protectedFeatures){
    ctx.beginPath();outline(ctx,feature,scaled);
    ctx.lineWidth=edge*1.55;ctx.globalAlpha=.22;ctx.stroke();
    ctx.lineWidth=edge*.94;ctx.globalAlpha=.46;ctx.stroke();
    ctx.lineWidth=edge*.48;ctx.globalAlpha=1;ctx.stroke();ctx.fill();
  }
  ctx.restore();
}

function createSkinSmoother(){
  const softened=document.createElement('canvas'),mask=document.createElement('canvas');
  const lowResolution=document.createElement('canvas'),small=lowResolution.getContext('2d');
  const pix=softened.getContext('2d'),alpha=mask.getContext('2d');
  return (ctx,canvas,at,span,angle,amount,clear)=>{
    const scale=Math.min(.57,430/Math.max(canvas.width,canvas.height));
    const width=Math.max(1,Math.round(canvas.width*scale)),height=Math.max(1,Math.round(canvas.height*scale));
    for(const layer of [softened,mask]){
      if(layer.width!==width||layer.height!==height){layer.width=width;layer.height=height;}
    }
    pix.clearRect(0,0,width,height);
    pix.save();
    const radius=Math.max(.85,span*.022*scale);
    if(typeof pix.filter==='string'){
      pix.filter='blur('+radius+'px)';
      pix.drawImage(canvas,0,0,width,height);
    }else if(clear){
      const reducedWidth=Math.max(1,Math.round(width/(radius*1.5)));
      const reducedHeight=Math.max(1,Math.round(height/(radius*1.5)));
      if(lowResolution.width!==reducedWidth||lowResolution.height!==reducedHeight){
        lowResolution.width=reducedWidth;lowResolution.height=reducedHeight;
      }
      small.drawImage(canvas,0,0,reducedWidth,reducedHeight);
      pix.drawImage(lowResolution,0,0,width,height);
    }else{
      pix.drawImage(canvas,0,0,width,height);
    }
    pix.restore();
    alpha.clearRect(0,0,width,height);
    if(clear){
      fullFaceSkinMask(alpha,at,span,scale);
    }else{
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
    }
    pix.save();pix.globalCompositeOperation='destination-in';pix.drawImage(mask,0,0);pix.restore();
    ctx.save();
    ctx.globalAlpha=(clear?.59:.82)*amount;
    ctx.drawImage(softened,0,0,canvas.width,canvas.height);
    if(clear){
      alpha.save();alpha.globalCompositeOperation='source-in';alpha.fillStyle='#ffe7d4';
      alpha.fillRect(0,0,width,height);alpha.restore();
      ctx.globalCompositeOperation='screen';ctx.globalAlpha=.16*amount;
      ctx.drawImage(mask,0,0,canvas.width,canvas.height);
    }
    ctx.restore();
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

const hairShape='M-.49 .19C-.58 .05 -.60 -.10 -.53 -.247C-.43 -.433 -.24 -.532 -.025 -.532C.20 -.532 .392 -.452 .50 -.292C.606 -.126 .593 .042 .474 .198C.468 .097 .435 .036 .373 -.046C.313 -.124 .273 -.119 .215 -.108C.122 -.084 .085 -.056 .015 -.051C-.059 -.047 -.135 -.071 -.205 -.048C-.28 -.025 -.318 .034 -.365 .052C-.419 .073 -.458 .116 -.49 .19Z';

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
    const x=-.70+rand()*1.39, y=-.55+rand()*.78, sweep=.07+rand()*.24;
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
  const shade=ctx.createLinearGradient(0,-.058,0,.092);
  shade.addColorStop(0,'#49372cda');shade.addColorStop(.44,'#28211ff8');shade.addColorStop(1,'#211819a3');
  path(ctx,'M-.30 .064C-.265 .017 -.14 -.082 -.019 -.051Q0 -.039 .019 -.051C.14 -.082 .265 .017 .30 .064Q.258 .114 .025 .056Q0 .041 -.025 .056Q-.258 .114 -.30 .064Z',shade);
  ctx.lineCap='round';
  for(let i=0;i<900;i++){
    const x=(rand()-.5)*.59, rise=Math.pow(Math.abs(x)/.30,1.55)*.076;
    const y=-.052+rise+rand()*(.065-Math.abs(x)*.08);
    ctx.beginPath();ctx.moveTo(x,y);
    ctx.quadraticCurveTo(x+Math.sign(x)*.009,y+.018,x+Math.sign(x)*(.009+rand()*.02),y+.014+rand()*.042);
    ctx.lineWidth=.00065+rand()*.0011;
    ctx.strokeStyle=rand()>.67?'rgba(192,169,153,'+(.11+rand()*.38)+')':'rgba(25,20,19,'+(.19+rand()*.65)+')';ctx.stroke();
  }
  return layer;
}

function glasses(ctx,at,span,faceTilt,yaw,amount){
  const eyes=[[33,133,159,145,127,-1],[362,263,386,374,356,1]].map(([left,right,top,bottom,temple,side])=>{
    const a=at(left),b=at(right),height=separation(at(top),at(bottom)),eyeWidth=separation(a,b);
    const tilt=Math.atan2(b.y-a.y,b.x-a.x);
    const center=offset(midpoint(a,b),tilt,side*eyeWidth*.045,0);
    const width=Math.min(span*.38,Math.max(span*.17,eyeWidth*1.52));
    return {center,width,height:Math.min(width*.86,Math.max(width*.67,height*2.42)),tilt,side,temple:at(temple)};
  });
  const [left,right]=eyes;
  ctx.save();ctx.globalAlpha=amount;ctx.lineCap='round';
  const rim=ctx.createLinearGradient(left.center.x,left.center.y,right.center.x,right.center.y);
  rim.addColorStop(0,'#635443');rim.addColorStop(.47,'#252125');rim.addColorStop(1,'#463b37');
  for(const eye of eyes){
    const {center,width,height,tilt,side,temple}=eye;
    const hinge=offset(center,tilt,side*width*.444,-height*.27);
    const facing=side*yaw;
    const visible=Math.max(0,Math.min(1,1+facing*1.65));
    const near=Math.max(0,facing);
    // The face mesh ends at the temples, so infer the ear hinge from head rotation.
    const ear=offset(temple,faceTilt,side*span*(.067+near*.177),-span*(.071+near*.09));
    const along=(ear.x-hinge.x)*Math.cos(faceTilt)+(ear.y-hinge.y)*Math.sin(faceTilt);
    if(visible===0||along*side<span*.014)continue;
    const end=offset(ear,faceTilt,side*span*.017,span*.058);
    const bend=offset(ear,faceTilt,-side*span*.018,-span*.015);
    const arm=ctx.createLinearGradient(hinge.x,hinge.y,end.x,end.y);
    arm.addColorStop(0,'#302621');arm.addColorStop(.70,'#654b39');
    arm.addColorStop(.88,'#594331c9');arm.addColorStop(1,'#3c2d2400');
    ctx.globalAlpha=amount*visible;
    ctx.beginPath();ctx.moveTo(hinge.x,hinge.y);
    ctx.quadraticCurveTo(bend.x,bend.y,ear.x,ear.y);
    ctx.quadraticCurveTo(end.x,end.y-span*.017,end.x,end.y);
    ctx.strokeStyle=arm;ctx.lineWidth=span*.019;ctx.stroke();
    ellipse(ctx,hinge.x,hinge.y,span*.011,span*.008,tilt,'#a7886c');
  }
  ctx.globalAlpha=amount;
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
  const a=offset(left.center,left.tilt,left.width*.44,-left.height*.24);
  const b=offset(right.center,right.tilt,-right.width*.44,-right.height*.24);
  ctx.beginPath();ctx.moveTo(a.x,a.y);
  ctx.quadraticCurveTo((a.x+b.x)/2,(a.y+b.y)/2-span*.042,b.x,b.y);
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
  const nose=at(1),alpha=Math.min(1,amount*1.3);
  const monkey=id==='monkey',isDog=id==='dog',isCat=id==='cat';
  const earHeight=isCat?-.29:id==='rabbit'?-.32:isDog?-.14:-.08;
  const ears=offset(at(10),tilt,0,span*earHeight);
  ctx.save();ctx.translate(ears.x,ears.y);ctx.rotate(tilt);ctx.scale(span,span);
  ctx.globalAlpha=alpha;
  for(const side of [-1,1]){
    ctx.save();ctx.scale(side,1);
    if(id==='rabbit'){
      const fur=ctx.createLinearGradient(.10,-.48,.36,-.18);
      fur.addColorStop(0,'#b49fa1');fur.addColorStop(.43,'#fff1ee');fur.addColorStop(1,'#dfc7cb');
      ellipse(ctx,.245,-.252,.11,.31,.23,fur);
      const inner=ctx.createLinearGradient(.195,-.43,.30,-.17);
      inner.addColorStop(0,'#f1b4bd');inner.addColorStop(1,'#ab5475');
      ellipse(ctx,.248,-.263,.059,.234,.23,inner);
    }else if(isDog){
      const fur=ctx.createLinearGradient(.32,-.16,.60,.23);
      fur.addColorStop(0,'#b78b6d');fur.addColorStop(.43,'#815139');fur.addColorStop(1,'#4e342d');
      path(ctx,'M.28 -.049C.38 -.184 .57 -.18 .615 -.055C.677 .118 .582 .379 .499 .37C.403 .366 .415 .16 .28 -.049Z',fur);
      path(ctx,'M.395 .008Q.51 -.071 .557 .058Q.575 .174 .519 .265Q.473 .213 .395 .008Z','#ba7e63');
      path(ctx,'M.484 -.085Q.569 -.088 .59 .016',null,'#c49673',.009);
    }else if(monkey){
      const fur=ctx.createLinearGradient(.32,.02,.62,.31);
      fur.addColorStop(0,'#ae7954');fur.addColorStop(.52,'#6b4233');fur.addColorStop(1,'#3f2624');
      ellipse(ctx,.49,.16,.145,.156,-.26,fur);
      ellipse(ctx,.516,.169,.089,.102,-.26,'#e3a581');
      ellipse(ctx,.528,.182,.050,.065,-.26,'#9e5c50');
      path(ctx,'M.430 .092Q.477 .059 .507 .091',null,'#f2bd9c',.012);
    }else{
      const fur=ctx.createLinearGradient(.23,-.29,.51,.03);
      fur.addColorStop(0,'#896d7f');fur.addColorStop(.49,'#514456');fur.addColorStop(1,'#2d2533');
      path(ctx,'M.15 .091C.244 .003 .294 -.181 .365 -.345Q.524 -.192 .487 .099Q.30 .057 .15 .091Z',fur);
      const inner=ctx.createLinearGradient(.31,-.22,.41,.055);
      inner.addColorStop(0,'#efbad4');inner.addColorStop(1,'#99577f');
      path(ctx,'M.247 .046Q.322 -.084 .369 -.251Q.449 -.129 .431 .06Z',inner);
    }
    ctx.restore();
  }
  if(monkey){
    path(ctx,'M-.116 .058Q-.137 -.04 -.036 -.111Q-.027 -.058 .017 -.042Q.048 -.086 .135 -.08Q.087 -.024 .114 .056Q.017 .104 -.116 .058Z','#634037');
  }
  ctx.restore();
  ctx.save();ctx.translate(nose.x,nose.y);ctx.rotate(tilt);ctx.scale(span,span);
  ctx.globalAlpha=alpha;
  if(monkey){
    const muzzle=ctx.createLinearGradient(0,-.07,0,.18);
    muzzle.addColorStop(0,'#e4ae88');muzzle.addColorStop(.55,'#f3c5a0');muzzle.addColorStop(1,'#b7745b');
    path(ctx,'M0 -.065C.069 -.069 .083 -.017 .115 .015C.225 .018 .25 .108 .177 .158Q.097 .202 0 .18Q-.097 .202 -.177 .158C-.25 .108 -.225 .018 -.115 .015C-.083 -.017 -.069 -.069 0 -.065Z',muzzle);
    ellipse(ctx,-.034,.057,.018,.01,-.32,'#815044');
    ellipse(ctx,.034,.057,.018,.01,.32,'#815044');
    ctx.lineCap='round';
    path(ctx,'M-.106 .12Q0 .183 .106 .12',null,'#9d6352',.012);
    ctx.restore();
    return;
  }
  for(const side of [-1,1]){
    ctx.save();ctx.scale(side,1);
    const fur=ctx.createLinearGradient(.11,.034,.24,.205);
    if(isDog){
      fur.addColorStop(0,'#fff4db');fur.addColorStop(1,'#bd895f');
    }else{
      fur.addColorStop(0,isCat?'#f8dae2':'#fff2ee');fur.addColorStop(1,isCat?'#b87d9e':'#d8a8b8');
    }
    path(ctx,'M.016 .097C.025 .048 .112 .033 .162 .059C.241 .098 .213 .179 .141 .183C.083 .194 .028 .163 .016 .097Z',fur);
    for(const [x,y] of [[.094,.101],[.147,.109],[.118,.141]])ellipse(ctx,x,y,.007,.007,0,'#815064');
    ctx.restore();
  }
  if(isDog){
    const bridge=ctx.createLinearGradient(0,-.065,0,.09);
    bridge.addColorStop(0,'#62505c');bridge.addColorStop(1,'#302331');
    path(ctx,'M-.107 -.013C-.086 -.068 .086 -.068 .107 -.013C.119 .05 .041 .095 0 .091C-.041 .095 -.119 .05 -.107 -.013Z',bridge);
    ellipse(ctx,-.037,-.014,.026,.012,-.1,'#c4acb5');
    ctx.lineCap='round';
    path(ctx,'M0 .083v.053q-.05 .034 -.102 .018m.102-.018q.05 .034 .102 .018',null,'#583e3a',.011);
  }else{
    path(ctx,'M-.075 .037Q-.08 -.003 0 .002Q.08 -.003 .075 .037Q.044 .082 0 .091Q-.044 .082 -.075 .037Z',isCat?'#9e4b69':'#c26b84');
    ellipse(ctx,-.018,.021,.025,.008,0,'#f8c6d0');
    path(ctx,'M0 .09v.05q-.04 .035 -.081 .017m.081-.017q.04 .035 .081 .017',null,'#614053',.013);
    ctx.lineCap='round';
    for(const side of [-1,1]){
      ctx.save();ctx.scale(side,1);
      const whiskers='M.139 .093Q.233 .046 .31 .061M.147 .126Q.25 .112 .326 .14M.138 .153Q.206 .159 .294 .2';
      path(ctx,whiskers,null,'#5f3d50',.013);
      path(ctx,whiskers,null,isCat?'#ffe9f0':'#fff3ee',.006);
      ctx.restore();
    }
  }
  ctx.restore();
  if(id==='rabbit'){
    const lip=at(0),bottom=at(17);
    const p=offset(lip,tilt,0,Math.min(span*.04,separation(lip,bottom)*.20));
    ctx.save();ctx.translate(p.x,p.y);ctx.rotate(tilt);ctx.scale(span,span);ctx.globalAlpha=alpha;
    path(ctx,'M-.032 -.015H-.004V.032Q-.018 .044 -.031 .032Z M.004 -.015H.032L.031 .032Q.018 .044 .004 .032Z','#fff4eb','#ad8189',.005);
    ctx.restore();
  }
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
    if(id==='soft'||id==='clear'||id==='makeup'||id==='glam'){
      smooth??=createSkinSmoother();
      const retouchOnly=id==='soft'||id==='clear';
      smooth(ctx,canvas,at,span,tilt,intensity*(retouchOnly?1:.64),id==='clear');
      if(!retouchOnly)makeup(ctx,at,span,tilt,intensity,Number(id==='glam'));
    }else if(id==='age'){
      age(ctx,at,span,tilt,intensity);
    }else if(id==='glasses'){
      const yaw=Math.max(-1,Math.min(1,(points[234].z-points[454].z)*canvas.width/span*1.26));
      glasses(ctx,at,span,tilt,yaw,intensity);
    }else if(id==='mustache'){
      const nose=at(2),lip=at(0),mouthLeft=at(61),mouthRight=at(291);
      const mouthTilt=Math.atan2(mouthRight.y-mouthLeft.y,mouthRight.x-mouthLeft.x);
      const gap=(lip.y-nose.y)*Math.cos(mouthTilt)-(lip.x-nose.x)*Math.sin(mouthTilt);
      const width=Math.min(span*.65,separation(mouthLeft,mouthRight)*1.22);
      const height=Math.min(span*.15,Math.max(span*.10,gap*.9));
      tacheTexture??=texturedMustache();
      const leftEdge=offset(lip,mouthTilt,-width*.57,-height*.13);
      const rightEdge=offset(lip,mouthTilt,width*.57,-height*.13);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(leftEdge.x,leftEdge.y);
      for(const id of [185,40,39,37,0,267,269,270,409]){
        const edge=offset(at(id),mouthTilt,0,-span*.005);
        ctx.lineTo(edge.x,edge.y);
      }
      ctx.lineTo(rightEdge.x,rightEdge.y);
      for(const side of [1,-1]){
        const top=offset(lip,mouthTilt,side*width*.57,-Math.max(span*.046,gap+span*.009));
        ctx.lineTo(top.x,top.y);
      }
      ctx.closePath();ctx.clip();
      ctx.translate(lip.x,lip.y);ctx.rotate(mouthTilt);
      ctx.globalAlpha=intensity;
      ctx.drawImage(tacheTexture,45,28,422,115,-width/2,-height,width,height);
      ctx.restore();
    }else if(id==='hair'){
      const forehead=at(10),upperLeft=at(54),upperRight=at(284);
      const hairTilt=Math.atan2(upperRight.y-upperLeft.y,upperRight.x-upperLeft.x);
      const upperCenter=midpoint(upperLeft,upperRight);
      const lateral=(upperCenter.x-forehead.x)*Math.cos(hairTilt)+(upperCenter.y-forehead.y)*Math.sin(hairTilt);
      const anchor=offset(forehead,hairTilt,lateral*.66,0);
      const width=Math.max(span*.94,separation(upperLeft,upperRight)*1.14);
      const crown=span*.40,depth=span*.59;
      hairTexture??=texturedHair();
      ctx.save();ctx.translate(anchor.x,anchor.y);ctx.rotate(hairTilt);
      ctx.globalAlpha=intensity;
      ctx.drawImage(hairTexture,29,54,582,364,-width/2,-crown,width,depth);
      ctx.restore();
    }else{
      animal(ctx,id,at,span,tilt,intensity);
    }
    return true;
  };
}
