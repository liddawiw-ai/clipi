import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';

export async function buildAppFixture(mockMedia=false) {
  const out = await build({
    absWorkingDir:new URL('../../',import.meta.url).pathname,
    entryPoints: [new URL('../../main.jsx', import.meta.url).pathname],
    bundle: true,
    minify: true,
    write: false,
    outfile: 'clipi-app.js',
    loader: {
      '.js': 'jsx',
      '.mp3': 'dataurl',
      '.jpg': 'dataurl',
      '.gif': 'dataurl',
      '.png': 'dataurl',
      '.webp':'dataurl','.glb':'dataurl'
    },
    alias: { 'react-native': 'react-native-web' },
    define: {
      global: 'globalThis',
      __DEV__: 'false',
      'process.env.NODE_ENV': '"production"'
    },
    plugins: [
      {
        name: 'test-session',
        setup(b) {
          b.onResolve({ filter: /^\.\/services$/ }, () => ({
            path: new URL('session-fixture.js', import.meta.url).pathname
          }));
          if(mockMedia){
            b.onResolve({filter:/^\.\/media$/},()=>({path:'media-fixture',namespace:'fixture'}));
            b.onLoad({filter:/.*/,namespace:'fixture'},()=>({loader:'jsx',resolveDir:new URL('../../',import.meta.url).pathname,contents:`
              import React,{useEffect} from 'react';
              export const AudioSession={startAudioSession(){},stopAudioSession(){}};
              export const ConnectionState={Connected:'connected'};
              export const useConnectionState=()=>ConnectionState.Connected;
              export const Track={Source:{Camera:'camera',Microphone:'microphone',ScreenShareAudio:'music'}};
              const local={localParticipant:{identity:'pi:layout-fixture',getTrackPublication(){return undefined},async setMicrophoneEnabled(){},async setCameraEnabled(){}},isMicrophoneEnabled:false,isCameraEnabled:false};
              const none=[];
              export const useLocalParticipant=()=>local;
              export const useLocalParticipantPermissions=()=>undefined;
              export const useParticipants=()=>none;
              export const useTracks=()=>none;
              export const isTrackReference=()=>false;
              export const VideoTrack=()=>null;
              export function LiveKitRoom({children,onConnected}){
                useEffect(()=>{
                  window.mediaMounts++;onConnected?.();
                  return ()=>{window.mediaUnmounts++;};
                },[]);
                return children;
              }
            `}));
          }
        }
      }
    ]
  });
  return new Map(
    out.outputFiles.map((f) => ['/' + path.basename(f.path), f.contents])
  );
}

async function checkPiAccountGuide(browser,bundle){
  for(const inPiBrowser of [true,false]){
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,
      userAgent:inPiBrowser?'Mozilla/5.0 PiBrowser':'Mozilla/5.0 Chrome Mobile'});
    try{
      await page.addInitScript(()=>localStorage.setItem('clipi.language.v2','ar'));
      await page.route('**/*',route=>{
        const url=new URL(route.request().url());
        if(url.hostname!=='clipi.local')return route.abort();
        if(url.pathname==='/room')return route.fulfill({contentType:'text/html',body:readFileSync(new URL('../../index.html',import.meta.url))});
        if(bundle.has(url.pathname))return route.fulfill({contentType:url.pathname.endsWith('.js')?'application/javascript':'text/css',body:Buffer.from(bundle.get(url.pathname))});
        return route.abort();
      });
      await page.goto('https://clipi.local/room?signedOut=1');
      await page.getByText('ما عندك حساب Pi؟',{exact:true}).click();
      const guide=page.locator('details[open]');
      assert.equal(await guide.locator('li').count(),4);
      assert.equal(await guide.getByRole('link',{name:'افتح دليل التسجيل الرسمي'}).getAttribute('href'),'https://developers.minepi.com/docs/build-first-app/Register');
      assert.equal(await guide.getByRole('link',{name:'تنزيل Pi Browser'}).getAttribute('href'),'https://minepi.com/pi-browser/');
      assert.equal(await guide.locator('a[href="https://wallet.pinet.com/"]').count(),Number(inPiBrowser));
      assert.equal(await page.locator('input[type=password], input[type=email]').count(),0);
    }finally{await page.close();}
  }
  console.log('PASS Pi registration guide is available before sign-in and only links to the wallet in Pi Browser');
}

async function checkRoomOpening(browser,bundle){
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,userAgent:'Mozilla/5.0 PiBrowser'});
  try{
    await page.addInitScript(()=>localStorage.setItem('clipi.language.v2','en'));
    let receiveStart;
    await page.route('**/*',async route=>{
      const {hostname,pathname}=new URL(route.request().url());
      if(hostname==='clipi5129.pinet.com'){
        const permissions=pathname==='/with-both'?'camera; microphone':pathname==='/mic-only'?'microphone':'camera';
        return route.fulfill({contentType:'text/html',body:'<iframe title="PiNet" src="https://clipi.local/room" allow="'+permissions+'"></iframe>'});
      }
      if(hostname!=='clipi.local')return route.abort();
      if(pathname==='/room')return route.fulfill({contentType:'text/html',body:readFileSync(new URL('../../index.html',import.meta.url))});
      if(bundle.has(pathname))return route.fulfill({contentType:pathname.endsWith('.js')?'application/javascript':'text/css',body:Buffer.from(bundle.get(pathname))});
      if(route.request().method()==='POST'&&route.request().postDataJSON()?.op==='supervisorStart'){
        receiveStart(route);
        return;
      }
      return route.fulfill({json:pathname==='/active-rooms'?{rooms:[]}:{clips:[],invites:[],events:[]}});
    });
    for(const [index,type] of ['audio','video'].entries()){
      const pendingStart=new Promise(resolve=>{receiveStart=resolve});
      await page.goto('https://clipi.local/room');
      await page.locator('.clipi-feed-live').click();
      await page.locator('[data-clipi-page="liveOptions"]').getByRole('button').nth(index+1).click();
      const rooms=page.locator('[data-clipi-page="rooms"]');
      const start=rooms.locator('[role="button"][aria-busy="false"]');
      await start.click();
      const stage=page.getByTestId('room-opening-stage');
      await stage.waitFor();
      assert.equal(await stage.locator('[data-testid^="room-mic-"]').count(),type==='audio'?9:0);
      if(type==='audio'){
        for(let slot=0;slot<9;slot++){
          const seat=stage.getByTestId('room-mic-'+slot);
          const plus=seat.getByText('+',{exact:true});
          await plus.waitFor();
          assert.doesNotMatch(await seat.innerText(),/[0-9٠-٩]/);
          const centered=await plus.evaluate(glyph=>{
            const mark=glyph.getBoundingClientRect(),circle=glyph.parentElement.getBoundingClientRect();
            return Math.abs(mark.x+mark.width/2-(circle.x+circle.width/2))<1&&
              Math.abs(mark.y+mark.height/2-(circle.y+circle.height/2))<1;
          });
          assert.ok(centered,'The plus must be centered in the microphone circle');
        }
      }
      assert.doesNotMatch(await stage.innerText(),/connecting|ready to connect/i);
      await stage.getByRole('button',{name:'Back'}).click();
      await stage.waitFor({state:'hidden'});
      const route=await pendingStart;
      await route.fulfill({json:{ok:true}});
      await start.waitFor();
    }
    for(const policy of ['camera-only','mic-only','with-both']){
      await page.goto('https://clipi5129.pinet.com/'+policy);
      const embedded=page.frameLocator('iframe');
      await embedded.locator('.clipi-feed-live').click();
      const app=policy==='with-both'?embedded:page;
      await app.locator('[data-clipi-page="liveOptions"]').waitFor();
      assert.equal(new URL(page.url()).hostname,policy==='with-both'?'clipi5129.pinet.com':'clipi.local');
    }
    console.log('PASS Go Live keeps an enabled PiNet frame and opens the direct broadcast screen when the frame blocks camera or microphone access');
    console.log('PASS audio seats and video stage appear before the create request completes, with a working back button');
  }finally{await page.close()}
}

