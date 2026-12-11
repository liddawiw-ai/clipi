import test from 'node:test';
import assert from 'node:assert/strict';
import {verifiedPlayer} from './verified-play.mjs';
const token=provider=>'x.'+Buffer.from(JSON.stringify({firebase:{sign_in_provider:provider}})).toString('base64url')+'.x';
test('only a Pi account with a custom session can enter public matches',()=>{
  const account={localId:'email-account',email:'player@example.test'};
  assert.equal(verifiedPlayer(account,token('password')),false);
  assert.equal(verifiedPlayer({...account,emailVerified:true},token('password')),false);
  assert.equal(verifiedPlayer({...account,phoneNumber:'+962790000000'},token('phone')),false);
  assert.equal(verifiedPlayer(account,token('custom')),false);
  assert.equal(verifiedPlayer({localId:'pi:123'},token('custom')),true);
  assert.equal(verifiedPlayer(account,'malformed'),false);
});
