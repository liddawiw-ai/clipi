import test from 'node:test';
import assert from 'node:assert/strict';
import {verifiedPlayer} from './verified-play.mjs';
const token=provider=>'x.'+Buffer.from(JSON.stringify({firebase:{sign_in_provider:provider}})).toString('base64url')+'.x';
test('only verified contacts or a trusted Pi session enter public matches',async()=>{
  const account={localId:'email-account',email:'player@example.test'};
  assert.equal(await verifiedPlayer(account,token('password'),()=>true),false);
  assert.equal(await verifiedPlayer({...account,emailVerified:true},token('password')),true);
  assert.equal(await verifiedPlayer({...account,phoneNumber:'+962790000000'},token('phone')),true);
  assert.equal(await verifiedPlayer(account,token('custom'),()=>true),true);
  assert.equal(await verifiedPlayer(account,token('custom'),()=>false),false);
  assert.equal(await verifiedPlayer({localId:'pi:123'},token('custom')),true);
  assert.equal(await verifiedPlayer(account,'malformed'),false);
});