async function checkSavedPhoto(browser,bundle){
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,userAgent:'Mozilla/5.0 PiBrowser'});
  let saved=null;
  try{
    await page.addInitScript(()=>localStorage.setItem('clipi.language.v2','en'));
    await page.route('**/*',route=>{
      const {hostname,pathname}=new URL(route.request().url());
      if(!['clipi.local','clipi-mainnet.liddawiw.workers.dev'].includes(hostname))return route.abort();
      if(pathname==='/room')return route.fulfill({contentType:'text/html',body:readFileSync(new URL('../../index.html',import.meta.url))});
      if(bundle.has(pathname))return route.fulfill({contentType:pathname.endsWith('.js')?'application/javascript':'text/css',body:Buffer.from(bundle.get(pathname))});
      const input=route.request().postDataJSON();
      if(input?.op==='profilePhotoSave'){
        assert.match(input.avatar,/^data:image\/jpeg;base64,/);
        assert.ok(input.thumbnail.length<=36000);
        saved=input.avatar;
        return route.fulfill({json:{saved:true}});
      }
      if(input?.op==='profilePhotoRead')return route.fulfill({json:{avatar:saved}});
      const fixtures={read:{number:'1234567'},shortList:{clips:[]},shortProfileList:{clips:[]}};
      return route.fulfill({json:pathname==='/active-rooms'?{rooms:[]}:(fixtures[input?.op]??{})});
    });
    await page.goto('https://clipi.local/room?open=account');
    const button=page.getByRole('button',{name:'Choose a photo',exact:true});
    const selected=page.waitForEvent('filechooser');
    await button.click();
    await (await selected).setFiles(new URL('../../assets/live-studio.jpg',import.meta.url).pathname);
    const picture=button.locator('img.clipi-account-portrait');
    await picture.waitFor();
    assert.equal(await picture.getAttribute('src'),saved);
    await page.reload();
    await page.locator('.clipi-dock').getByRole('tab').nth(4).click();
    await picture.waitFor();
    assert.equal(await picture.getAttribute('src'),saved);
    console.log('PASS a Pi profile photo is saved and reloads from the server');
  }finally{await page.close();}
}

