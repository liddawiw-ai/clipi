import assert from 'node:assert/strict';
import test from 'node:test';
import {roomChatLayout} from '../room-chat-layout.mjs';

test('comments reach the live notice before lifting it',()=>{
  const layout=height=>roomChatLayout(800,720,180,height);
  assert.equal(layout(124).lift,0);
  assert.equal(layout(144).lift,20);
  assert.equal(layout(319).lift,195);
  assert.equal(layout(720).noticeGone,true);
  assert.equal(layout(820).lift,596);
});

test('the comment viewport never extends above mid-screen',()=>{
  for(const [height,bottom,limit] of [[800,720,Infinity],[800,720,48],[400,180,Infinity]]){
    const {cutoff,chatHeight}=roomChatLayout(height,bottom,90,200,limit);
    assert.equal(cutoff,height/2);
    assert.ok(chatHeight>=0&&chatHeight<=Math.max(0,bottom-cutoff));
    assert.ok(chatHeight<=limit);
  }
});

test('notice does not move while there are no measured comments',()=>{
  assert.equal(roomChatLayout(800,550,180,0).lift,0);
  assert.equal(roomChatLayout(800,720,0,500).lift,0);
});

test('video rules are lower and stay below the PK score bar regardless of its height',()=>{
  assert.equal(roomChatLayout(800,720,180,0).noticeTop,416);
  assert.ok(roomChatLayout(800,720,180,0,Infinity,{video:true}).noticeTop>450);
  const pk=roomChatLayout(800,720,180,40,Infinity,{video:true,minimumNoticeTop:487});
  assert.equal(pk.noticeTop,487);
  assert.equal(pk.lift,0);
  assert.equal(pk.chatHeight,320);
});
