import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildAppFixture} from './check-navigation.mjs';

// Run against a local Worker emulator which serves actual roomArenaOperation
// and ClipiArena WebSockets, with only Firebase and media infrastructure mocked.
export async function checkClipiArena(browser,{origin,roomId='cover-audio',screenshot,readRows}){
 const physicalLandscape=process.env.ARENA_LANDSCAPE==='1',viewport=physicalLandscape?{width:844,height:390}:{width:390,height:844};
 const bundle=await buildAppFixture(true),specs=['arena-host','arena-lina','arena-viewer'],pages=[],errors=[];
 const frames=new Map(),maps=new Map();
 const names=['Amir','Lina','Samir'];
 const fromMenu=process.env.ARENA_MENU_ENTRY==='1';
 const openRoomGames=async page=>{await page.getByTestId('room-games-button').tap();await page.getByTestId('room-games-menu').getByRole('button',{name:/Clipi Arena/}).tap();await page.getByTestId('clipi-arena').waitFor();};
 const open=async(index)=>{
   const name=specs[index],page=await browser.newPage({viewport,deviceScaleFactor:Math.max(1,Math.min(2,Number(process.env.ARENA_DEVICE_SCALE)||1)),isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 PiBrowser'});
   pages.push(page);page.on('pageerror',e=>{errors.push(e.message);console.log('PAGEERROR',index,e.message);});page.on('console',m=>{if(m.type()==='warning'||m.type()==='error')console.log('BROWSER',index,m.text().slice(0,300));});
   page.on('websocket',ws=>ws.on('framereceived',frame=>{try{const data=JSON.parse(frame.payload);if(data.kind==='state')frames.set(index,data.state);if(data.kind==='map')maps.set(index,data.map);}catch{}}));
   await page.addInitScript(name=>{localStorage.setItem('clipi.language.v2','en');sessionStorage.setItem('fixturePlayer',name);sessionStorage.setItem('clipi.welcome.user','pi:'+name);window.mediaMounts=0;window.mediaUnmounts=0;},name);
   await page.route('**/*',async route=>{
     const {pathname,origin:target}=new URL(route.request().url());
     if(target!==origin)return route.abort();
     if(pathname==='/room')return route.continue();
     if(pathname==='/game-art/sky-guardian.svg')return route.fulfill({contentType:'image/svg+xml',body:readFileSync(new URL('../../assets/arena/sky-guardian.svg',import.meta.url))});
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
   await page.goto(origin+'/room?arenaFixture=1&'+(fromMenu?'open=games':'room='+roomId));
   if(fromMenu){
     await page.getByTestId('game-tile-clipi-arena').waitFor({timeout:20000});
     if(index===0&&process.env.ARENA_MENU_TILE_SCREENSHOT)await page.screenshot({path:process.env.ARENA_MENU_TILE_SCREENSHOT});
     await page.getByTestId('game-tile-clipi-arena').tap();
     await page.getByTestId('arena-entry-lobby').waitFor({timeout:10000});
     if(index===0&&process.env.ARENA_MENU_LOBBY_SCREENSHOT){await page.getByRole('button',{name:'Back',exact:true}).first().waitFor();await page.waitForTimeout(200);await page.screenshot({path:process.env.ARENA_MENU_LOBBY_SCREENSHOT});}
     assert.equal(await page.evaluate(()=>window.mediaMounts),0,'Main game tile never starts a broadcast');
     assert.equal(await page.getByTestId('arena-public-open').count(),1,'Standalone is a separate explicit choice');
     if(index===0){
       await page.getByTestId('arena-public-open').tap();
       await page.getByTestId('arena-public-search').waitFor({timeout:10000});
       assert.equal(await page.evaluate(()=>window.mediaMounts),0,'Standalone entry never mounts live media');
       await page.getByTestId('arena-public-lobby').getByRole('button',{name:'Back',exact:true}).tap();
       await page.getByTestId('arena-entry-lobby').waitFor({timeout:10000});
     }
     await page.getByTestId('arena-join-room-'+roomId).tap();
     await page.getByTestId('clipi-arena').waitFor({timeout:20000});
     await page.locator('.ca-back').tap();
   }
   await page.getByTestId('room-games-button').waitFor({timeout:20000});
   await page.waitForFunction(()=>window.mediaMounts===1,{},{timeout:15000});
   if(fromMenu&&index===0&&roomId==='cover-audio'){
     // Existing current room resumes through the main games tile without
     // remounting the underlying live media or creating a new room.
     await page.getByTestId('room-overflow').tap();
     await page.getByRole('button',{name:'Minimize room',exact:true}).tap();
     await page.getByTestId('arena-entry-lobby').waitFor({timeout:12000});
     await page.getByRole('button',{name:'Back',exact:true}).first().tap();
     await page.getByTestId('game-tile-clipi-arena').tap();
     await page.getByTestId('arena-entry-lobby').waitFor({timeout:15000});
     await page.getByTestId('arena-resume-room').tap();
     await page.getByTestId('clipi-arena').waitFor({timeout:15000});
     assert.equal(await page.evaluate(()=>window.mediaMounts),1);
     assert.equal(await page.evaluate(()=>window.mediaUnmounts),0);
     await page.locator('.ca-back').tap();
   }
   return page;
 };
 try{
   const host=await open(0),guest=await open(1),viewer=await open(2);console.log('ROOMS OPEN');
   await host.getByTestId('room-games-button').tap();
   const gameMenu=host.getByTestId('room-games-menu');await gameMenu.waitFor();
   if(process.env.ARENA_ROOM_GAMES_SCREENSHOT)await host.screenshot({path:process.env.ARENA_ROOM_GAMES_SCREENSHOT});
   await gameMenu.getByRole('button',{name:/Clipi Arena/}).tap();
   await host.getByTestId('arena-armory-open').tap();
   await host.getByTestId('arena-armory').waitFor({timeout:10000});
   await host.getByTestId('arena-armory-item-desert-sand').tap();
   await host.getByTestId('arena-armory-apply').tap();
   await host.waitForFunction(()=>document.querySelector('[data-testid="arena-armory-apply"]')?.disabled);
   await host.waitForFunction(()=>document.querySelector('[data-testid="arena-model-preview"]')?.dataset.ready==='true',{},{timeout:60000});
   if(process.env.ARENA_ARMORY_SCREENSHOT)await host.screenshot({path:process.env.ARENA_ARMORY_SCREENSHOT});
   if(process.env.ARENA_FACE_SCREENSHOT){await host.getByTestId('arena-armory-cat-helmet').tap();await host.waitForTimeout(600);await host.screenshot({path:process.env.ARENA_FACE_SCREENSHOT});}
   if(process.env.ARENA_WEAPON_SCREENSHOT){await host.getByTestId('arena-armory-cat-scout').tap();await host.waitForTimeout(500);await host.screenshot({path:process.env.ARENA_WEAPON_SCREENSHOT});}

   await host.getByTestId('arena-armory-close').tap();
   await host.getByTestId('arena-create').tap();
   await host.getByTestId('arena-join').waitFor({timeout:15000});await host.getByTestId('arena-join').tap();
   await host.getByTestId('arena-invite-open').tap();
   await host.getByTestId('arena-invite').getByText('Noor',{exact:true}).waitFor({timeout:12000});
   await host.getByTestId('arena-send-invite').tap();
   await host.waitForFunction(()=>document.querySelector('[data-testid="arena-send-invite"]')?.disabled);
   await host.getByTestId('arena-invite').getByRole('button',{name:'Close'}).tap();
   await guest.getByTestId('arena-spectator-strip').waitFor({timeout:15000});await guest.getByTestId('arena-spectator-strip').getByRole('button').tap();
   await guest.getByTestId('arena-join').tap();
   await guest.locator('.ca-back').tap();
   await host.getByTestId('arena-start').waitFor();
   await host.getByTestId('arena-start').tap();console.log('ROUND STARTED');
   await host.locator('.ca-canvas').waitFor({timeout:15000});
   await host.waitForFunction(()=>document.querySelector('.ca-canvas')?.dataset.arenaArt==='real3d',{},{timeout:60000});console.log('HOST 3D READY');
   assert.equal(await host.locator('.ca-canvas').getAttribute('data-camera-height'),'1.65','Camera eye is physically 1.65 metres');console.log('DRAW CALLS',await host.locator('.ca-canvas').getAttribute('data-arena-draw-calls'),'DPR',await host.locator('.ca-canvas').getAttribute('data-arena-dpr'));
   assert.ok(Number(await host.locator('.ca-canvas').getAttribute('data-arena-draw-calls'))>0,'Actual WebGL scene rendered');
   const opened=frames.get(0);assert.equal(opened.duration,480000);assert.equal(opened.zone.phase,'grace');assert.equal(opened.players.find(p=>p.name==='Amir')?.appearance?.wardrobe,'desert-sand','Persisted profile wardrobe is trusted by the server and appears on player');
   assert.ok(await host.locator('.ca-canvas').evaluate(c=>c.clientWidth>c.clientHeight),'Playing surface is landscape in both viewport orientations');
   await host.waitForTimeout(250);
   if(screenshot){
     // Point the eye-height camera toward the nearest house using the same
     // real orbit control; the avatar and terrain remain authoritative.
     const map=maps.get(0),p=frames.get(0).players.find(p=>p.name==='Amir');
     const house=map.obstacles.filter(o=>o.kind==='house').sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0];
     const current=Number(await host.locator('.ca-canvas').getAttribute('data-camera-yaw'));
     const target=process.env.ARENA_INTERIOR_PHOTO==='1'?0:Math.atan2(house.y-p.y,house.x-p.x),dyaw=Math.atan2(Math.sin(target-current),Math.cos(target-current));
     const board=await host.locator('.ca-canvas').boundingBox(),cx=board.x+board.width*.50,cy=board.y+board.height*.48;
     for(let i=0;i<3;i++){await host.mouse.move(cx,cy);await host.mouse.down();await host.mouse.move(cx-(physicalLandscape?dyaw/.009/3:0),cy-(physicalLandscape?0:dyaw/.009/3));await host.mouse.up();}
     await host.waitForTimeout(500);
     await host.screenshot({path:screenshot});
     if(process.env.ARENA_FRONT_SCREENSHOT){const yaw0=Number(await host.locator('.ca-canvas').getAttribute('data-camera-yaw')),frontTarget=p.aim+Math.PI+.45,front=Math.atan2(Math.sin(frontTarget-yaw0),Math.cos(frontTarget-yaw0));
       for(let i=0;i<4;i++){await host.mouse.move(cx,cy);await host.mouse.down();await host.mouse.move(cx-(physicalLandscape?front/.009/4:0),cy-(physicalLandscape?0:front/.009/4));await host.mouse.up();}
       await host.waitForTimeout(600);await host.screenshot({path:process.env.ARENA_FRONT_SCREENSHOT});
       for(let i=0;i<4;i++){await host.mouse.move(cx,cy);await host.mouse.down();await host.mouse.move(cx+(physicalLandscape?front/.009/4:0),cy+(physicalLandscape?0:front/.009/4));await host.mouse.up();}
     }
   }
   if(process.env.ARENA_INTERIOR_PHOTO==='1'||process.env.ARENA_CAPTURE_ONLY==='1')return {actualServer:true,eyeHeight:await host.locator('.ca-canvas').getAttribute('data-camera-height'),screenshot,physicalLandscape};
   const previous=frames.get(0).players.find(p=>p.name==='Amir');const movementYaw=Number(await host.locator('.ca-canvas').getAttribute('data-camera-yaw'));
   const joystick=host.getByTestId('arena-joystick');
   const box=await joystick.boundingBox();
   assert.ok(box.width>=90&&box.x>=0&&box.x+box.width<=viewport.width+1&&box.y+box.height<=viewport.height+1);
   const fire=await host.getByTestId('arena-fire').boundingBox();assert.ok(fire.width>=48&&fire.width<=73&&fire.height>=48&&fire.x+fire.width<=viewport.width+1&&fire.y+fire.height<=viewport.height+1,'Compact fire button remains a comfortable tap target');
   // Pointer simulation with touch input semantics, press and hold movement;
   // browser emits real pointer events while the server decides position.
   await host.mouse.move(box.x+box.width/2,box.y+box.height/2);
   await host.mouse.down();await host.mouse.move(box.x+box.width/2+(physicalLandscape?32:0),box.y+box.height/2+(physicalLandscape?0:32));await host.waitForTimeout(600);await host.mouse.up();
   await host.waitForTimeout(250);const moved=frames.get(0).players.find(p=>p.name==='Amir');const rightProjection=(moved.x-previous.x)*(-Math.sin(movementYaw))+(moved.y-previous.y)*Math.cos(movementYaw);assert.ok(rightProjection>4,'Rightward touch in landscape moves the actual server player in camera-right direction');
   const selected=await joystick.evaluate(el=>{const s=getSelection();s.removeAllRanges();s.selectAllChildren(el);const value=getComputedStyle(el).userSelect;s.removeAllRanges();return value;});assert.equal(selected,'none');
   for(const p of pages){assert.equal(await p.evaluate(()=>window.mediaMounts),1);assert.equal(await p.evaluate(()=>window.mediaUnmounts),0);}
   await host.locator('.ca-back').tap();assert.equal(await host.locator('.ca-landscape').count(),0,'Room returns to ordinary layout');
   await viewer.getByTestId('arena-spectator-strip').getByRole('button').tap();
   await viewer.locator('.ca-canvas').waitFor({timeout:30000}).catch(async error=>{await viewer.screenshot({path:'/tmp/arena-viewer-failure.png'});console.log('VIEWER BODY',(await viewer.locator('body').innerText()).slice(-1000));throw error;});
   await viewer.waitForFunction(()=>document.querySelector('.ca-canvas')?.dataset.arenaArt==='real3d',{},{timeout:30000});
   assert.equal(await viewer.getByTestId('arena-joystick').count(),0);
   await viewer.locator('.ca-back').tap();
   await guest.getByTestId('arena-spectator-strip').getByRole('button').tap();
   await guest.locator('.ca-canvas').waitFor({timeout:30000});
   await guest.waitForFunction(()=>document.querySelector('.ca-canvas')?.dataset.arenaArt==='real3d',{},{timeout:30000});
   // Leave through real UI. A real server resolves the surviving host and
   // writes the title and leaderboard; all viewers receive the same entrance.
   guest.once('dialog',d=>d.accept());await guest.getByRole('button',{name:'Leave round',exact:true}).tap();
   await Promise.all(pages.map(async p=>{await p.getByTestId('arena-winner-entrance').waitFor({timeout:18000});assert.ok((await p.getByTestId('arena-winner-entrance').innerText()).includes('Amir'));}));
   const rows=await readRows();assert.equal(rows.length,1);assert.equal(rows[0].uid,'pi:arena-host');
   await openRoomGames(host);
   await host.getByRole('button',{name:'Weekly leaderboard',exact:true}).first().tap({force:true});
   await host.getByText('King of the Arena',{exact:false}).first().waitFor();
   await host.getByText('1 wins',{exact:false}).waitFor();
   await host.locator('.ca-leaders-title .ca-button').first().tap({force:true});
   await host.getByTestId('arena-profile-open').tap({force:true});
   await host.getByTestId('arena-profile-stats').waitFor({timeout:12000});
   const profile=await host.getByTestId('arena-profile-stats').innerText();assert.ok(profile.includes('1')&&profile.includes('100%'));
   await host.getByTestId('arena-profile-history').waitFor({timeout:10000});
   if(process.env.ARENA_PROFILE_SCREENSHOT)await host.screenshot({path:process.env.ARENA_PROFILE_SCREENSHOT});
   for(const p of pages){assert.equal(await p.evaluate(()=>window.mediaMounts),1);assert.equal(await p.evaluate(()=>window.mediaUnmounts),0);}
   assert.deepEqual(errors,[]);
   return {players:2,spectators:1,winner:'Amir',mediaMountsStable:true,persistedWins:rows.length,screenshot,physicalLandscape};
 }finally{await Promise.all(pages.map(p=>p.close()));}
}