export async function checkRoomParticipantVisits(browser,{verifyEntrance=true}={}){
  const bundle=await buildAppFixture(true);
  for(const [type,withPk] of [['audio',false],['video',false],['video',true]]){
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,userAgent:'Mozilla/5.0 PiBrowser'});
    const host='test-'+type,roomId='cover-'+type,guest='pi:room-guest',viewer='pi:layout-fixture';
    const calls=[],profiles=[],marketCalls=[];
    let sessionTotal=125;
    const people=[{uid:host,name:'Host '+type,seat:0},{uid:guest,name:'Room Guest',seat:1},{uid:viewer,name:'Viewer',seat:0,ride:17}];
    const pk=withPk?{id:'pk',state:'active',fromRoom:roomId,toRoom:'other',fromUid:host,toUid:'opponent',
      expires:130,serverTime:10,firstName:'Host video',secondName:'Opponent'}:null;
    const state={people,pk,chat:[{id:'chat',userUid:guest,userName:'Room Guest',text:'Visible during the entrance'}],lockedSlots:[],micFree:true,supportBalance:0,
      media:{token:'fixture',serverUrl:'wss://fixture.example',canPublish:false}};
    try{
      await page.addInitScript(()=>{localStorage.setItem('clipi.language.v2','en');window.mediaMounts=0;window.mediaUnmounts=0;});
      await page.route('**/*',route=>{
        const {hostname,pathname}=new URL(route.request().url());
        if(!['clipi.local','clipi-mainnet.liddawiw.workers.dev'].includes(hostname))return route.abort();
        if(pathname==='/room')return route.fulfill({contentType:'text/html',body:readFileSync(new URL('../../index.html',import.meta.url))});
        if(bundle.has(pathname))return route.fulfill({contentType:pathname.endsWith('.js')?'application/javascript':'text/css',body:Buffer.from(bundle.get(pathname))});
        const input=route.request().postDataJSON();
        if(pathname==='/entrance-fx/v3/royal-ocean-liner.webp'){
          return route.fulfill({contentType:'image/webp',body:readFileSync(new URL('../../assets/entrances/royal-ocean-liner.webp',import.meta.url))});
        }
        if(pathname==='/token')return route.fulfill({json:state.media});
        if(pathname==='/room-control'){
          calls.push(input);
          if(input.op==='micPortraits')return route.fulfill({json:{portraits:[{uid:guest,avatar:'🦊'}]}});
          if(input.op==='giftRecipient')return route.fulfill({json:{recipient:{uid:guest,avatar:'🦊'}}});
          if(input.op==='hostCard')return route.fulfill({json:{profileName:'Host '+type,roomTotal:900,sessionTotal}});
          if(input.op==='pkMedia')return route.fulfill({json:{...state.media,uid:'opponent'}});
          return route.fulfill({json:state});
        }
        if(input?.op==='shortProfileSocial'){
          profiles.push(input.owner);
          return route.fulfill({json:{displayName:people.find(p=>p.uid===input.owner)?.name,number:'7654321'}});
        }
        if(input?.op==='marketList'){
          marketCalls.push(input);
          return route.fulfill({json:{products:[{id:'listing',title:'Community listing',price:5000000}]}});
        }
        const fixtures={profilePhotoRead:{avatar:null},read:{number:'1234567'},shortList:{clips:[]},shortProfileList:{clips:[]}};
        return route.fulfill({json:pathname==='/active-rooms'?{rooms:[roomId]}:(fixtures[input?.op]??{})});
      });
      await page.goto('https://clipi.local/room?room='+roomId);
      const seat=type==='audio'?page.getByTestId('room-mic-1'):page.getByTestId('room-video-guest-profile');
      const visit=page.getByRole('button',{name:'Visit profile',exact:true});
      const back=page.getByRole('button',{name:'Back to room',exact:true});
      const profile=page.locator('[data-clipi-page="shortAuthor"]');
      const expectedMounts=withPk?2:1;
      await page.waitForFunction(count=>window.mediaMounts===count,expectedMounts);
      const shop=page.getByTestId('room-header').getByRole('button',{name:'Shop',exact:true});
      assert.equal(await shop.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(20, 93, 72)');
      if(verifyEntrance){
      const ship=page.locator('.clipi-entry-in-room[data-ride="17"][data-playing]');
      await ship.waitFor();
      assert.equal(await ship.locator('.clipi-entry-backdrop,.clipi-entry-scenery,video').count(),0);
      assert.equal(await ship.evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)');
      }
      await page.getByTestId('room-chat-feed').getByText(/Visible during the entrance/).waitFor();
      const close=await page.getByTestId('room-close').boundingBox();
      assert.ok(close.x<=12,'Exit must be at the left edge');
      const viewers=await page.getByTestId('room-viewers').boundingBox();
      assert.ok(viewers.x>close.x,'Viewer count follows exit');
      assert.equal(await page.getByTestId('room-live-badge').count(),type==='video'?1:0);
      if(type==='video')assert.ok((await page.getByTestId('room-live-badge').boundingBox()).x>viewers.x);
      const overflow=page.getByTestId('room-overflow');
      const dots=await overflow.boundingBox();
      assert.ok(dots.x>viewers.x&&Math.abs(dots.y-close.y)<2,'Overflow sits in the same header row after viewers');
      assert.equal(await page.getByTestId('room-header').getByRole('button',{name:'Minimize room',exact:true}).count(),0);
      await overflow.click();
      await page.getByRole('button',{name:'Minimize room',exact:true}).waitFor();
      await page.getByRole('button',{name:'Close',exact:true}).click();

      await page.getByTestId('room-session-diamonds').getByText(/💎 125/).waitFor();
      if(type==='audio')assert.equal(await page.locator('[data-testid^="room-mic-"][role="button"]').filter({has:page.locator('[data-royal-mic]')}).count(),9);

      if(process.env.CLIPI_ROYAL_QA_SCREENSHOTS&&!withPk)await page.screenshot({path:'/tmp/royal-'+type+'.png',animations:'disabled'});
      assert.ok(calls.some(call=>call.op==='hostCard'&&call.sessionTotal===true));
      if(!withPk){
        sessionTotal=175;
        state.giftEvents=[{id:2,nonce:'fixture-next-gift',sender:guest,recipient:host,gift:'rose',total:50}];
        await page.getByTestId('room-session-diamonds').getByText(/💎 175/).waitFor();
      }

      await shop.click();
      const market=page.locator('[data-clipi-page="marketplace"]');
      await market.getByRole('button',{name:/Community listing/}).waitFor();
      assert.equal(marketCalls.at(-1).seller,undefined);
      await market.getByRole('button',{name:'Back to room',exact:true}).click();
      await shop.waitFor();
      assert.deepEqual(await page.evaluate(()=>[window.mediaMounts,window.mediaUnmounts]),[expectedMounts,0]);
      if(withPk){
        console.log('PASS opening the market from PK preserves both media connections');
        continue;
      }
      await seat.click();
      const selectedProfile=page.waitForResponse(response=>response.request().postDataJSON()?.op==='shortProfileSocial');
      await visit.click();
      await profile.getByRole('heading',{name:'Room Guest',exact:true}).waitFor();
      await selectedProfile;
      assert.equal(profiles.at(-1),guest);
      const nextPoll=page.waitForRequest(request=>request.url().endsWith('/room-control')&&request.postDataJSON()?.op==='poll');
      await nextPoll;
      assert.deepEqual(await page.evaluate(()=>[window.mediaMounts,window.mediaUnmounts]),[expectedMounts,0]);
      await back.click();
      await seat.waitFor();
      if(type==='video'){
        await page.getByTestId('room-host-name').click();
        await visit.click();
        await profile.getByRole('heading',{name:'Host video',exact:true}).waitFor();
        await back.click();
        await seat.waitFor();
      }
      const initial=calls.find(request=>request.op==='join');
      assert.ok(calls.some(request=>request.op==='poll'&&request.session===initial.session));
      assert.equal(calls.filter(request=>request.op==='join').length,1);
      assert.equal(calls.filter(request=>request.op==='leave').length,0);
      assert.deepEqual(await page.evaluate(()=>[window.mediaMounts,window.mediaUnmounts]),[expectedMounts,0]);
      console.log('PASS visiting a '+type+' participant and returning preserves the room visit and media connections');
    }finally{await page.close();}
  }
}

