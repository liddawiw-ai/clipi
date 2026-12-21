const escapeForScript=value=>JSON.stringify(value).replace(/</g,'\\u003c');

export function chromaKeyVideoHtml({source,muted,volume,durationFallbackMs}){
  const config=escapeForScript({source,muted,volume,durationFallbackMs});
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"><style>
html,body,#stage,canvas{position:absolute;inset:0;width:100%;height:100%;margin:0;padding:0;overflow:hidden;background:transparent}
video{position:absolute;width:1px;height:1px;opacity:0;pointer-events:none}
</style></head><body><div id="stage"><canvas></canvas><video playsinline preload="auto" crossorigin="anonymous"></video></div><script>
(()=> {
  const config=${config};
  const canvas=document.querySelector('canvas'),video=document.querySelector('video');
  const gl=canvas.getContext('webgl',{alpha:true,antialias:false,premultipliedAlpha:true});
  let finished=false,started=false,timer=0,frame=0,program,texture,scaleLocation;
  const notify=(type,extra={})=>{
    const message={type,...extra};
    if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(JSON.stringify(message));
    else window.parent.postMessage(message,'*');
  };
  window.addEventListener('message',event=>{
    if(event.source!==window.parent||event.data?.type!=='update-audio')return;
    video.muted=Boolean(event.data.muted);
    video.volume=Math.max(0,Math.min(1,Number(event.data.volume)||0));
  });
  function clear(){
    if(gl){gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);}
  }
  function finish(type){
    if(finished)return;
    finished=true;
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    video.pause();
    clear();
    notify(type);
  }
  function compile(type,source){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(shader)||'Shader compilation failed');
    return shader;
  }
  function resize(){
    const rect=canvas.getBoundingClientRect(),ratio=Math.min(window.devicePixelRatio||1,2);
    const width=Math.max(1,Math.round(rect.width*ratio)),height=Math.max(1,Math.round(rect.height*ratio));
    if(canvas.width!==width||canvas.height!==height){
      canvas.width=width;canvas.height=height;gl.viewport(0,0,width,height);
    }
    if(video.videoWidth&&video.videoHeight){
      const videoAspect=video.videoWidth/video.videoHeight,viewAspect=width/height;
      gl.uniform2f(scaleLocation,viewAspect>videoAspect?videoAspect/viewAspect:1,
        viewAspect>videoAspect?1:viewAspect/videoAspect);
    }
  }
  function draw(){
    if(finished||video.readyState<video.HAVE_CURRENT_DATA)return;
    try{
      resize();
      gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,video);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    }catch(error){finish('error');return;}
    frame=requestAnimationFrame(draw);
  }
  function start(){
    if(started||finished)return;
    started=true;
    const seconds=video.duration;
    const durationMs=Number.isFinite(seconds)&&seconds>0?seconds*1000:(config.durationFallbackMs||25000);
    timer=setTimeout(()=>finish('ended'),Math.max(0,durationMs)+500);
    notify('started',{durationMs});
    draw();
  }
  try{
    if(!gl)throw new Error('WebGL is unavailable');
    const vertex=compile(gl.VERTEX_SHADER,'attribute vec2 aPosition;attribute vec2 aUv;uniform vec2 uScale;varying vec2 vUv;void main(){gl_Position=vec4(aPosition*uScale,0.0,1.0);vUv=aUv;}');
    const fragment=compile(gl.FRAGMENT_SHADER,'precision mediump float;uniform sampler2D uVideo;varying vec2 vUv;void main(){vec4 color=texture2D(uVideo,vUv);float luminance=dot(color.rgb,vec3(0.2126,0.7152,0.0722));float alpha=smoothstep(0.001,0.008,luminance);gl_FragColor=vec4(color.rgb,alpha*color.a);}');
    program=gl.createProgram();gl.attachShader(program,vertex);gl.attachShader(program,fragment);gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program)||'Shader linking failed');
    gl.useProgram(program);
    const vertices=new Float32Array([-1,-1,0,0,1,-1,1,0,-1,1,0,1,1,1,1,1]);
    const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
    const position=gl.getAttribLocation(program,'aPosition'),uv=gl.getAttribLocation(program,'aUv');
    gl.enableVertexAttribArray(position);gl.vertexAttribPointer(position,2,gl.FLOAT,false,16,0);
    gl.enableVertexAttribArray(uv);gl.vertexAttribPointer(uv,2,gl.FLOAT,false,16,8);
    scaleLocation=gl.getUniformLocation(program,'uScale');
    texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
    gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0,0,0,0);clear();
    video.crossOrigin='anonymous';video.muted=Boolean(config.muted);
    video.volume=Math.max(0,Math.min(1,config.volume));
    video.loop=false;video.src=config.source;
    video.addEventListener('playing',start,{once:true});
    video.addEventListener('ended',()=>finish('ended'),{once:true});
    video.addEventListener('error',()=>finish('error'),{once:true});
    window.addEventListener('resize',resize);
    video.play().catch(()=>finish('error'));
  }catch(error){finish('error');}
})();
</script></body></html>`;
}
