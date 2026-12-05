import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import {walletAppCheck} from './wallet-app-check.mjs';

test('wallet accepts only a valid App Check token for the configured Android app',async t=>{
  const {publicKey,privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
  const env={CLIPI_APP_CHECK_PROJECT_NUMBER:'123',CLIPI_ANDROID_APP_CHECK_ID:'1:123:android:app'};
  t.mock.method(globalThis,'fetch',async url=>{
    assert.equal(url,'https://firebaseappcheck.googleapis.com/v1/jwks');
    return Response.json({keys:[{...publicKey.export({format:'jwk'}),kid:'key'}]});
  });
  const encoded=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
  const request=(overrides={},alterSignature=false)=>{
    const header=encoded({typ:'JWT',alg:'RS256',kid:'key'});
    const payload=encoded({iss:'https://firebaseappcheck.googleapis.com/123',sub:env.CLIPI_ANDROID_APP_CHECK_ID,
      aud:['projects/123'],exp:Math.floor(Date.now()/1000)+60,...overrides});
    const input=header+'.'+payload;
    const signature=sign('sha256',Buffer.from(input),privateKey);
    if(alterSignature)signature[0]^=0xff;
    return new Request('https://example.test',{headers:{'X-Firebase-AppCheck':input+'.'+signature.toString('base64url')}});
  };
  assert.equal(await walletAppCheck(request(),env),true);
  assert.equal(await walletAppCheck(request({sub:'1:123:web:app'}),env),false);
  assert.equal(await walletAppCheck(request({exp:1}),env),false);
  assert.equal(await walletAppCheck(request({},true),env),false);
});