export async function checkNavigation(browser) {
  const bundle=await buildAppFixture();
  await checkPiAccountGuide(browser,bundle);
  await checkSavedPhoto(browser,bundle);
  await checkRoomParticipantVisits(browser);
  await checkButtonSelection(browser);
  await checkRoomOpening(browser,bundle);
  for (const [width, height, lang] of [
    [390, 844, 'ar'],
    [360, 640, 'en'],
    [844, 390, 'ar']
  ]) {
    const p = await browser.newPage({
      viewport: { width, height },
      locale: 'ar-JO',
      isMobile: true,
      userAgent: lang==='en'?'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15':'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36',
      hasTouch: true
    });
    p.setDefaultTimeout(12000);
    await p.addInitScript(
      (l) => {
        if (!new URLSearchParams(location.search).has('firstVisit') && !localStorage.getItem('clipi.language.v2')) {
          localStorage.setItem('clipi.language.v2', l);
        }
      },
      lang
    );
    const errors = [];
    let numberOrder;
    const numberOffer={number:'2455403',cost:1250,days:7};
    const replacement={number:'2455503',cost:1250,days:7};
    p.on('pageerror', (e) => {
      errors.push(e.message);
    });
    await p.route('**/*', async (route) => {
      const url = new URL(route.request().url()),
        name = url.pathname;
      const send = (contentType, body) => route.fulfill({ contentType, body });
      if (url.hostname !== 'clipi.local' && url.hostname !== 'clipi-mainnet.liddawiw.workers.dev') return route.abort();
      if (name === '/room')
        return send(
          'text/html',
          readFileSync(new URL('../../index.html', import.meta.url))
        );
      if (bundle.has(name))
        return send(
          name.endsWith('.js') ? 'application/javascript' : 'text/css',
          Buffer.from(bundle.get(name))
        );
      if(name==='/shorts/media/navigation-fixture')return send('video/mp4',readFileSync(new URL('fixtures/playback.mp4',import.meta.url)));
      if(name.startsWith('/game-art/'))return send('image/jpeg',readFileSync(new URL('../../assets/arena/'+path.basename(name),import.meta.url)));
      if(name.startsWith('/room-covers/'))return send('image/jpeg',readFileSync(new URL('../../assets/arena/ludo.jpg',import.meta.url)));
      const input = route.request().postDataJSON();
      const op = input?.op;
      if(op==='buy')numberOrder=input;
      const fixtures = {
        shortList: { clips: [{id:'navigation-fixture',owner:'creator',name:'Test creator'}] },
        shortState: { social: true, likes: 0, commentCount: 0 },
        shortProfileList: { clips: [], nextCursor: null },
        roomInviteInbox: { invites: [] },
        read: {number:'1234567',balance:1500,offers:[numberOffer]},
        buy: {number:numberOffer.number,balance:250,offers:[replacement]},
        wallet: { diamonds: 0, history: [] },
        dmInbox: { threads: [], next: null },
        marketList: {products:[{id:'listing',title:'Community listing',price:5000000}]},
        shortSocialStats: {},
        shortIdentity: {}
      };
      return route.fulfill({
        json: name === '/active-rooms' ? { rooms: ['cover-video','cover-audio'],tags:Object.fromEntries(['audio','video'].map(type=>['cover-'+type,{cover:'6f6e492b-b5ee-4db2-b76d-1d78e7e238d8'}])), supportRoom: {id:'clipi-admin-help',cover:'6f6e492b-b5ee-4db2-b76d-1d78e7e238d8'} } : (fixtures[op] ?? {})
      });
    });
    await p.goto('https://clipi.local/room?signedOut=1&firstVisit=1');
    await p.getByRole('button', {name: /Change language.*English/}).waitFor();
    assert.match(await p.getByRole('link', {name: 'Continue in Pi Browser'}).getAttribute('href'), /^https:\/\/clipi5129\.pinet\.com\/room/);
    assert.equal(await p.getByRole('button', {name: 'Sign in with email', exact:true}).count(), 0);
    await p.goto('https://clipi.local/room?emailSession=1&firstVisit=1');
    assert.match(await p.getByRole('link', {name: 'Continue in Pi Browser'}).getAttribute('href'), /^https:\/\/clipi5129\.pinet\.com\/room/);
    assert.equal(await p.locator('input[type=password]').count(), 0);
    await p.goto('https://clipi.local/room?legacyLinkedSession=1&firstVisit=1');
    await p.getByRole('link', {name: 'Continue in Pi Browser'}).waitFor();
    assert.equal(await p.locator('.clipi-dock').count(),0);
    console.log('PASS signed-out, email, and legacy linked sessions cannot open a Pi profile without Pi sign-in');
    await p.goto('https://clipi.local/room');
    const root = p.locator('[data-clipi-page]'),
      dock = p.locator('.clipi-dock'),
      home = () => dock.getByRole('tab').nth(0).click();
    const shop=p.locator('.clipi-feed-header .clipi-market-shortcut');
    assert.equal(await shop.evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)');
    await shop.click();
    const market=p.locator('[data-clipi-page="marketplace"]');
    await market.getByRole('button',{name:/Community listing/}).waitFor();
    await home();
    await shop.waitFor();
    const pageFull = async (name) => {
      await p.locator('[data-clipi-page="' + name + '"]').waitFor();
      for (const element of [root, root.locator(':scope > :first-child')]) {
        const box = await element.boundingBox();
        assert.ok(
          box &&
            box.x === 0 &&
            box.y === 0 &&
            Math.abs(box.width - width) < 1 &&
            Math.abs(box.height - height) < 1,
          JSON.stringify({ name, box, width, height })
        );
      }
      if (name !== 'home') {
        assert.equal(
          await p.locator('.clipi-feed-shell,.clipi-video-settings').count(),
          0
        );
      }
    };
    await pageFull('home');
    const downloadLabel=lang==='en'?'Download the app':'حمّل التطبيق';
    const downloadButton=p.getByRole('button',{name:downloadLabel,exact:true});
    assert.equal(await downloadButton.count(),0);
    assert.equal(await p.locator('a[href^="/device-install/"]').count(),0);
    const liveButton=p.locator('.clipi-feed-live');
    const [liveBox,stageBox]=await Promise.all([liveButton,p.locator('.clipi-feed-stage')].map(el=>el.boundingBox()));
    assert.ok(Math.abs(stageBox.x+stageBox.width-liveBox.x-liveBox.width)<=12);
    assert.equal(await liveButton.evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)');

    await p.locator('.action-more').click();
    await p.waitForFunction(() => {
      const v = document.querySelector('video');
      return v && !v.paused && v.currentTime > 0.12;
    });
    const sheet = p.locator('.clipi-video-settings .clipi-feed-sheet'),
      b = await sheet.boundingBox();
    assert.ok(
      b.y >= height * 0.52 - 1 &&
        b.height <= height * 0.48 + 1 &&
        b.y + b.height >= height - 1
    );
    const v = await p.locator('video').first().elementHandle(),
      frames = await v.evaluate(
        (e) => e.getVideoPlaybackQuality().totalVideoFrames
      );
    await p.waitForFunction(
      ({ v, frames }) =>
        v === document.querySelector('video') &&
        !v.paused &&
        v.getVideoPlaybackQuality().totalVideoFrames > frames,
      { v, frames }
    );
    await sheet.locator('header button').click();
    const inboxLabel=lang==='ar'?'الرسائل':'Messages';
    const inbox=root.getByRole('button',{name:inboxLabel,exact:true});
    const myVideos=dock.getByRole('tab',{name:lang==='ar'?'فيديوهاتي':'My videos',exact:true});
    const dockBox=await dock.boundingBox();
    assert.ok(dockBox.y+dockBox.height>=height-1);
    assert.equal(await dock.getByRole('tab').count(),5);
    assert.equal(await dock.getByRole('tab',{name:lang==='ar'?'الإشعارات':'Notifications',exact:true}).count(),0);
    const uploadBox=await dock.locator('[data-create="true"]').boundingBox();
    assert.ok(Math.abs(uploadBox.x+uploadBox.width/2-(dockBox.x+dockBox.width/2))<2);
    const shopLabel=lang==='ar'?'المتجر':'Shop';
    assert.equal(await dock.getByRole('tab',{name:/Shop|Store|المتجر/}).count(),0);
    assert.equal(await root.getByRole('tab',{name:inboxLabel,exact:true}).count(),0);
    assert.ok(await myVideos.locator('svg path').getAttribute('d'));
    await myVideos.click();
    await pageFull('myVideos');
    await dock.getByRole('tab').first().click();
    await pageFull('home');
    await inbox.click();
    await pageFull('messages');
    await p.locator('.clipi-direct header').getByText(inboxLabel,{exact:true}).waitFor();
    await p.locator('.clipi-direct header button').click();
    await pageFull('home');
    for (const [i, name] of [
      [4, 'profile'],
      [1, 'rooms'],
      [2, 'uploadShort']
    ]) {
      await dock.getByRole('tab').nth(i).click();
      if (name === 'uploadShort') await root.locator('video[playsinline]').waitFor();
      await pageFull(name);
      if(name==='profile'){
        assert.equal(await root.getByRole('button',{name:inboxLabel,exact:true}).count(),0);
        await root.getByRole('button',{name:shopLabel}).click();
        await pageFull('store');
        await root.getByRole('tab',{name:lang==='ar'?'أرقام مميزة':'Special IDs'}).click();
        const buy=lang==='ar'?'شراء':'Buy';
        const offer=root.getByText(numberOffer.number,{exact:true});
        await offer.locator('..').getByRole('button',{name:buy,exact:true}).click();
        const confirmation=root.getByText(lang==='ar'?/تأكيد شراء الرقم.*7 أيام/:/Confirm ID purchase.*Valid for 7 days/);
        await confirmation.waitFor();
        assert.equal(numberOrder,undefined);
        await confirmation.locator('..').getByRole('button',{name:buy,exact:true}).click();
        await root.getByText(replacement.number,{exact:true}).waitFor();
        assert.deepEqual(numberOrder,{op:'buy',number:numberOffer.number,days:7,custom:false});
        assert.equal(await offer.count(),0);
      }
      if(name==='rooms'){
        await root.getByRole('button',{name:lang==='ar'?/غرفة أدمن كليبي/:/Clipi Admin Room/}).waitFor();
        for(const type of ['audio','video']){
          await p.getByText('Cover fixture '+type,{exact:true}).waitFor();
          await p.waitForFunction(id=>Array.from(document.querySelectorAll('img')).some(img=>img.src.includes('/room-covers/'+id+'/')&&img.complete&&img.naturalWidth>0),'cover-'+type);
        }
      }
      if (name === 'uploadShort') {
        assert.equal(await p.locator('.clipi-feed-shell video').count(), 0);
        await p
          .getByRole('button', {
            name: lang === 'ar' ? 'رجوع' : 'Back',
            exact: true
          })
          .click();
      } else await home();
    }
    for (const i of [0, 1]) {
      await p.locator('.clipi-feed-live').click();
      await pageFull('liveOptions');
      const options = root.getByRole('button');
      assert.equal(await options.count(), 3);
      await options.nth(i + 1).click();
      await pageFull('rooms');
      const roomTabs = root.getByRole('tablist').first().getByRole('tab');
      assert.equal(
        await roomTabs.nth(i + 1).getAttribute('aria-selected'),
        'true'
      );
      const help=root.getByRole('button',{name:lang==='ar'?/غرفة أدمن كليبي/:/Clipi Admin Room/});
      await help.waitFor();
      if(lang==='ar'){

          const search=root.getByRole('textbox',{name:'ابحث بالاسم أو معرّف الغرفة'});
          await search.fill('no-room-matches-this-search');
          assert.ok(await help.isVisible());
          assert.equal(await help.evaluate(el=>el.compareDocumentPosition(el.ownerDocument.querySelector('[aria-label="ابحث بالاسم أو معرّف الغرفة"]')) & Node.DOCUMENT_POSITION_FOLLOWING),4);
          await search.fill('');
          assert.ok((await help.innerText()).includes('٢٤ ساعة'));
          assert.equal(await help.locator('img').count(),1);
          assert.match(await help.locator('img').getAttribute('src'),/\/room-covers\/clipi-admin-help\/6f6e492b-b5ee-4db2-b76d-1d78e7e238d8\.jpg$/);
      }
      await home();
    }
    await p.locator('.clipi-feed-live').click();
    await root.getByRole('button').first().click();
    await pageFull('home');
    await checkLoginLanguages(p, lang);
    assert.deepEqual(errors, []);
    console.log(
      'PASS',
      width,
      height,
      lang,
      'settings',
      b.height,
      'advancing frames, all tabs, live audio + video and back'
    );
    await p.close();
  }
}

