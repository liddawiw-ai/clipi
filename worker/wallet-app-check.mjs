const jwksUrl='https://firebaseappcheck.googleapis.com/v1/jwks';
const issuer='https://firebaseappcheck.googleapis.com/';
let cached;

async function getKeys() {
  if(cached?.until>Date.now())return cached.keys;
  const response=await fetch(jwksUrl,{signal:AbortSignal.timeout(5000),cf:{cacheTtl:300}});
  if(!response.ok)throw new Error('Firebase App Check unavailable');
  const {keys}=await response.json();
  if(!Array.isArray(keys))throw new Error('Firebase App Check keys unavailable');
  cached={keys,until:Date.now()+300_000};
  return keys;
}

function decode(value) {
  return Uint8Array.from(atob(value.replaceAll('-','+').replaceAll('_','/')),char=>char.charCodeAt(0));
}

export async function walletAppCheck(request,env) {
  const token=request.headers.get('X-Firebase-AppCheck');
  const project=env.CLIPI_APP_CHECK_PROJECT_NUMBER,app=env.CLIPI_ANDROID_APP_CHECK_ID;
  if(!project||!app||!token||token.length>6000||!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token))return false;
  try {
    const [header,payload,signature]=token.split('.');
    const {alg,typ,kid}=JSON.parse(new TextDecoder().decode(decode(header)));
    const claims=JSON.parse(new TextDecoder().decode(decode(payload)));
    if(alg!=='RS256'||typ!=='JWT'||typeof kid!=='string'||
      claims.iss!==issuer+project||claims.sub!==app||!Array.isArray(claims.aud)||
      !claims.aud.includes('projects/'+project)||!Number.isSafeInteger(claims.exp)||
      claims.exp<=Math.floor(Date.now()/1000))return false;
    const jwk=(await getKeys()).find(key=>key.kid===kid&&key.kty==='RSA');
    if(!jwk)return false;
    const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
    return crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,decode(signature),new TextEncoder().encode(header+'.'+payload));
  } catch {return false;}
}
