import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
import {piNumberSchema} from './pi-number-store.mjs';
import {socialSchema,profileSocial,profilePeople,socialComments,authorState} from './short-social.mjs';
const db=new DatabaseSync(':memory:');
db.exec('CREATE TABLE public_numbers(uid,number,cost,wallet_scope); CREATE TABLE selected_number(uid,number); CREATE TABLE visible_short_clips(owner,object_key); CREATE TABLE visible_short_comments(clip);');
for(const sql of [...socialSchema,...piNumberSchema])db.exec(sql);
const q=(sql,...params)=>{const cmd=db.prepare(sql);return {run:()=>cmd.run(...params),first:()=>cmd.get(...params),all:()=>({results:cmd.all(...params)})}};
for(const id of ['a','b','c'])q('INSERT INTO public_numbers(uid,number,cost) VALUES(?,?,0)',id,id).run();
const action=(viewer,owner,action)=>profileSocial(q,viewer,{op:'shortFriend',owner,action,profile:{name:viewer}},(data,status)=>({...data,status}));
const inbox=(viewer,owner)=>profilePeople(q,viewer,{owner,kind:'requests'},(data,status)=>({...data,status}));
assert.equal((await action('a','b','request')).friendship,'outgoing');
assert.equal((await action('a','b','request')).friendship,'outgoing');
assert.equal((await inbox('c','b')).status,403);
assert.equal((await action('a','b','accept')).friendship,'outgoing');
assert.deepEqual((await inbox('b','b')).people.map(p=>p.uid),['a']);
assert.equal((await action('b','a','decline')).friendship,'none');
await action('a','b','request');assert.equal((await action('a','b','cancel')).friendship,'none');
await action('a','b','request');assert.equal((await action('b','a','accept')).friends,1);
assert.equal((await action('b','a','accept')).friends,1);
assert.equal((await inbox('b','b')).people.length,0);
assert.equal((await action('a','b','request')).friendship,'friends');
console.log('Friend lifecycle, private inbox, sender/recipient boundaries, retry and counts passed.');

const respond=(data,status)=>({...data,status});
const profile=(viewer,owner,extra={})=>profileSocial(q,viewer,{op:'shortProfileSocial',owner,...extra},respond);
const videoFollow=(viewer,author,following=true)=>socialComments(q,viewer,{op:'shortFollow',clip:'clip',following},respond,author);
assert.equal((await profile('a','c',{op:'shortFriend',action:'request',followOnRequest:true})).following,true);
assert.equal((await profile('c','a')).friendship,'incoming');
assert.equal((await authorState(q,'c','clip','a')).followsYou,true);
assert.equal((await videoFollow('c','a')).friends,true);
assert.equal((await profile('a','c')).friendship,'friends');
assert.equal((await profile('c','a')).friendship,'friends');
assert.equal((await inbox('c','c')).people.length,0);
for(const [viewer,other] of [['a','c'],['c','a']])
  assert.ok((await profilePeople(q,viewer,{owner:viewer,kind:'friends'},respond)).people.some(p=>p.uid===other));

// Rows left behind by an older release cannot hide a mutual follow or reappear after unfollow.
q('INSERT INTO short_friend_request(sender,recipient) VALUES(?,?)','a','c').run();
assert.equal((await profile('c','a')).friendship,'friends');
assert.equal((await profile('c','c')).pendingCount,0);
assert.equal((await videoFollow('a','c',false)).friends,false);
assert.equal((await profile('c','a')).friendship,'none');
assert.equal((await inbox('c','c')).people.length,0);
assert.equal((await profile('a','c',{op:'shortFriend',action:'request',followOnRequest:true})).friendship,'friends');
assert.equal((await inbox('c','c')).people.length,0);