async function checkLoginLanguages(page, initialLanguage) {
  await page.goto('https://clipi.local/room?signedOut=1');
  const trigger = page.locator('.clipi-language-trigger');
  const sheet = page.getByRole('dialog'), list = sheet.locator('.clipi-language-options');
  if (initialLanguage !== 'ar') {
    await trigger.click();
    await sheet.getByRole('button', {name:'العربية',exact:true}).click();
    await sheet.waitFor({state:'hidden'});
  }
  await trigger.scrollIntoViewIfNeeded();
  const before=await trigger.boundingBox();
  await trigger.click();
  await sheet.waitFor();
  const bounds=await sheet.boundingBox(),field=await trigger.boundingBox();
  assert.ok(bounds.y>=0&&bounds.x>=0&&bounds.width<=260);
  assert.ok(bounds.y+bounds.height<=page.viewportSize().height+1);
  assert.ok(Math.abs(before.y-field.y)<2,'Opening the picker moved the language field');
  await list.getByRole('button',{name:'العربية',exact:true,pressed:true}).waitFor();
  assert.ok(await list.evaluate(el=>el.scrollHeight>el.clientHeight));
  await list.getByRole('button',{name:'English',exact:true}).click();
  await sheet.waitFor({state:'hidden'});
  const english=page.getByRole('button',{name:/Change language/});
  await english.waitFor();
  await page.reload();
  await english.click();
  await sheet.getByRole('button',{name:'العربية',exact:true}).click();
  await page.getByRole('button',{name:/تغيير اللغة/}).waitFor();
  await trigger.click();
  await page.keyboard.press('Escape');
  await sheet.waitFor({state:'hidden'});
  assert.equal(await page.evaluate(()=>localStorage.getItem('clipi.language.v2')),'ar');
  console.log('PASS floating language list, immediate selection, reload and dismissal');
}

