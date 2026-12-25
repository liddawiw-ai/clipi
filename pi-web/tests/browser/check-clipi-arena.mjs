import assert from 'node:assert/strict';
import {buildAppFixture} from './check-navigation.mjs';

// Run against a local Worker emulator which serves actual roomArenaOperation
// and ClipiArena WebSockets, with only Firebase and media infrastructure mocked.
export async function checkClipiArena(browser,{origin,roomId='cover-audio',screenshot,readRows}){
 const bundle=await buildAppFixture(true),specs=['arena-host','arena-lina','arena-viewer'],pages=[],errors=[];
 const frames=new Map(),maps=new Map();
 const names=['Amir','Lina','Samir'];
 const open=async(index)=>{
   const name=specs[index],page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 PiBrowser'});
   pages.push(page);page.on('pageerror',e=>errors.push(e.message));
   page.on('websocket',ws=>ws.on('framereceived',frame=>{try{const data=JSON.parse(frame.payload);if(data.kind==='state')frames.set(index,data.state);if(data.kind==='map')maps.set(index,data.map);}catch{}}));
   await page.addInitScript(name=>{localStorage.setItem('clipi.language.v2','en');sessionStorage.setItem('fixturePlayer',name);sessionStorage.setItem('clipi.welcome.user','pi:'+name);window.mediaMounts=0;window.mediaUnmounts=0;},name);
   await page.route('**/*',async route=>{
     const {pathname,origin:target}=new URL(route.request().url());
     if(target!==origin)return route.abort();
     if(pathname==='/room')return route.continue();
     if(bundle.has(pathname))return route.fulfill({contentType:pathname.endsWith('.js')?'application/javascript':'text/css',body:Buffer.from(bundle.get(pathname))});
     const input=route.request().postDataJSON();
     const media={token:'fixture',serverUrl:'wss://fixture.example',canPublish:index===0};
     if(pathname==='/token')return route.fulfill({json:media});
     if(pathname==='/room-control'){
       assert.equal(route.request().headers().authorization,'Bearer fixture');
       if(input.op==='hostCard')return route.fulfill({json:{profileName:names[0],roomTotal:0,sessionTotal:0}});
       if(input.op==='micPortraits')return route.fulfill({json:{portraits:[]}});
       if(input.op==='giftRecipient')return route.fulfill({json:{recipient:{name:'Fixture user'}}});
       const response=await fetch(origin+'/fixture/room-control',{method:'POST',headers:{'content-type':'application/json','x-fixture-uid':'pi:'+name},body:JSON.stringify(input)});
       return route.fulfill({status:response.status,contentType:'application/json',body:await response.text()});
     }
     const fixtures={profilePhotoRead:{avatar:null},read:{number:'1234567'},shortList:{clips:[]},shortProfileList:{clips:[]},roomInviteInbox:{invites:[]}};
     return route.fulfill({json:pathname==='/active-rooms'?{rooms:[roomId]}:(fixtures[input?.op]??{})});
   });
   await page.goto(origin+'/room?arenaFixture=1&room='+roomId);
   await page.getByRole('button',{name:/Clipi Arena/}).first().waitFor({timeout:20000});
   await page.waitForFunction(()=>window.mediaMounts===1,{},{timeout:15000});
   return page;
 };
 try{
   const host=await open(0),guest=await open(1),viewer=await open(2);
   await host.getByRole('button',{name:/Clipi Arena/}).first().tap({timeout:8000});
   await host.getByTestId('arena-create').tap();
   await host.getByTestId('arena-join').waitFor({timeout:15000});await host.getByTestId('arena-join').tap();
   await guest.getByTestId('arena-spectator-strip').waitFor({timeout:15000});await guest.getByTestId('arena-spectator-strip').getByRole('button').tap();
   await guest.getByTestId('arena-join').tap();
   await host.getByTestId('arena-start').waitFor();
   await host.getByTestId('arena-start').tap();
   await host.locator('.ca-canvas').waitFor({timeout:15000});
   await guest.locator('.ca-canvas').waitFor({timeout:15000});
   await viewer.getByTestId('arena-spectator-strip').getByRole('button').tap();
   await viewer.locator('.ca-canvas').waitFor({timeout:15000});
   await viewer.getByRole('button',{name:'Amir',exact:true}).click();
   assert.equal(await host.getByTestId('arena-alive').innerText(),'2/2');
   assert.equal(await viewer.getByTestId('arena-joystick').count(),0,'Spectator cannot control a player');
   await host.waitForFunction(()=>document.querySelector('.ca-canvas')?.dataset.arenaArt==='realistic');
   for(const page of [guest,viewer])await page.waitForFunction(()=>document.querySelector('.ca-canvas')?.dataset.arenaArt==='realistic');
   const rendered=await host.locator('.ca-canvas').evaluate(c=>{const ctx=c.getContext('2d'),data=ctx.getImageData(Math.floor(c.width/2),Math.floor(c.height/2),1,1).data;return Array.from(data);});
   assert.equal(rendered[3],255,'Realistic canvas was rendered instead of a blank/default transparent canvas');
   await host.waitForTimeout(250);
   if(screenshot){
     // Capture a real front-facing human by moving the actual control, not by
     // substituting a staged model or editing a finished screenshot.
     const stick=await host.getByTestId('arena-joystick').boundingBox();
     const point=()=>frames.get(0).players.find(p=>p.name==='Amir');
     // Move a coastal spawn inland via the real joystick before the review
     // capture, so Walid sees the face, rocks and foliage rather than mostly sea.
     for(let i=0;i<2;i++){
       const me=point(),dx=750-me.x,dy=560-me.y,d=Math.hypot(dx,dy);
       if(d<390)break;
       await host.mouse.move(stick.x+stick.width/2,stick.y+stick.height/2);
       await host.mouse.down();await host.mouse.move(stick.x+stick.width/2+dx/d*33,stick.y+stick.height/2+dy/d*33);
       await host.waitForTimeout(710);await host.mouse.up();await host.waitForTimeout(180);
     }
     // Pick a nearby open spot for the review frame if a canopy currently
     // overlaps the player's body. This uses only the actual input controls.
     const obstacles=maps.get(0)?.obstacles||[];
     const margin=(x,y)=>Math.min(...obstacles.map(o=>o.kind==='house'?
       Math.hypot(Math.max(0,Math.abs(x-o.x)-o.w*.5),Math.max(0,Math.abs(y-o.y)-o.h*.5)):
       Math.hypot(x-o.x,y-o.y)-(o.r||0)));
     const start=point();
     if(margin(start.x,start.y)<54){
       const candidates=[];
       for(let i=0;i<16;i++)for(const distance of [35,65,95]){
         const a=i*Math.PI/8,x=start.x+Math.cos(a)*distance,y=start.y+Math.sin(a)*distance;
         if(((x-750)/670)**2+((y-560)/490)**2>1)continue;
         const clearance=margin(x,y);if(clearance<42)continue;
         if([.25,.5,.75,1].some(t=>margin(start.x+(x-start.x)*t,start.y+(y-start.y)*t)<15))continue;
         candidates.push({x,y,distance,score:clearance-distance*.3});
       }
       candidates.sort((a,b)=>b.score-a.score);
       if(candidates[0]){
         const v=candidates[0],dx=(v.x-start.x)/v.distance,dy=(v.y-start.y)/v.distance;
         await host.mouse.move(stick.x+stick.width/2,stick.y+stick.height/2);await host.mouse.down();await host.mouse.move(stick.x+stick.width/2+dx*39,stick.y+stick.height/2+dy*39);
         await host.waitForTimeout(Math.round(v.distance/158*1000)+130);await host.mouse.up();await host.waitForTimeout(180);
       }
     }
     await host.mouse.move(stick.x+stick.width/2,stick.y+stick.height/2);
     await host.mouse.down();await host.mouse.move(stick.x+stick.width/2,stick.y+stick.height/2+30);
     await host.waitForTimeout(220);await host.mouse.up();await host.waitForTimeout(260);
     await host.screenshot({path:screenshot});
   }
   const previous=frames.get(0).players.find(p=>p.name==='Amir');
   const joystick=host.getByTestId('arena-joystick');
   const box=await joystick.boundingBox();
   assert.ok(box.width>=90&&box.x>=0&&box.x+box.width<390);
   const fire=await host.getByTestId('arena-fire').boundingBox();assert.ok(fire.width>=48&&fire.width<=73&&fire.height>=48&&fire.x+fire.width<=390,'Compact fire button remains a comfortable tap target');
   // Pointer simulation with touch input semantics, press and hold movement;
   // browser emits real pointer events while the server decides position.
   await host.mouse.move(box.x+box.width/2,box.y+box.height/2);
   await host.mouse.down();await host.mouse.move(box.x+box.width/2+32,box.y+box.height/2);await host.waitForTimeout(600);await host.mouse.up();
   const selected=await joystick.evaluate(el=>{const s=getSelection();s.removeAllRanges();s.selectAllChildren(el);const value=getComputedStyle(el).userSelect;s.removeAllRanges();return value;});assert.equal(selected,'none');
   for(const p of pages){assert.equal(await p.evaluate(()=>window.mediaMounts),1);assert.equal(await p.evaluate(()=>window.mediaUnmounts),0);}
   // Leave through real UI. A real server resolves the surviving host and
   // writes the title and leaderboard; all viewers receive the same entrance.
   guest.once('dialog',d=>d.accept());await guest.getByRole('button',{name:'Leave round',exact:true}).tap();
   for(const p of pages){await p.getByTestId('arena-winner-entrance').waitFor({timeout:12000});assert.ok((await p.getByTestId('arena-winner-entrance').innerText()).includes('Amir'));}
   const rows=await readRows();assert.equal(rows.length,1);assert.equal(rows[0].uid,'pi:arena-host');
   await host.getByRole('button',{name:'Weekly leaderboard',exact:true}).first().tap({force:true});
   await host.getByText('King of the Arena',{exact:false}).first().waitFor();
   await host.getByText('1 wins',{exact:false}).waitFor();
   for(const p of pages){assert.equal(await p.evaluate(()=>window.mediaMounts),1);assert.equal(await p.evaluate(()=>window.mediaUnmounts),0);}
   assert.deepEqual(errors,[]);
   return {players:2,spectators:1,winner:'Amir',mediaMountsStable:true,persistedWins:rows.length,screenshot};
 }finally{await Promise.all(pages.map(p=>p.close()));}
}
