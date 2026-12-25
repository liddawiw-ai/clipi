import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {notificationDestination,normalizeNotifications,notificationSettings,notificationCategories} from '../notification-model.mjs';
import {communityPath} from '../community-path.mjs';
const code=file=>fs.readFileSync(new URL('../'+file,import.meta.url),'utf8');
test('all supported notification routes are scoped internal actions; no arbitrary links or founder room guesses',()=>{
 const cases={like:'video',comment:'video',video:'video',follow:'person',message:'message',audioLive:'room',videoLive:'room',invite:'room',gift:'room',event:'event'};
 for(const [kind,page] of Object.entries(cases)){
   assert.deepEqual(notificationDestination({kind,target:'safe-123'}),{page,target:'safe-123'});
   assert.equal(notificationDestination({kind,target:'https://external.test'}),null);
 }
 assert.deepEqual(notificationDestination({kind:'event',id:'founder:notice',target:'notice'}),{page:'announcement'});
 assert.deepEqual(notificationDestination({kind:'announcement'}),{page:'announcement'});
 assert.deepEqual(notificationDestination({kind:'ownerNotice',target:'notice-123'}),{page:'inbox'});
 assert.equal(notificationDestination({kind:'ownerNotice',target:'https://external.test'}),null);
 assert.equal(notificationDestination({kind:'unknown',target:'safe'}),null);
});
test('notification unread count and category preferences are server-confirmed, not fabricated',()=>{
 assert.throws(()=>normalizeNotifications({items:[],unread:null}));
 const row={id:1,kind:'like',target:'clip',read:false};
 assert.deepEqual(normalizeNotifications({items:[row,{id:2,kind:'unsafe'}],unread:1,nextCursor:3}),{items:[row],unread:1,nextCursor:3});
 const settings=Object.fromEntries(Object.keys(notificationCategories).map(key=>[key,true]));
 assert.deepEqual(notificationSettings({settings}),settings);
 assert.throws(()=>notificationSettings({settings:{messages:true}}));
});
test('actual Android bell, list, category settings and push all use authenticated scoped requests',()=>{
 const app=code('App.js'),ui=code('NotificationCenter.js'),push=code('SocialNotifications.js');
 for(const op of ['notificationList','notificationRead','notificationReadAll','notificationSettings','pushRegister','pushUnregister'])assert.equal(communityPath('/account-number',{op}),'/mobile-community/account-number');
 assert.match(app,/notificationBell=\{<NotificationBell/);assert.match(app,/page==='notifications'/);assert.match(app,/page==='notificationSettings'/);
 assert.match(app,/openNotification\(row\)/);assert.match(app,/targetPage==='inbox'\)\{openNotifications\(\);return;\}/);assert.match(app,/auth\(\).currentUser\?\.uid!==uid/);
 assert.match(ui,/scope.current!==token\|\|current.current!==uid/);
 assert.match(ui,/epoch!==writeEpoch.current/);
 assert.match(ui,/view.uid===uid\?view/);
 assert.match(ui,/notification-inbox/);
 assert.match(push,/data.recipient!==uid/);assert.match(push,/AndroidNotificationVisibility.SECRET/);
 assert.match(push,/addNotificationReceivedListener/);
});