/** Targeted regression for control-only long press/repeated taps in the actual Pi app entry. */
export async function checkButtonSelection(browser){
  const bundle=await buildAppFixture(true);
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,
    userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) PiBrowser'});
  page.setDefaultTimeout(14000);
  const guest='pi:room-guest',viewer='pi:layout-fixture',host='test-audio';
  const message={id:'chat',userUid:guest,userName:'Room Guest',text:'A real copyable room message',photoId:'fixture-photo'};
  const pinned={id:'pinned',userUid:guest,userName:'Room Guest',text:'Real pinned text'};
  const people=[{uid:host,name:'Host audio',seat:0},{uid:guest,name:'Room Guest',seat:1},{uid:viewer,name:'Viewer',seat:-1}];
  const state={people,chat:[message],pinned,lockedSlots:[],micFree:true,supportBalance:0,
    media:{token:'fixture',serverUrl:'wss://fixture.example',canPublish:false}};
  const photo='data:image/jpeg;base64,'+readFileSync(new URL('../../assets/live-studio.jpg',import.meta.url)).toString('base64');
  const sent=[];const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
    await page.addInitScript(()=>{localStorage.setItem('clipi.language.v2','en');window.mediaMounts=0;window.mediaUnmounts=0;});
    await page.route('**/*',route=>{
      const {protocol,hostname,pathname}=new URL(route.request().url());
      // WebKit exposes local object URLs to interception. Do not abort the
      // actual selected file before the image decoder can read it.
      if(protocol==='blob:')return route.continue();
      if(!['clipi.local','clipi-mainnet.liddawiw.workers.dev'].includes(hostname))return route.abort();
      if(pathname==='/room')return route.fulfill({contentType:'text/html',body:readFileSync(new URL('../../index.html',import.meta.url))});
      if(bundle.has(pathname))return route.fulfill({contentType:pathname.endsWith('.js')?'application/javascript':'text/css',body:Buffer.from(bundle.get(pathname))});
      const input=route.request().postDataJSON();
      if(pathname==='/token')return route.fulfill({json:state.media});
      if(pathname==='/room-control'){
        if(input?.op==='message'){sent.push(input);return route.fulfill({json:state});}
        if(input?.op==='roomPhoto')return route.fulfill({json:{photo}});
        if(input?.op==='hostCard')return route.fulfill({json:{profileName:'Host audio',roomTotal:0,avatar:photo}});
        if(input?.op==='micPortraits')return route.fulfill({json:{portraits:[{uid:guest,avatar:photo}]}});
        if(input?.op==='giftRecipient')return route.fulfill({json:{recipient:{uid:guest,avatar:photo}}});
        return route.fulfill({json:state});
      }
      if(input?.op==='shortProfileSocial')return route.fulfill({json:{displayName:'Room Guest',number:'7654321'}});
      const fixtures={profilePhotoRead:{avatar:null},read:{number:'1234567',offers:[{number:'7777777',cost:600,days:7}],owned:['1234567'],balance:5000},shortList:{clips:[]},shortProfileList:{clips:[]}};
      return route.fulfill({json:pathname==='/active-rooms'?{rooms:['cover-audio']}:(fixtures[input?.op]??{})});
    });
    await page.goto('https://clipi.local/room?room=cover-audio');
    const seat=page.getByTestId('room-mic-1');
    const comment=page.getByTestId('room-chat-feed').getByText(message.text,{exact:true});
    const pin=page.getByText(pinned.text,{exact:true});
    await comment.waitFor();await pin.waitFor();
    const computed=node=>node.evaluate(el=>getComputedStyle(el).userSelect);
    const prevented=(node,type)=>node.evaluate((el,t)=>!el.dispatchEvent(new Event(t,{bubbles:true,cancelable:true})),type);
    const name=seat.getByText('Room Guest',{exact:true});
    assert.equal(await computed(name),'none','selectable-marked username is still protected on a microphone action');
    for(const type of ['contextmenu','dragstart','selectstart'])assert.equal(await prevented(name,type),true);
    for(const text of [comment,pin]){
      assert.equal(await computed(text),'text','actual room message stays selectable outside buttons');
      assert.equal(await prevented(text,'selectstart'),false);
    }
    const speaker=page.getByRole('button',{name:/^(Mute|Unmute) room audio$/});
    for(let i=0;i<4;i++){
      const label=await speaker.getAttribute('aria-label');
      await speaker.tap();
      await page.getByRole('button',{name:label==='Mute room audio'?'Unmute room audio':'Mute room audio',exact:true}).waitFor();
    }
    assert.equal(await page.evaluate(()=>window.getSelection()?.toString()||''),'');
    const before=await speaker.getAttribute('aria-label');
    await speaker.focus();await page.keyboard.press('Enter');
    await page.getByRole('button',{name:before==='Mute room audio'?'Unmute room audio':'Mute room audio',exact:true}).waitFor();
    const thumb=page.locator('.clipi-chat-photo-open img').first();await thumb.waitFor();
    assert.equal(await computed(thumb),'none');assert.equal(await prevented(thumb,'dragstart'),true);assert.equal(await prevented(thumb,'contextmenu'),true);
    await thumb.click();
    const image=page.locator('.clipi-chat-photo-dialog[open] img');await image.waitFor();
    assert.equal(await prevented(image,'contextmenu'),false,'full actual photo stays shareable');
    assert.equal(await prevented(image,'dragstart'),false);
    await page.locator('.clipi-chat-photo-dialog[open] button').click();
    const input=page.getByRole('textbox',{name:'Room comment',exact:true});
    await input.fill('Editable text');assert.equal(await computed(input),'text');assert.equal(await prevented(input,'contextmenu'),false);
    await input.evaluate(el=>{el.focus();el.setSelectionRange(0,8);});
    assert.equal(await input.evaluate(el=>el.value.slice(el.selectionStart,el.selectionEnd)),'Editable');
    await input.evaluate(el=>{el.setSelectionRange(0,0);el.blur();});
    // The real single-file control must open directly from a tap. Focus can
    // return before native iOS finishes importing a photo; it must not cancel.
    await input.fill('');
    let picker=page.getByLabel('Attach photo',{exact:true});
    await picker.waitFor();
    assert.equal(await picker.getAttribute('multiple'),null);
    const chooserPromise=page.waitForEvent('filechooser');
    await picker.tap();
    const chooser=await chooserPromise;
    assert.equal(chooser.isMultiple(),false);
    await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
    await page.waitForTimeout(750);
    await chooser.setFiles(new URL('../../assets/live-studio.jpg',import.meta.url).pathname);
    const preview=page.getByRole('button',{name:'Remove attachment',exact:true});
    await preview.waitFor();
    await preview.click();
    picker=page.getByLabel('Attach photo',{exact:true});
    await picker.setInputFiles(new URL('../../assets/live-studio.jpg',import.meta.url).pathname);
    await preview.waitFor();
    await page.getByRole('button',{name:'Send comment',exact:true}).click();
    await page.waitForFunction(()=>!document.querySelector('[aria-label="Remove attachment"]'));
    assert.equal(sent.length,1);
    assert.equal(sent[0].text,'');
    assert.ok(/^data:image\/jpeg;base64,/.test(sent[0].photo));
    assert.ok(sent[0].photo.length<=409623);
    await picker.evaluate(el=>el.dispatchEvent(new Event('cancel',{bubbles:true})));
    await input.fill('Still works after cancelling');
    await page.getByRole('button',{name:'Send comment',exact:true}).click();
    await page.waitForFunction(()=>!document.querySelector('[aria-label="Room comment"]')?.value);
    assert.equal(sent.length,2);
    assert.equal(sent[1].text,'Still works after cancelling');
    assert.equal(sent[1].photo,undefined);
    console.log('PASS room native single-file selection, late import, remove/reselect, actual photo send and cancel/text send');
    const stickerPicker=page.getByTestId('chat-sticker-picker');
    await stickerPicker.tap();
    await page.getByRole('button',{name:'😂',exact:true}).tap();
    assert.equal(await input.inputValue(),'😂');
    await input.fill('');
    await stickerPicker.tap();
    await page.getByRole('tab',{name:'Stickers',exact:true}).tap();
    const stickerButton=page.locator('[data-testid^="sticker-"]').first();
    const stickerId=(await stickerButton.getAttribute('data-testid')).slice(8);
    await stickerButton.tap();
    const stickerDraft=page.getByRole('button',{name:'Remove sticker',exact:true});
    await stickerDraft.waitFor();
    await page.getByRole('button',{name:'Send comment',exact:true}).tap();
    await stickerDraft.waitFor({state:'detached'});
    assert.equal(sent.length,3);
    assert.equal(sent[2].text,'');
    assert.equal(sent[2].stickerId,stickerId);
    assert.equal(sent[2].photo,undefined);
    console.log('PASS real Pi room emoji selection and sticker preview/send after photo and text sends');

    // Pinned message has a separate action to preserve native selection.
    await page.getByRole('button',{name:'More',exact:true}).click();
    await page.getByRole('button',{name:'Copy message',exact:true}).waitFor();
    await page.getByRole('button',{name:'Copy name',exact:true}).waitFor();
    await page.getByRole('button',{name:'Cancel',exact:true}).click();
    const legal=page.getByRole('button',{name:/Privacy Policy/i});
    await legal.click();
    const policyText=page.locator('[data-clipi-selectable="true"]').filter({hasText:/Privacy Policy/i}).first();
    await policyText.waitFor();assert.equal(await computed(policyText),'text');
    await page.getByRole('button',{name:'Close',exact:true}).click();
    await seat.click();await page.getByRole('button',{name:'Visit profile',exact:true}).click();
    const profile=page.locator('[data-clipi-page="shortAuthor"]');
    await profile.waitFor();assert.equal(await computed(profile.getByText('Room Guest',{exact:true}).last()),'text');
    const number=profile.getByText('7654321',{exact:true});await number.waitFor();assert.equal(await computed(number),'text');
    assert.equal(await computed(profile.getByRole('button',{name:'Copy ID',exact:true})),'none');
    // A valid explicitly marked identity and whole-document/cross-surface
    // WebKit-style ranges are deliberately different.
    await number.evaluate(el=>window.getSelection().selectAllChildren(el));
    await page.waitForFunction(()=>window.getSelection().toString()==='7654321');
    await page.evaluate(()=>window.getSelection().selectAllChildren(document.getElementById('app')));
    await page.waitForFunction(()=>window.getSelection().isCollapsed);
    await page.goto('https://clipi.local/room?open=account');
    await page.getByText('Special IDs',{exact:true}).last().click();
    const premium=page.getByLabel('Premium number',{exact:true});
    await premium.waitFor();
    await premium.fill('7654321');
    await premium.evaluate(el=>{el.focus();el.setSelectionRange(0,4)});
    assert.equal(await premium.evaluate(el=>el.value.slice(el.selectionStart,el.selectionEnd)),'7654');
    await premium.blur();
    const offer=page.getByText('7777777',{exact:true});await offer.waitFor();
    assert.equal(await computed(offer),'none');
    for(let i=0;i<4;i++)await offer.tap();
    assert.equal(await prevented(offer,'selectstart'),true);
    await offer.evaluate(el=>window.getSelection().selectAllChildren(document.getElementById('app')));
    // WebKit may retain an empty geometric range when all descendant text is
    // unselectable; only actual visible/copied content matters.
    await page.waitForFunction(()=>window.getSelection().isCollapsed||!window.getSelection().toString());
    await page.goto('https://clipi.local/room?open=games');
    await page.getByText('Moon Valley Rally',{exact:true}).click();
    const garage=page.locator('.rally-garage');await garage.waitFor();
    await garage.getByRole('button',{name:'Import challenge',exact:true}).click();
    const challenge=garage.locator('.rally-import input');await challenge.fill('selectable-test');
    await challenge.evaluate(el=>{el.focus();el.setSelectionRange(0,10)});
    assert.equal(await challenge.evaluate(el=>el.value.slice(el.selectionStart,el.selectionEnd)),'selectable');
    await challenge.blur();
    await garage.locator('button.rally-primary').first().click();
    const race=page.locator('.rally-race');await race.waitFor();
    const left=race.locator('.rally-control-row button').nth(0),right=race.locator('.rally-control-row button').nth(1);
    for(const key of [left,right]){
      assert.equal(await computed(key),'none');
      for(let i=0;i<4;i++)await key.tap();
      assert.equal(await prevented(key,'contextmenu'),true);
      const pos=await key.boundingBox();await page.mouse.move(pos.x+pos.width/2,pos.y+pos.height/2);
      await page.mouse.down();await key.waitFor();
      assert.equal(await key.getAttribute('data-held'),'true');
      await page.waitForTimeout(750);
      await page.mouse.up();
      await page.waitForFunction(()=>!document.querySelector('.rally-control-row button[data-held=true]'));
      assert.equal(await page.evaluate(()=>window.getSelection().toString()),'');
    }
    await race.locator('.rally-hud').evaluate(el=>window.getSelection().selectAllChildren(el));
    await page.waitForFunction(()=>window.getSelection().isCollapsed||!window.getSelection().toString());
    console.log('PASS actual Special IDs and Rally entry, repeated taps, holds/releases, native select/callout guard, challenge edits and range containment');
    assert.equal(errors.length,0,errors.join('\n'));
    console.log('PASS complete Pi entry: repeated touch and keyboard actions, nested labels/images protected, room and pinned content, moderation, photo viewer, editor, policy and identity copy preserved');
  }finally{await page.close();}
}

