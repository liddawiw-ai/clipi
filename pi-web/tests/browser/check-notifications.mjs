import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildAppFixture} from './check-navigation.mjs';

export async function checkNotifications(browser){
 const bundle=await buildAppFixture();
 const clip='d8861752-6c81-4a1b-bd03-ccbe7b289109';
 const clipNotice=JSON.stringify(['comment',clip,'pi:friend']),followNotice='follow-fixture',dmNotice='message-fixture';
 const now=Date.now(),records=[
  {id:clipNotice,kind:'comment',target:clip,title:'Someone commented',body:'Fixture body',created:now,read:false},
  {id:followNotice,kind:'follow',target:'pi:friend',title:'New follower',created:now-1000,read:false},
  {id:dmNotice,kind:'message',target:'pi:friend',title:'New message',created:now-2000,read:false},
  {id:'malicious-fixture',kind:'video',target:'https://bad.example',title:'Invalid target',created:now-3000,read:false},
  {id:'founder:announcement',kind:'event',target:'announcement',title:'Founder announcement',created:now-4000,read:false},
  {id:'remaining-fixture',kind:'gift',target:'cover-audio',title:'Unread gift',created:now-5000,read:false}
 ];
 let reads=0,pairRequests=0,piEnabled=false,settings={reactions:true,comments:true,follows:true,videos:true,live:true,invites:true,messages:true,gifts:true,events:true},writes=[];
 const fixturePhoto=readFileSync(new URL('../../assets/arena/ludo.jpg',import.meta.url));
 const errors=[],page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 PiBrowser'});
 page.on('pageerror',error=>errors.push(error.message));
 try{
  await page.addInitScript(()=>{localStorage.setItem('clipi.language.v2','en');sessionStorage.setItem('clipi.welcome.user','pi:layout-fixture')});
  await page.route('**/*',async route=>{
   const url=new URL(route.request().url()),path=url.pathname;
   if(url.hostname!=='clipi.local')return route.abort();
   if(path==='/room')return route.fulfill({contentType:'text/html',body:readFileSync(new URL('../../index.html',import.meta.url))});
   if(bundle.has(path))return route.fulfill({contentType:path.endsWith('.css')?'text/css':'application/javascript',body:Buffer.from(bundle.get(path))});
   if(path.startsWith('/shorts/media/'))return route.fulfill({contentType:'image/jpeg',body:fixturePhoto});
   const input=route.request().postDataJSON(),op=input?.op;
   if(op?.startsWith('notification')||op?.startsWith('piPhone')||op?.startsWith('piNotification')){
    assert.equal(route.request().headers().authorization,'Bearer fixture');
    if(op==='notificationList'){reads++;return route.fulfill({json:{items:records.slice(input.cursor?3:0,input.cursor?records.length:3),unread:records.filter(r=>!r.read).length,nextCursor:input.cursor?null:'second-page'}});}
    if(op==='notificationRead'){writes.push(input.id);records.find(r=>r.id===input.id).read=true;return route.fulfill({json:{ok:true}});}
    if(op==='notificationReadAll'){records.forEach(r=>r.read=true);return route.fulfill({json:{ok:true}});}
    if(op==='notificationSettings'){if(input.settings)settings={...settings,...input.settings};return route.fulfill({json:{settings}});}
    assert.ok(!op.startsWith('piNotification'),'Pi platform notification API must not be called');
    if(op==='piPhoneStatus')return route.fulfill({json:{enabled:piEnabled}});
    if(op==='piPhonePair'){
      pairRequests++;assert.equal(input.consent,true);
      if(input.code!=='ABCD-EFAB-1111-2222-3333')return route.fulfill({status:409,json:{error:'Invalid code'}});
      piEnabled=true;return route.fulfill({json:{enabled:piEnabled}});
    }
    if(op==='piPhoneRevoke'){piEnabled=false;return route.fulfill({json:{enabled:piEnabled}});}
   }
   return route.fulfill({json:path==='/active-rooms'?{rooms:[]}:
    ({read:{number:'1234567'},wallet:{diamonds:0,history:[]},shortList:{clips:[{id:clip,title:'Notice photo',owner:'pi:friend',photoCount:1}]},
     shortState:{owner:'pi:friend',authorName:'Fixture friend',social:true,likes:0,commentCount:1},shortComments:{comments:[{id:'comment',uid:'pi:friend',name:'Fixture friend',body:'A comment'}],count:1,social:true},
     profilePhotoRead:{avatar:null},dmInbox:{threads:[],next:null},dmThread:{messages:[],next:null,profile:{name:'Fixture friend'}},shortProfileSocial:{following:false},roomInviteInbox:{invites:[]}}[op]||{})});
  });
  await page.goto('https://clipi.local/room?signedOut=1&open=notifications&notification='+encodeURIComponent(clipNotice));
  await page.waitForFunction(()=>document.querySelector('[data-clipi-page]')?.dataset.clipiPage==='login');
  assert.equal(await page.locator('.clipi-notice-center').count(),0);assert.equal(reads,0);
  await page.goto('https://clipi.local/room');
  const dock=page.locator('.clipi-dock');
  await dock.getByRole('tab').nth(4).waitFor();
  assert.equal(await dock.getByRole('tab').count(),5);
  assert.equal(await dock.getByRole('tab',{name:/Notifications/}).count(),0);
  const upload=await dock.locator('[data-create=true]').boundingBox(),dockBox=await dock.boundingBox();
  assert.ok(Math.abs(upload.x+upload.width/2-(dockBox.x+dockBox.width/2))<2);
  // Actual user entry: Account → Message settings → notification-only pairing.
  await dock.getByRole('tab').nth(4).tap();
  await page.locator('[data-clipi-page=profile]').waitFor();
  await page.getByText('Message settings',{exact:true}).tap();
  const settingsCard=page.getByTestId('pi-phone-relay-settings');
  const pair=()=>settingsCard.getByRole('button',{name:'Agree to send notifications to this phone'});
  await settingsCard.getByText('Pi notifications on your phone',{exact:true}).waitFor();
  assert.equal(await pair().isEnabled(),false);
  await settingsCard.getByTestId('pi-phone-code').fill('AAAA-AAAA-AAAA-AAAA-AAAA');
  await pair().tap();
  await settingsCard.getByText('Could not update the link. Check the code or try again.').waitFor();
  await settingsCard.getByTestId('pi-phone-code').fill('ABCD-EFAB-1111-2222-3333');
  await pair().tap();
  await settingsCard.getByText('Phone notifications are linked.').waitFor();
  assert.equal(pairRequests,2);
  await settingsCard.getByRole('button',{name:'Disconnect phone'}).tap();
  await pair().waitFor();assert.equal(piEnabled,false);
  await page.getByText('Notifications',{exact:true}).first().tap();
  const center=page.locator('.clipi-notice-center');await center.getByText('Someone commented').waitFor();
  assert.match(await center.locator('.clipi-notice-tools').innerText(),/6/);
  await center.getByRole('button',{name:'Notification settings'}).tap();
  const comments=center.getByRole('switch',{name:'Comments'});
  await comments.waitFor();await comments.uncheck();
  await comments.waitFor({state:'visible'});await page.waitForFunction(()=>!document.querySelector('.clipi-notice-setting input:disabled'));
  assert.equal(settings.comments,false);
  assert.equal(await page.evaluate(()=>window.noticeConsentScopes),undefined);
  await center.getByRole('button',{name:'Back',exact:true}).tap();
  await center.getByRole('button',{name:/Show more|View more|More/}).tap();
  await center.getByText('Founder announcement').waitFor();
  await center.getByText('Invalid target').tap();
  assert.equal(page.url(),'https://clipi.local/room');
  assert.deepEqual(writes,['malicious-fixture']);
  await center.getByText('Founder announcement').tap();
  assert.equal(await center.count(),1);
  await center.getByText('Someone commented').tap();
  await page.getByTestId('short-comments-sheet').waitFor();
  await page.getByText('A comment',{exact:true}).waitFor();
  assert.ok(writes.includes(clipNotice));
  await page.getByRole('button',{name:'Close comments',exact:true}).tap();
  await page.goto('https://clipi.local/room?open=notifications');
  await center.getByText('New message').tap();
  await page.locator('[data-clipi-page=messages]').waitFor();
  await page.getByText('Fixture friend',{exact:true}).waitFor();
  await page.goto('https://clipi.local/room?open=notifications&notification='+encodeURIComponent(followNotice));
  await center.getByText('New follower').waitFor();
  assert.equal(await center.locator('.highlighted').getAttribute('data-notice-id'),followNotice);
  await center.getByText('New follower').tap();
  await page.locator('[data-clipi-page=shortAuthor]').waitFor();
  await page.goto('https://clipi.local/room?open=notifications');await center.getByRole('button',{name:'Mark all as read'}).tap();
  await page.waitForFunction(()=>document.querySelector('.clipi-notice-tools')?.textContent.includes('0'));
  assert.ok(records.every(r=>r.read));
  assert.deepEqual(errors,[]);
  console.log('PASS signed-out deep link cannot read notifications, five-tab dock + centered upload, unread/read-all, paging, explicit notification-only phone pairing and revoke, opaque ID deep link, no unsafe redirect, and comment/DM/follow destinations');
 }finally{await page.close();}
}
