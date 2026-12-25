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
 let reads=0,enableRequests=0,piEnabled=false,settings={reactions:true,comments:true,follows:true,videos:true,live:true,invites:true,messages:true,gifts:true,events:true},writes=[];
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
   if(op?.startsWith('notification')||op?.startsWith('piNotification')){
    assert.equal(route.request().headers().authorization,'Bearer fixture');
    if(op==='notificationList'){reads++;return route.fulfill({json:{items:records.slice(input.cursor?3:0,input.cursor?records.length:3),unread:records.filter(r=>!r.read).length,nextCursor:input.cursor?null:'second-page'}});}
    if(op==='notificationRead'){writes.push(input.id);records.find(r=>r.id===input.id).read=true;return route.fulfill({json:{ok:true}});}
    if(op==='notificationReadAll'){records.forEach(r=>r.read=true);return route.fulfill({json:{ok:true}});}
    if(op==='notificationSettings'){if(input.settings)settings={...settings,...input.settings};return route.fulfill({json:{settings}});}
    if(op==='piNotificationStatus')return route.fulfill({json:{enabled:piEnabled}});
    if(op==='piNotificationEnable'){enableRequests++;assert.equal(input.accessToken,'fixture-notice-consent');piEnabled=true;return route.fulfill({json:{enabled:piEnabled}});}
    if(op==='piNotificationDisable'){piEnabled=false;return route.fulfill({json:{enabled:piEnabled}});}
   }
   return route.fulfill({json:path==='/active-rooms'?{rooms:[]}:
    ({read:{number:'1234567'},wallet:{diamonds:0,history:[]},shortList:{clips:[{id:clip,title:'Notice photo',owner:'pi:friend',photoCount:1}]},
     shortState:{owner:'pi:friend',authorName:'Fixture friend',social:true,likes:0,commentCount:1},shortComments:{comments:[{id:'comment',uid:'pi:friend',name:'Fixture friend',body:'A comment'}],count:1,social:true},
     profilePhotoRead:{avatar:null},dmInbox:{threads:[],next:null},dmThread:{messages:[],next:null,profile:{name:'Fixture friend'}},shortProfileSocial:{following:false},roomInviteInbox:{invites:[]}}[op]||{})});
  });
  await page.goto('https://clipi.local/room?signedOut=1&open=notifications&notification='+encodeURIComponent(clipNotice));
  await page.waitForFunction(()=>document.querySelector('[data-clipi-page]')?.dataset.clipiPage==='login');
  assert.equal(await page.locator('.clipi-notice-center').count(),0);assert.equal(reads,0);
  await page.goto('https://clipi.local/room?noticeConsent=deny');
  const bell=page.locator('.clipi-dock').getByRole('tab',{name:/Notifications/});
  await bell.waitFor();await bell.tap();
  const center=page.locator('.clipi-notice-center');await center.getByText('Someone commented').waitFor();
  assert.match(await center.locator('.clipi-notice-tools').innerText(),/6/);
  const upload=await page.locator('.clipi-dock [data-create=true]').boundingBox(),dock=await page.locator('.clipi-dock').boundingBox();
  assert.ok(Math.abs(upload.x+upload.width/2-(dock.x+dock.width/2))<2,JSON.stringify({upload,dock}));
  await center.getByRole('button',{name:'Notification settings'}).tap();
  const comments=center.getByRole('switch',{name:'Comments'});
  await comments.waitFor();await comments.uncheck();
  await comments.waitFor({state:'visible'});await page.waitForFunction(()=>!document.querySelector('.clipi-notice-setting input:disabled'));
  assert.equal(settings.comments,false);
  await center.getByRole('button',{name:'Enable Pi notifications',exact:true}).tap();
  await center.getByText('Could not update notifications. Check Pi permissions and try again.').waitFor();
  assert.deepEqual(await page.evaluate(()=>window.noticeConsentScopes),['username','in_app_notifications']);
  assert.equal(enableRequests,0);assert.equal(await page.locator('[data-clipi-page]').getAttribute('data-clipi-page'),'notifications');
  await center.getByRole('button',{name:'Back',exact:true}).tap();
  await center.getByRole('button',{name:/Show more|View more|More/}).tap();
  await center.getByText('Founder announcement').waitFor();
  await center.getByText('Invalid target').tap();
  assert.equal(page.url(),'https://clipi.local/room?noticeConsent=deny');
  assert.deepEqual(writes,['malicious-fixture']);
  await center.getByText('Founder announcement').tap();
  assert.equal(await center.count(),1);
  await center.getByText('Someone commented').tap();
  await page.getByTestId('short-comments-sheet').waitFor();
  await page.getByText('A comment',{exact:true}).waitFor();
  assert.ok(writes.includes(clipNotice));
  await page.getByRole('button',{name:'Close comments',exact:true}).tap();
  await bell.tap();
  await center.getByText('New message').tap();
  await page.locator('[data-clipi-page=messages]').waitFor();
  await page.getByText('Fixture friend',{exact:true}).waitFor();
  await page.goto('https://clipi.local/room?open=notifications&notification='+encodeURIComponent(followNotice));
  await center.getByText('New follower').waitFor();
  assert.equal(await center.locator('.highlighted').getAttribute('data-notice-id'),followNotice);
  await center.getByText('New follower').tap();
  await page.locator('[data-clipi-page=shortAuthor]').waitFor();
  await bell.tap();await center.getByRole('button',{name:'Mark all as read'}).tap();
  await page.waitForFunction(()=>document.querySelector('.clipi-notice-tools')?.textContent.includes('0'));
  assert.ok(records.every(r=>r.read));
  await page.goto('https://clipi.local/room?noticeConsent=allow&open=notifications');
  await center.getByRole('button',{name:'Notification settings'}).tap();
  await center.getByRole('button',{name:'Enable Pi notifications',exact:true}).tap();
  await center.getByRole('button',{name:'Disable Pi notifications',exact:true}).waitFor();
  assert.equal(enableRequests,1);assert.equal(piEnabled,true);
  await center.getByRole('button',{name:'Disable Pi notifications',exact:true}).tap();
  await center.getByRole('button',{name:'Enable Pi notifications',exact:true}).waitFor();
  assert.equal(piEnabled,false);
  assert.deepEqual(errors,[]);
  console.log('PASS signed-out deep link cannot read notifications, mobile bell + centered upload, unread/read-all, paging, settings, denied Pi consent preserves session, opaque ID deep link, no unsafe redirect, and comment/DM/follow destinations');
 }finally{await page.close();}
}
