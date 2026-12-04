const outerLips=[61,185,40,39,37,0,267,269,270,409,291,375,321,405,314,17,84,181,91,146];
const innerLips=[78,191,80,81,82,13,312,311,310,415,308,324,318,402,317,14,87,178,88,95];
const skinAreas=[
  [151,.22,.102],[54,.13,.088],[284,.13,.088],
  [205,.17,.122],[425,.17,.122],[187,.105,.09],[411,.105,.09],[175,.105,.058],
];
const faceEffects=new Set(['soft','makeup','hair','mustache','glasses','age','rabbit','dog','cat']);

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

function createSkinSmoother(){
  const softened=document.createElement('canvas'),mask=document.createElement('canvas');
  const pix=softened.getContext('2d'),alpha=mask.getContext('2d');
  return (ctx,canvas,at,span,angle,amount)=>{
    const scale=Math.min(.46,340/Math.max(canvas.width,canvas.height));
    const width=Math.max(1,Math.round(canvas.width*scale)),height=Math.max(1,Math.round(canvas.height*scale));
    for(const layer of [softened,mask]){
      if(layer.width!==width||layer.height!==height){layer.width=width;layer.height=height;}
    }
    pix.clearRect(0,0,width,height);
    pix.save();
    if(typeof pix.filter==='string')pix.filter='blur('+Math.max(.9,span*.025*scale)+'px)';
    pix.drawImage(canvas,0,0,width,height);
    pix.restore();
    alpha.clearRect(0,0,width,height);
    for(const [id,rx,ry] of skinAreas){
      const p=at(id);
      feather(alpha,p.x*scale,p.y*scale,rx*span*scale,ry*span*scale,angle,'rgba(255,255,255,',.93);
    }
    pix.save();pix.globalCompositeOperation='destination-in';pix.drawImage(mask,0,0);pix.restore();
    ctx.save();ctx.globalAlpha=.94*amount;ctx.drawImage(softened,0,0,canvas.width,canvas.height);ctx.restore();
  };
}

