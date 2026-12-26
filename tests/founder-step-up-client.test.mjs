import test from 'node:test';
import assert from 'node:assert/strict';
import {withFounderStepUp,subscribeFounderPrompt,requestFounderCode} from '../founder-step-up-client.mjs';
const challenge={code:'FOUNDER_STEPUP_REQUIRED',challenge:crypto.randomUUID(),expires:Math.floor(Date.now()/1000)+120};
test('exact sensitive request is retried only after explicit code; original nonce and payload are retained',async()=>{
 const body={op:'ownerDiamondRecharge',uid:'target',diamonds:20,nonce:crypto.randomUUID()},sent=[];
 const result=await withFounderStepUp(async payload=>{sent.push(payload);return sent.length===1?Response.json(challenge,{status:428}):Response.json({ok:true})},body,()=>{},undefined,async()=>{body.diamonds=99;return '123456'});
 assert.equal(result.status,200);assert.equal(sent.length,2);assert.equal(sent[1].diamonds,20);assert.equal(sent[1].nonce,body.nonce);
 assert.deepEqual(sent[1].stepUp,{challenge:challenge.challenge,code:'123456'});
});
test('cancel and changed account prevent sending OTP; ordinary responses never prompt',async()=>{
 let count=0,prompts=0,current=true;
 const send=async()=>{count++;return Response.json(challenge,{status:428})},assertCurrent=()=>{if(!current)throw Error('changed')};
 await assert.rejects(withFounderStepUp(send,{op:'piOwnerGrantDiamonds'},assertCurrent,undefined,async()=>null),/أُلغي/);assert.equal(count,1);
 await assert.rejects(withFounderStepUp(send,{op:'piOwnerGrantDiamonds'},assertCurrent,undefined,async()=>{current=false;return '123456'}),/changed/);assert.equal(count,2);
 current=true;await withFounderStepUp(async()=>Response.json({ok:true}),{},assertCurrent,undefined,async()=>{prompts++});assert.equal(prompts,0);
});
test('modal broker supports explicit submit/cancel and clears pending UI',async()=>{
 let view=null;const unsubscribe=subscribeFounderPrompt(next=>{view=next});
 const first=requestFounderCode(challenge);assert.ok(view);view.submit('123456');assert.equal(await first,'123456');assert.equal(view,null);
 const second=requestFounderCode(challenge);view.cancel();assert.equal(await second,null);assert.equal(view,null);unsubscribe();
});
