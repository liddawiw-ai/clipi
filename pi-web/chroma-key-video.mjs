export const blackKeyThreshold=.001;
export const blackKeyOpaque=.008;
export const videoSafetyTimeoutMs=(durationMs,fallbackMs=25000)=>
  (Number.isFinite(durationMs)&&durationMs>0?durationMs:fallbackMs)+500;

export function luminanceKeyAlpha(luminance){
  const value=Math.max(0,Math.min(1,(luminance-blackKeyThreshold)/(blackKeyOpaque-blackKeyThreshold)));
  return value*value*(3-2*value);
}

export const luminanceKeyFragmentShader=`precision mediump float;
uniform sampler2D uVideo;
varying vec2 vUv;
void main(){
  vec4 color=texture2D(uVideo,vUv);
  float luminance=dot(color.rgb,vec3(0.2126,0.7152,0.0722));
  float alpha=smoothstep(${blackKeyThreshold},${blackKeyOpaque},luminance);
  gl_FragColor=vec4(color.rgb,alpha*color.a);
}`;

export function createLuminanceKeyRenderer(canvas,{maxDimension=1200,onError=()=>{}}={}){
  const gl=canvas.getContext('webgl',{
    alpha:true,antialias:false,premultipliedAlpha:true,preserveDrawingBuffer:true,
  });
  if(!gl){onError(new Error('WebGL is unavailable'));return null;}
  const scratch=document.createElement('canvas');
  const context=scratch.getContext('2d');
  if(!context){onError(new Error('Canvas 2D is unavailable'));return null;}
  let stopped=false,raf=0,failed=false;
  function fail(error){
    if(failed)return;
    failed=true;
    stopped=true;
    cancelAnimationFrame(raf);
    clear();
    onError(error);
  }
  function clear(){
    gl.clearColor(0,0,0,0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }
  function compile(type,source){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))
      throw new Error(gl.getShaderInfoLog(shader)||'Chroma-key shader compilation failed');
    return shader;
  }
  let program,texture;
  try{
    const vertex=compile(gl.VERTEX_SHADER,
      'attribute vec2 aPosition;attribute vec2 aUv;varying vec2 vUv;void main(){gl_Position=vec4(aPosition,0.0,1.0);vUv=aUv;}');
    const fragment=compile(gl.FRAGMENT_SHADER,luminanceKeyFragmentShader);
    program=gl.createProgram();
    gl.attachShader(program,vertex);gl.attachShader(program,fragment);gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))
      throw new Error(gl.getProgramInfoLog(program)||'Chroma-key shader linking failed');
    gl.useProgram(program);
    const vertices=new Float32Array([-1,-1,0,0,1,-1,1,0,-1,1,0,1,1,1,1,1]);
    const buffer=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
    const position=gl.getAttribLocation(program,'aPosition'),uv=gl.getAttribLocation(program,'aUv');
    gl.enableVertexAttribArray(position);gl.vertexAttribPointer(position,2,gl.FLOAT,false,16,0);
    gl.enableVertexAttribArray(uv);gl.vertexAttribPointer(uv,2,gl.FLOAT,false,16,8);
    texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0,0,0,0);clear();
  }catch(error){fail(error);return null;}

  function draw(source,{cropTop=0,cropBottom=0}={}){
    if(stopped||failed)return false;
    const width=source.videoWidth||source.naturalWidth||source.width;
    const height=source.videoHeight||source.naturalHeight||source.height;
    if(!width||!height)return false;
    const top=Math.max(0,Math.min(.49,cropTop));
    const bottom=Math.max(0,Math.min(.49,cropBottom));
    const sourceTop=Math.round(height*top),sourceHeight=Math.max(1,Math.round(height*(1-top-bottom)));
    const scale=Math.min(1,maxDimension/Math.max(width,sourceHeight));
    const targetWidth=Math.max(1,Math.round(width*scale));
    const targetHeight=Math.max(1,Math.round(sourceHeight*scale));
    try{
      if(canvas.width!==targetWidth||canvas.height!==targetHeight||
         scratch.width!==targetWidth||scratch.height!==targetHeight){
        canvas.width=targetWidth;canvas.height=targetHeight;
        scratch.width=targetWidth;scratch.height=targetHeight;
        gl.viewport(0,0,targetWidth,targetHeight);
      }
      context.clearRect(0,0,targetWidth,targetHeight);
      context.drawImage(source,0,sourceTop,width,sourceHeight,0,0,targetWidth,targetHeight);
      gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,scratch);
      clear();gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
      return true;
    }catch(error){fail(error);return false;}
  }
  function animate(source,options){
    stopped=false;
    function frame(){
      if(stopped)return;
      if(source.readyState===undefined||source.readyState>=2)draw(source,options);
      raf=requestAnimationFrame(frame);
    }
    raf=requestAnimationFrame(frame);
  }
  function stop(){
    stopped=true;
    cancelAnimationFrame(raf);
    clear();
  }
  return {draw,animate,stop,clear};
}