function makeup(ctx,at,span,tilt,amount){
  for(const id of [205,425]){
    const p=at(id);
    feather(ctx,p.x,p.y,span*.16,span*.095,tilt,'rgba(200,76,108,',.38*amount);
  }
  for(const [inside,outside] of [[159,33],[386,263]]){
    const p=at(inside),q=at(outside);
    feather(ctx,(p.x*2+q.x)/3,p.y-span*.02,span*.095,span*.035,tilt,'rgba(112,63,93,',.3*amount);
  }
  const top=at(0),bottom=at(17);
  const tint=ctx.createLinearGradient(top.x,top.y,bottom.x,bottom.y);
  tint.addColorStop(0,'rgba(174,54,91,'+(.61*amount)+')');
  tint.addColorStop(.62,'rgba(191,76,110,'+(.68*amount)+')');
  tint.addColorStop(1,'rgba(137,38,74,'+(.64*amount)+')');
  ctx.beginPath();outline(ctx,outerLips,at);outline(ctx,innerLips,at);
  ctx.fillStyle=tint;ctx.fill('evenodd');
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

function hair(ctx){
  const shade=ctx.createLinearGradient(-.5,-.55,.42,.12);
  shade.addColorStop(0,'#140e14');shade.addColorStop(.46,'#734332');shade.addColorStop(1,'#251821');
  const silhouette=path(ctx,'M-.55 .27C-.75 -.16 -.50 -.50 -.16 -.49C.25 -.62 .64 -.39 .52 .29C.44 .19 .41 -.01 .35 -.1C.13 .04 -.07 .05 -.24 .13C-.22 .03 -.17 -.08 -.09 -.15C-.33 -.1 -.45 .06 -.55 .27Z',shade);
  ctx.save();ctx.clip(silhouette);
  for(let i=0;i<12;i++){
    const x=-.58+i*.086;
    path(ctx,'M'+x+' .20Q'+(x+.08)+' -.37 '+(x+.27)+' -.46',null,i%2?'#aa705452':'#2817237a',.012);
  }
  ctx.restore();
}

function mustache(ctx){
  const shade=ctx.createLinearGradient(0,-.08,0,.07);
  shade.addColorStop(0,'#653a2a');shade.addColorStop(1,'#23151c');
  const shape='M0 -.043C-.09 -.115 -.16 -.014 -.25 -.011C-.28 -.013 -.30 -.053 -.29 -.07C-.39 .047 -.22 .117 0 .022C.22 .117 .39 .047 .29 -.07C.3 -.053 .28 -.013 .25 -.011C.16 -.014 .09 -.115 0 -.043Z';
  const area=path(ctx,shape,shade);
  ctx.save();ctx.clip(area);
  for(let i=0;i<16;i++){
    const x=(i-7.5)*.037;
    path(ctx,'M'+x+' -.047q'+(x*.10)+' .048 '+(x*.19)+' .084',null,'#d28d6a45',.006);
  }
  ctx.restore();
}

function glasses(ctx){
  path(ctx,'M-.36 -.01Q-.39 -.12 -.30 -.13H-.105Q-.035 -.13 -.057 -.016Q-.076 .105 -.23 .099Q-.354 .088 -.36 -.01Z M.36 -.01Q.39 -.12 .30 -.13H.105Q.035 -.13 .057 -.016Q.076 .105 .23 .099Q.354 .088 .36 -.01Z',
    '#202a3f26','#271b2c',.026);
  path(ctx,'M-.058 -.036Q0 -.083 .058 -.036M-.36 -.065l-.09 -.036m.81 .036l.09 -.036',null,'#a77b63',.022);
}

function age(ctx,at,span,tilt,amount){
  const center=at(168),left=at(145),right=at(374);
  for(const p of [left,right])feather(ctx,p.x,p.y+span*.038,span*.125,span*.053,tilt,'rgba(99,66,71,',.39*amount);
  ctx.save();ctx.translate(center.x,center.y);ctx.rotate(tilt);ctx.scale(span,span);
  ctx.globalAlpha=.68*amount;
  const lines=[
    'M-.23 -.24Q-.08 -.275 .01 -.245T.23 -.254',
    'M-.2 -.192Q-.07 -.227 .018 -.191T.19 -.21',
    'M-.16 -.145Q-.04 -.167 .02 -.14T.16 -.153',
    'M-.039 -.101q-.019 .037 -.009 .066M.04 -.105q.015 .031 .003 .071',
    'M-.406 .016l.056 -.018m-.059 .054l.06 -.021M.406 .016l-.056 -.018m.059 .054l-.06 -.021',
    'M-.345 .098Q-.277 .134 -.175 .103M.345 .098Q.277 .134 .175 .103',
    'M-.182 .183q-.075 .08 -.078 .17m.442-.17q.075 .08 .078 .17',
  ];
  ctx.lineCap='round';
  for(const wrinkle of lines){
    ctx.save();ctx.translate(0,.008);path(ctx,wrinkle,null,'#f4caad82',.009);ctx.restore();
    path(ctx,wrinkle,null,'#644337ad',.009);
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
      ellipse(ctx,.245,-.285,.10,.36,.23,'#f8e4e7');
      ellipse(ctx,.248,-.296,.055,.27,.23,'#c36584');
    }else if(id==='dog'){
      path(ctx,'M.31 -.04C.49 -.22 .61 -.05 .57 .17C.55 .35 .42 .32 .40 .18Z','#774832');
      path(ctx,'M.39 .015Q.51 -.04 .49 .20Q.46 .24 .43 .16Z','#b87859');
    }else{
      path(ctx,'M.14 .045Q.26 -.062 .37 -.34Q.53 -.21 .50 .075Z','#362a3b');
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
  const smooth=createSkinSmoother();
  return (ctx,canvas,points,look)=>{
    if(!points?.[454]||!faceLook(look.id))return false;
    const at=id=>({x:points[id].x*canvas.width,y:points[id].y*canvas.height});
    const left=at(234),right=at(454);
    const span=Math.hypot(right.x-left.x,right.y-left.y);
    const tilt=Math.atan2(right.y-left.y,right.x-left.x);
    if(span<2)return false;
    const {id,intensity}=look;
    if(id==='soft'||id==='makeup'){
      smooth(ctx,canvas,at,span,tilt,intensity*(id==='makeup'?.48:1));
      if(id==='makeup')makeup(ctx,at,span,tilt,intensity);
    }else if(id==='age'){
      age(ctx,at,span,tilt,intensity);
    }else if(id==='hair'||id==='mustache'||id==='glasses'){
      const point=at(id==='hair'?10:id==='mustache'?2:168);
      ctx.save();ctx.translate(point.x,point.y);ctx.rotate(tilt);ctx.scale(span,span);
      ctx.globalAlpha=intensity;
      if(id==='hair')hair(ctx);
      if(id==='mustache')mustache(ctx);
      if(id==='glasses')glasses(ctx);
      ctx.restore();
    }else{
      animal(ctx,id,at,span,tilt,intensity);
    }
    return true;
  };
}