/** Actual room entry with a confirmed fixture gift event, original owner film
 * with only its soundtrack normalized, and native video range playback. */
export async function checkWealthGateRoom(browser,{requireNativePlayback=true}={}){
  return checkFramedGiftRoom(browser,{
    id:'38a1d77d-86f6-4b42-a15d-7ce701714ae8',name:'بوابة الثراء',version:'wealth-gate-audio-v1',
    testId:'wealth-gate',width:720,height:1280,duration:16.1,requireNativePlayback,
  });
}

export async function checkFaresRoom(browser,{requireNativePlayback=true}={}){
  return checkFramedGiftRoom(browser,{
    id:'be136169-c7fb-4fcd-9790-19ebddaef384',name:'دخول الفارس',version:'fares-audio-v1',
    testId:'fares',width:512,height:910,duration:19.76,requireNativePlayback,
  });
}
async function checkFramedGiftRoom(browser,{id,name,version,testId,width,height,duration,requireNativePlayback=true}){
  const bundle=await buildAppFixture(true);
  const path='/custom-gift-media/'+id;
  const mediaPath=path+'?v='+version;
  const file=readFileSync(new URL('../../assets/gift-scenes/'+version+'.mp4',import.meta.url));
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 PiBrowser'});
  const roomId='cover-audio',host='test-audio',guest='pi:room-guest',viewer='pi:layout-fixture';
  const state={people:[{uid:host,name:'Host audio',seat:0},{uid:guest,name:'Room Guest',seat:1},{uid:viewer,name:'Viewer',seat:-1}],
    giftEvents:[],chat:[{id:1,userUid:guest,userName:'Room Guest',text:'Chat remains visible outside frame'}],lockedSlots:[],micFree:true,supportBalance:0,
    media:{token:'fixture',serverUrl:'wss://fixture.example',canPublish:false}};
  let filmRequests=0;const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
    await page.addInitScript(()=>{localStorage.setItem('clipi.language.v2','en');window.mediaMounts=0;window.mediaUnmounts=0;});
    await page.route('**/*',async route=>{
      const {hostname,pathname,search}=new URL(route.request().url());
      if(!['clipi.local','clipi-mainnet.liddawiw.workers.dev'].includes(hostname))return route.abort();
      if(pathname==='/room')return route.fulfill({contentType:'text/html',body:readFileSync(new URL('../../index.html',import.meta.url))});
      if(bundle.has(pathname))return route.fulfill({contentType:pathname.endsWith('.js')?'application/javascript':'text/css',body:Buffer.from(bundle.get(pathname))});
      if(pathname===path){
        filmRequests++;assert.equal(search,'?v='+version);
        const headers={'Content-Type':'video/mp4','Accept-Ranges':'bytes','Content-Length':String(file.length)};
        const range=/^bytes=(\d+)-(\d*)$/.exec(route.request().headers().range||'');
        if(range){
          const start=Number(range[1]),end=range[2]?Math.min(file.length-1,Number(range[2])):file.length-1;
          return route.fulfill({status:206,headers:{...headers,'Content-Range':`bytes ${start}-${end}/${file.length}`,'Content-Length':String(end-start+1)},body:file.subarray(start,end+1)});
        }
        return route.fulfill({status:200,headers,body:route.request().method()==='HEAD'?undefined:file});
      }
      const input=route.request().postDataJSON();
      if(pathname==='/token')return route.fulfill({json:state.media});
      if(pathname==='/room-control'){
        if(input?.op==='hostCard')return route.fulfill({json:{profileName:'Host audio',roomTotal:0,sessionTotal:0}});
        if(input?.op==='micPortraits')return route.fulfill({json:{portraits:[]}});
        return route.fulfill({json:state});
      }
      const fixtures={profilePhotoRead:{avatar:null},read:{number:'1234567'},shortList:{clips:[]},shortProfileList:{clips:[]}};
      return route.fulfill({json:pathname==='/active-rooms'?{rooms:[roomId]}:(fixtures[input?.op]??{})});
    });
    await page.goto('https://clipi.local/room?room='+roomId);
    const overflow=page.getByTestId('room-overflow');
    await overflow.waitFor();await overflow.tap();
    await page.getByRole('button',{name:'Minimize room',exact:true}).waitFor();
    await page.getByRole('button',{name:'Close',exact:true}).click();
    state.giftEvents=[{id:9,nonce:'fixture-wealth',sender:guest,senderName:'Room Guest',recipient:host,recipientName:'Host audio',
      gift:name,total:50,quantity:1,customGift:['🎁',name,50,id,'هدايا صغيرة',null,null,{path:mediaPath,mime:'video/mp4'}]}];
    const frame=page.getByTestId(testId+'-frame'),bottom=page.getByTestId('room-bottom-controls');
    await frame.waitFor({state:'attached'});
    const room=page.locator('[data-royal-room="audio"]');
    const [area,box,footer]=await Promise.all([room.boundingBox(),frame.boundingBox(),bottom.boundingBox()]);
    assert.ok(box.width>area.width*.9&&box.width<=area.width);
    assert.ok(box.height/(footer.y-area.y)>.72&&box.height/(footer.y-area.y)<=.81,'Frame takes approximately three quarters of usable room height');
    assert.ok(box.y+box.height<footer.y,'Gift never covers toolbar');
    assert.ok(box.y>=(await page.getByTestId('room-header').boundingBox()).y+(await page.getByTestId('room-header').boundingBox()).height,'Gift never obscures the approved header');
    assert.equal(await frame.evaluate(el=>getComputedStyle(el).pointerEvents),'none');
    assert.equal(await frame.evaluate(el=>getComputedStyle(el).borderTopStyle),'solid');
    assert.equal(await frame.locator('canvas').evaluate(el=>getComputedStyle(el).objectFit),'contain');
    assert.equal(await frame.locator('video').getAttribute('src'),'https://clipi.local'+mediaPath);
    if(requireNativePlayback){
      await page.waitForFunction(id=>{const v=document.querySelector('[data-testid="'+id+'-frame"] video');return v&&v.readyState>=2&&v.currentTime>.2},testId,{timeout:12000});
      const playback=await frame.locator('video').evaluate(v=>({duration:v.duration,volume:v.volume,muted:v.muted,currentTime:v.currentTime,width:v.videoWidth,height:v.videoHeight}));
      assert.ok(Math.abs(playback.duration-duration)<.25);
      assert.ok(playback.width===width&&playback.height===height);
      assert.equal(playback.volume,1);
      assert.ok(filmRequests>0);
      console.log('PASS exact normalized owner film native playback',playback);
    }
    if(process.env.CLIPI_WEALTH_QA_SCREENSHOT)await page.screenshot({path:'/tmp/'+testId+'-room-qa.png',animations:'disabled'});
    assert.equal(errors.length,0,errors.join('\n'));
    console.log('PASS '+name+' framed in actual Pi room; three-dot overflow and minimize preserved; room toolbar unobstructed');
  }finally{await page.close();}
}
