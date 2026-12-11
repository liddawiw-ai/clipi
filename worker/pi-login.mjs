import {linkStore,linkedEmail} from './pi-account-link.mjs';

import {admitted,admitBirthDate,readRegistrationInput} from './registration.mjs';
import {isSuspended,suspensionResponse} from './moderation.mjs';
const enc=new TextEncoder();
function encode(bytes) {
  return btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
}
async function signClaims(env,body) {
  const data=[{alg:'RS256',typ:'JWT'},body].map(x=>encode(enc.encode(JSON.stringify(x)))).join('.');
  const pem=env.PI_FIREBASE_SIGNER_KEY.replaceAll('\\n','\n').replace(/-----[^-]+-----|\s/g,'');
  const key=await crypto.subtle.importKey('pkcs8',Uint8Array.from(atob(pem),c=>c.charCodeAt(0)),{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['sign']);
  const signature=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',key,enc.encode(data));
  return data+'.'+encode(new Uint8Array(signature));
}
function loginToken(env,uid) {
  const iat=Math.floor(Date.now()/1000);
  return signClaims(env,{iss:env.PI_FIREBASE_SIGNER_EMAIL,sub:env.PI_FIREBASE_SIGNER_EMAIL,
    aud:'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit',iat,exp:iat+300,uid});
}

export async function googleAccess(env,scope){
  const iat=Math.floor(Date.now()/1000);
  const assertion=await signClaims(env,{iss:env.PI_FIREBASE_SIGNER_EMAIL,scope,
    aud:'https://oauth2.googleapis.com/token',iat,exp:iat+300});
  const grant=await fetch('https://oauth2.googleapis.com/token',{method:'POST',signal:AbortSignal.timeout(8000),
    body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion})});
  if(!grant.ok)return null;
  const access=(await grant.json()).access_token;
  return typeof access==='string'&&access?access:null;
}

export async function revokeAccountSessions(env,uid){
  const access=await googleAccess(env,'https://www.googleapis.com/auth/identitytoolkit');
  if(!access)throw Error('Session revocation unavailable');
  const url='https://identitytoolkit.googleapis.com/v1/projects/'+encodeURIComponent(env.FIREBASE_PROJECT_ID)+'/accounts:update';
  const response=await fetch(url,{method:'POST',signal:AbortSignal.timeout(8000),
    headers:{Authorization:'Bearer '+access,'Content-Type':'application/json'},
    body:JSON.stringify({localId:uid,validSince:String(Math.floor(Date.now()/1000))})});
  if(!response.ok)throw Error('Session revocation failed');
}

// Check creation time before treating a Pi identity as an existing account.
async function firebaseAccount(env,uid){
  const access=await googleAccess(env,'https://www.googleapis.com/auth/identitytoolkit');
  if(!access)return null;
  const project=encodeURIComponent(env.FIREBASE_PROJECT_ID||'clipi-f67c0');
  const result=await fetch('https://identitytoolkit.googleapis.com/v1/projects/'+project+'/accounts:lookup',{method:'POST',
    headers:{Authorization:'Bearer '+access,'Content-Type':'application/json'},body:JSON.stringify({localId:[uid]}),signal:AbortSignal.timeout(8000)});
  if(!result.ok)return null;
  return (await result.json()).users?.find(user=>user.localId===uid&&!user.disabled)||null;
}
export async function piLogin(request,env,json) {
  if(request.method!=='POST')return json({error:'Method not allowed'},405);
  const token=/^Bearer ([^\s]{1,4096})$/.exec(request.headers.get('Authorization')||'')?.[1];
  if(!token)return json({error:'Missing Pi authorization'},401);
  if(!env.PI_FIREBASE_SIGNER_EMAIL||!env.PI_FIREBASE_SIGNER_KEY)return json({error:'لم يكتمل إعداد تسجيل الدخول على الخادم'},503);
  try{
    const res=await fetch('https://api.minepi.com/v2/me',{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(12000)});
    if(!res.ok)return json({error:'تعذّر التحقق من حساب Pi'},res.status===401||res.status===403?401:502);
    const {uid,username}=await res.json();
    if(typeof uid!=='string'||!uid.length||uid.length>110)return json({error:'Invalid Pi identity'},502);
    const piUid='pi:'+uid;
    const legacyEmailUid=await linkedEmail(await linkStore(env),piUid);
    const {loginStore}=await import('./room-controls.mjs');
    const q=await loginStore(env.PI_GIFTS_DB);
    if(await isSuspended(q,piUid,env.CLIPI_OWNER_UID)||
       (legacyEmailUid&&await isSuspended(q,legacyEmailUid,env.CLIPI_OWNER_UID)))return suspensionResponse(json);
    // An unseen Pi identity must qualify before a Firebase custom token can create its account.
    if(!await admitted(q,piUid)){
      const input=await readRegistrationInput(request);
      const legacy=!input.birthDate?await firebaseAccount(env,piUid).catch(()=>null):null;
      if(!legacy||!await admitted(q,piUid,legacy.createdAt)){
        const denied=await admitBirthDate(q,piUid,input.birthDate,json);
        if(denied)return denied;
      }
    }
    return json({token:await loginToken(env,piUid),username:typeof username==='string'?username.slice(0,35):''});
  }catch{return json({error:'تعذّر التحقق من تسجيل الدخول حاليًا. حاول مجددًا.'},503);}
}
