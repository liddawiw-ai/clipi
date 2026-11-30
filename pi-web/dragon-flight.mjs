// Skin the original transparent texture. Wing tips trail their shoulders; the jaw opens during the roar.
const vertex=`
attribute vec2 uv;
uniform float t;
varying mediump vec2 tex;
varying mediump float roar;
float bell(float x){return exp(-x*x);}
void main(){
  tex=uv;
  vec2 p=uv;
  float dx=uv.x-.505, dist=abs(dx);
  float wing=smoothstep(.115,.475,dist)*(1.-smoothstep(.58,.85,uv.y));
  float beat=.5+.5*sin(t*7.8-wing*1.1);
  float hold=smoothstep(1.42,1.84,t)*(1.-smoothstep(2.78,3.18,t));
  float flap=mix(beat,.12+.05*sin(t*6.),hold);
  p.x-=sign(dx)*wing*(.018+.13*flap);
  p.y+=wing*(.018+.235*flap)+.013*sin(t*7.8)*(1.-hold);
  float face=bell(dx/.097)*bell((uv.y-.435)/.20);
  float turn=mix(-1.,0.,smoothstep(.17,1.66,t))+.23*smoothstep(2.74,3.9,t);
  p.x+=.055*face*turn;
  p.y+=face*(.013*(1.-hold)-.014*hold);
  roar=smoothstep(1.47,1.76,t)*(1.-smoothstep(2.83,3.17,t));
  float jaw=bell(dx/.036)*smoothstep(.435,.565,uv.y)*(1.-smoothstep(.565,.675,uv.y));
  p.y-=.095*jaw*(1.-roar);
  float tail=smoothstep(.67,.96,uv.y);
  p.x+=tail*(.044*sin(t*4.7+uv.y*4.)+.03*turn);
  gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0.,1.);
}`;
const fragment=`
precision mediump float;
uniform sampler2D art;
varying mediump vec2 tex;
varying mediump float roar;
void main(){
  vec4 c=texture2D(art,tex);
  vec2 mouth=(tex-vec2(.507,.506))/vec2(.037,.065);
  c.rgb+=roar*exp(-dot(mouth,mouth))*vec3(.22,.085,.012);
  gl_FragColor=vec4(c.rgb*c.a,c.a);
}`;

export function dragonRenderer(canvas,image){
  let gl;
  try{gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false})}catch{return null}
  if(!gl)return null;
  const shaders=[],buffers=[];
  const program=gl.createProgram(),texture=gl.createTexture();
  function dispose(){
    for(const b of buffers)gl.deleteBuffer(b);
    for(const s of shaders)gl.deleteShader(s);
    gl.deleteTexture(texture);gl.deleteProgram(program);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
  try{
    for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const shader=gl.createShader(type);shaders.push(shader);gl.shaderSource(shader,source);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error('Dragon shader');
      gl.attachShader(program,shader);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('Dragon program');
    gl.useProgram(program);
    const cols=52,rows=44,uv=[],indices=[];
    for(let y=0;y<=rows;y++)for(let x=0;x<=cols;x++){
      uv.push(x/cols,y/rows);
      if(x===cols||y===rows)continue;
      const a=y*(cols+1)+x,b=a+cols+1;
      indices.push(a,b,a+1,a+1,b,b+1);
    }
    function buffer(target,data){
      const obj=gl.createBuffer();buffers.push(obj);gl.bindBuffer(target,obj);gl.bufferData(target,data,gl.STATIC_DRAW);
    }
    buffer(gl.ARRAY_BUFFER,new Float32Array(uv));buffer(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices));
    const attr=gl.getAttribLocation(program,'uv');gl.enableVertexAttribArray(attr);gl.vertexAttribPointer(attr,2,gl.FLOAT,false,0,0);
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(0,0,0,0);
    const time=gl.getUniformLocation(program,'t');
    return {draw(seconds){
      if(gl.isContextLost())return false;
      gl.clear(gl.COLOR_BUFFER_BIT);gl.uniform1f(time,seconds);gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
      return true;
    },dispose};
  }catch{dispose();return null}
}

// The software path uses narrow image strips. It also works with WebGL disabled in embedded browsers.
export function softwareDragon(canvas,image){
  const ctx=canvas.getContext('2d');
  if(!ctx)return null;
  canvas.width=768;canvas.height=512;
  const W=canvas.width,H=canvas.height,I=image.naturalWidth,J=image.naturalHeight;
  const clamp=x=>Math.max(0,Math.min(1,x));
  const smooth=(a,b,x)=>{const v=clamp((x-a)/(b-a));return v*v*(3-2*v)};
  return {draw(t){
    ctx.clearRect(0,0,W,H);
    const hold=smooth(1.45,1.79,t)*(1-smooth(2.82,3.15,t));
    const col=42,rows=[0,.42,.48,.53,.57,.62,.69,1];
    function point(x,y){
      const dx=x-.505,d=Math.abs(dx),wing=smooth(.115,.475,d)*(1-smooth(.58,.85,y));
      const flap=(.5+.5*Math.sin(t*7.8-wing*1.1))*(1-hold)+.12*hold;
      const jaw=Math.exp(-((dx/.036)**2))*smooth(.435,.565,y)*(1-smooth(.565,.675,y));
      return [(x-Math.sign(dx)*wing*(.018+.13*flap))*W,(y+wing*(.018+.235*flap)-.095*jaw*(1-hold))*H];
    }
    for(let i=0;i<col;i++)for(let j=0;j<rows.length-1;j++){
      const x=i/col,nx=(i+1)/col,y=rows[j],ny=rows[j+1],mid=(x+nx)/2;
      const l=point(x,(y+ny)/2)[0],r=point(nx,(y+ny)/2)[0],top=point(mid,y)[1],bottom=point(mid,ny)[1];
      ctx.drawImage(image,x*I,y*J,I/col,(ny-y)*J,l,top,r-l+.45,bottom-top+.45);
    }
    return true;
  },dispose(){}};
}
