import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildAppFixture} from './check-navigation.mjs';

// Mobile browser tests simulate OS visibility/expiry. No real media service,
// microphone capture, or claim of iOS background execution is involved.
export async function checkRoomBackground(browser){
  const bundle=await buildAppFixture(true);
  for(const type of ['audio','video']){
    const roomId='cover-'+type,host='test-'+type,viewer='pi:layout-fixture';
    const people=[{uid:host,name:'Host '+type,seat:0},{uid:viewer,name:'Viewer',seat:0}];
    const state={people,chat:[],lockedSlots:[],micFree:true,supportBalance:0,
      media:{token:'fixture',serverUrl:'wss://fixture.example',canPublish:false}};
    const calls=[];
    let phase='active',expiryPolls=0;
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 PiBrowser'});
    try{
      await page.addInitScript(()=>{
        localStorage.setItem('clipi.language.v2','en');
        window.mediaMounts=0;window.mediaUnmounts=0;window.fixtureHidden=false;
        Object.defineProperty(document,'hidden',{get:()=>window.fixtureHidden});
        window.fixtureVisibility=hidden=>{window.fixtureHidden=hidden;document.dispatchEvent(new Event('visibilitychange'))};
      });
      await page.route('**/*',async route=>{
        const {hostname,pathname}=new URL(route.request().url());
        if(!['clipi.local','clipi-mainnet.liddawiw.workers.dev'].includes(hostname))return route.abort();
        if(pathname==='/room')return route.fulfill({contentType:'text/html',body:readFileSync(new URL('../../index.html',import.meta.url))});
        if(bundle.has(pathname))return route.fulfill({contentType:pathname.endsWith('.js')?'application/javascript':'text/css',body:Buffer.from(bundle.get(pathname))});
        const input=route.request().postDataJSON();
        if(pathname==='/token')return route.fulfill({json:state.media});
        if(pathname==='/room-control'){
          calls.push(input);
          if(input.op==='hostCard')return route.fulfill({json:{profileName:'Host '+type,roomTotal:0,sessionTotal:0}});
          if(input.op==='micPortraits')return route.fulfill({json:{portraits:[]}});
          if(input.op==='poll'){
            if(phase==='revoked')return route.fulfill({status:403,json:{error:'انتهت جلسة الغرفة'}});
            if(phase==='closed')return route.fulfill({status:404,json:{error:'انتهى البث'}});
            if(phase==='expired'||phase==='protected'){
              expiryPolls++;
              return route.fulfill({status:403,json:{code:'ROOM_VISIT_EXPIRED',error:'انتهت جلسة الغرفة'}});
            }
          }
          if(input.op==='join'&&input.resumeVisit){
            if(phase==='protected'&&input.pin!=='1234')return route.fulfill({status:403,json:{error:'أدخل رمز الغرفة',pinRequired:true}});
            phase='active';
          }
          return route.fulfill({json:state});
        }
        const fixtures={profilePhotoRead:{avatar:null},read:{number:'1234567'},shortList:{clips:[]},shortProfileList:{clips:[]}};
        return route.fulfill({json:pathname==='/active-rooms'?{rooms:[roomId]}:(fixtures[input?.op]??{})});
      });
      await page.goto('https://clipi.local/room?room='+roomId);
      await page.getByTestId('room-header').waitFor();
      await page.waitForFunction(()=>window.mediaMounts===1);
      const session=calls.find(call=>call.op==='join').session;
      await page.getByTestId('room-overflow').click();
      await page.getByRole('button',{name:'Minimize room',exact:true}).click();
      const restore=page.getByRole('button',{name:'Restore room',exact:true});
      await restore.waitFor();
      assert.deepEqual(await page.evaluate(()=>[window.mediaMounts,window.mediaUnmounts]),[1,0]);
      await restore.click();
      await page.getByTestId('room-header').waitFor();
      assert.equal(calls.filter(c=>c.op==='join').length,1);
      await page.evaluate(()=>window.fixtureVisibility(true));
      phase='expired';
      await page.waitForResponse(response=>response.url().endsWith('/room-control')&&response.status()===403&&response.request().postDataJSON()?.op==='poll');
      assert.ok(expiryPolls>0);
      assert.equal(calls.filter(c=>c.op==='join').length,1);
      assert.equal(await page.getByTestId('room-header').count(),1);
      const renewed=page.waitForResponse(response=>response.url().endsWith('/room-control')&&response.status()===200&&response.request().postDataJSON()?.resumeVisit);
      await page.evaluate(()=>window.fixtureVisibility(false));
      await renewed;
      assert.equal(calls.filter(c=>c.op==='join').length,2);
      const recovery=calls.filter(c=>c.op==='join').at(-1);
      assert.equal(recovery.session,session);assert.equal(recovery.resumeVisit,true);
      assert.equal(recovery.initialGame,undefined);
      assert.equal(calls.filter(c=>c.op==='leave').length,0);
      assert.deepEqual(await page.evaluate(()=>[window.mediaMounts,window.mediaUnmounts]),[1,0]);
      // Fresh PIN authorization is required after expiry, never bypassed.
      phase='protected';
      await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
      const pin=page.getByLabel('Room PIN',{exact:true});
      await pin.waitFor();
      assert.ok(calls.some(c=>c.op==='join'&&c.resumeVisit&&!c.pin));
      await pin.fill('1234');
      const pinRenewed=page.waitForResponse(r=>r.url().endsWith('/room-control')&&r.status()===200&&r.request().postDataJSON()?.pin==='1234');
      await pin.press('Enter');
      await pinRenewed;
      await page.getByTestId('room-header').waitFor();
      const permitted=calls.filter(c=>c.op==='join').at(-1);
      assert.equal(permitted.session,session);assert.equal(permitted.resumeVisit,true);
      const joins=calls.filter(c=>c.op==='join').length;
      phase=type==='audio'?'revoked':'closed';
      await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
      await page.getByTestId('room-header').waitFor({state:'detached'});
      assert.equal(calls.filter(c=>c.op==='join').length,joins);
      console.log('PASS '+type+' room retains media on minimize, renews only expired same visit on foreground, requires fresh PIN and exits on revocation/closure.');
    }finally{await page.close();}
  }
}
