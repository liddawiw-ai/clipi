// Real Chromium multitouch of the production Arena controls, isolated from
// slow software 3D rendering so browser input dispatch is measurable.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
const require=createRequire(new URL('../../package.json',import.meta.url));
const {build}=require('esbuild'),{chromium}=require(process.env.ARENA_PLAYWRIGHT_MODULE||'playwright');
const repo=new URL('../../',import.meta.url).pathname;
const result=await build({stdin:{resolveDir:repo,loader:'jsx',contents:`
import React,{useRef,useState,useCallback} from 'react';import {createRoot} from 'react-dom/client';
import {TouchControls} from './ClipiArena.jsx';
function Fixture(){const input=useRef({x:0,y:0,fire:false,look:false,ax:null,ay:null}),yaw=useRef(0),pitch=useRef(0),[snapshot,set]=useState({...input.current,yaw:0,pitch:0});
const change=useCallback(()=>set({...input.current,yaw:yaw.current,pitch:pitch.current}),[]);
const release=useCallback(()=>{input.current={x:0,y:0,fire:false,look:false,ax:null,ay:null};change()},[change]);
return <div className="ca-public-stage"><section className="ca-shell ca-landscape"><div className="ca-board-wrap"><pre id="state">{JSON.stringify(snapshot)}</pre><TouchControls inputRef={input} cameraYawRef={yaw} cameraPitchRef={pitch} active={true} onChange={change} release={release}/></div></section></div>}
createRoot(document.getElementById('root')).render(<Fixture/>);
`},bundle:true,write:false,outfile:'app.js',loader:{'.js':'jsx','.css':'css','.webp':'dataurl','.glb':'dataurl','.png':'dataurl','.jpg':'dataurl','.mp3':'dataurl'}});
const js=result.outputFiles.find(f=>f.path.endsWith('.js')).text,css=result.outputFiles.find(f=>f.path.endsWith('.css')).text;
const server=createServer((req,res)=>{res.setHeader('content-type','text/html');res.end('<html><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+css+'</style><div id="root"></div><script>'+js.replace(/<\/script/gi,'<\\/script')+'</script></html>')});
await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.ARENA_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
 for(const [width,height,rot] of [[844,390,false],[393,780,true]]){
  const ctx=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1}),p=await ctx.newPage();await p.goto('http://127.0.0.1:'+server.address().port);
  const j=await p.getByTestId('arena-joystick').boundingBox(),f=await p.getByTestId('arena-fire').boundingBox(),J={x:Math.round(j.x+j.width/2),y:Math.round(j.y+j.height/2),id:11},F={x:Math.round(f.x+f.width/2),y:Math.round(f.y+f.height/2),id:12};
  const cdp=await ctx.newCDPSession(p),send=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints}),state=()=>p.locator('#state').innerText().then(JSON.parse);
  await send('touchStart',[J]);await send('touchStart',[J,F]);
  await send('touchMove',[{...J,x:J.x+(rot?0:30),y:J.y+(rot?30:0)},{...F,x:F.x+(rot?-18:-32),y:F.y+(rot?-28:18)}]);
  await p.waitForFunction(()=>{const s=JSON.parse(document.querySelector('#state').textContent);return s.fire&&s.x>.3&&Math.abs(s.y)<.1&&s.yaw<-.1&&s.pitch<-.05;});
  assert.equal((await state()).fire,true);
  await send('touchCancel',[]);await p.waitForFunction(()=>{const s=JSON.parse(document.querySelector('#state').textContent);return !s.fire&&s.x===0&&s.y===0;});
  await send('touchStart',[F]);await p.waitForFunction(()=>JSON.parse(document.querySelector('#state').textContent).fire);
  await send('touchEnd',[]);await p.waitForFunction(()=>!JSON.parse(document.querySelector('#state').textContent).fire);
  console.log('PASS real multitouch input: '+(rot?'portrait rotated':'landscape')+' movement, hold+drag, vertical/horizontal, cancel and release');
  await ctx.close();
 }
}finally{await browser?.close();server.close();}
