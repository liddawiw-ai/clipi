import {googleAccess} from './pi-login.mjs';
import {walletDeviceSecret} from './wallet-secret.mjs';
import payoutCountries from '../pi-web/payout-countries.json' with {type:'json'};

const payoutCountryByCode=new Map(payoutCountries);
const reviewChannels=new Map([['bank','التحويل البنكي'],['wallet','المحافظ الإلكترونية']]);

async function deviceGrantValid(secret,uid,version,grant){
  if(!secret||typeof grant!=='string'||grant.length>700||!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(grant))return false;
  const decode=value=>Uint8Array.from(atob(value.replaceAll('-','+').replaceAll('_','/')),x=>x.charCodeAt(0));
  try{
    const [payload,signature]=grant.split('.');
    const text=new TextEncoder();
    const key=await crypto.subtle.importKey('raw',text.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['verify']);
    if(!await crypto.subtle.verify('HMAC',key,decode(signature),text.encode(payload)))return false;
    const [account,epoch,expiry]=JSON.parse(new TextDecoder().decode(decode(payload)));
    return account===uid&&epoch===version&&Number.isSafeInteger(expiry)&&expiry>Date.now();
  }catch{return false;}
}

// Receiving preferences contain a provider product identifier, never payout credentials.
export const earningsPreferences = 'CREATE TABLE IF NOT EXISTS host_receiving_method(uid TEXT PRIMARY KEY, country TEXT NOT NULL, product TEXT NOT NULL, label TEXT NOT NULL)';
// A review is a private question for the owner. Only the existing payout provider debits money.
export async function requestWithdrawalReview(q,uid,points,funded,destination){
  if(!funded || !destination || funded.withdrawal?.state==='pending' || funded.nextEligibleAt>Date.now() ||
     !Number.isSafeInteger(points)||points<2000||points>funded.availableUsdMinor)return false;
  const detail=(points/100).toFixed(2)+' USD · '+destination;
  await q(`INSERT INTO support_case(id,uid,kind,subject,detail,created)
    SELECT ?,?,'withdrawal-review','',?,? WHERE NOT EXISTS(
      SELECT 1 FROM support_case c WHERE c.uid=? AND c.kind='withdrawal-review'
        AND (c.created>? OR NOT EXISTS(SELECT 1 FROM support_reply WHERE case_id=c.id)))`,
    crypto.randomUUID(),uid,detail,Math.floor(Date.now()/1000),uid,Math.floor(Date.now()/1000)-15*86400).run();
  const saved=await q("SELECT detail FROM support_case WHERE uid=? AND kind='withdrawal-review' ORDER BY rowid DESC LIMIT 1",uid).first();
  return saved?.detail===detail;
}
export async function hostEarnings(q, uid, input, json, env, identity, mobile=false) {
  let funded=null;
  if(env.PI_FIREBASE_SIGNER_EMAIL&&env.PI_FIREBASE_SIGNER_KEY){
    try{
      const token=await googleAccess(env,'https://www.googleapis.com/auth/datastore');
      if(token)funded=await fundedSnapshot(env,uid,token,{includeDevice:true});
    }catch{ /* An unavailable ledger has no displayable balance. */ }
  }
  if(mobile){
    if(!funded)return json({error:'تعذّر تأكيد الرصيد'},503);
    const secret=await walletDeviceSecret(env);
    if(!funded.deviceVersion||!await deviceGrantValid(secret,uid,funded.deviceVersion,input.deviceGrant))
      return json({error:'تحقّق من الجهاز المعتمد للمحفظة.'},403);
  }
  if(funded)delete funded.deviceVersion;
  if (input.op === 'linkReceivingContact') {
    const contact=identity.emailVerified && identity.email ? identity.email : identity.phoneNumber;
    if(!contact)return json({error:'يلزم بريد أو هاتف موثّق لربط وسيلة الاستلام'},409);
    const masked=contact.includes('@')?contact[0]+'•••@'+contact.split('@')[1]:'••••'+contact.slice(-4);
    await q('INSERT INTO host_receiving_contact(uid,contact) VALUES(?,?) ON CONFLICT(uid) DO UPDATE SET contact=excluded.contact',uid,masked).run();
  }
  if (input.op === 'saveReceivingMethod') {
    const {country, product, label} = input;
    if (!/^[A-Z]{2}$/.test(country || '') || typeof product !== 'string' ||
        !/^[a-zA-Z0-9_-]{1,100}$/.test(product) || typeof label !== 'string' ||
        !label.trim() || label.length > 120) return json({error:'وسيلة استلام غير صالحة'}, 400);
    await q('INSERT INTO host_receiving_method VALUES(?,?,?,?) ON CONFLICT(uid) DO UPDATE SET country=excluded.country,product=excluded.product,label=excluded.label',
      uid, country, product, label.trim()).run();
  }
  const method = await q('SELECT country,product,label FROM host_receiving_method WHERE uid=?', uid).first();
  const statement = await q('SELECT COALESCE(SUM(host_points2),0) AS units FROM clipi_agency_statement WHERE host=?', uid).first();
  const contact=await q('SELECT contact FROM host_receiving_contact WHERE uid=?',uid).first();
  const pi=await q('SELECT address FROM host_pi_wallet WHERE uid=?',uid).first();
  if(input.op==='requestWithdrawalReview'){
    let destination=pi?.address?'Pi · '+pi.address.slice(0,6)+'…'+pi.address.slice(-6):contact?.contact||method?.label;
    if(mobile&&input.destination!==undefined){
      const {country,channel}=input.destination||{};
      const label=reviewChannels.get(channel),countryName=payoutCountryByCode.get(country);
      if(!label||!countryName)return json({error:'اختر الدولة ووسيلة السحب'},400);
      destination=countryName+' ('+country+') · '+label;
    }
    if(!await requestWithdrawalReview(q,uid,input.points,funded,destination))
      return json({error:'تحقّق من وسيلة الاستلام والرصيد وموعد طلب السحب'},409);
  }
  const review=await q(`SELECT c.id,c.detail,c.created,r.body AS reply FROM support_case c
    LEFT JOIN support_reply r ON r.case_id=c.id WHERE c.kind='withdrawal-review' AND c.uid=?
    ORDER BY c.rowid DESC LIMIT 1`,uid).first();
  return json({review:review||null,method:method || null, statementPoints:statement.units / 2, funded,
    canVerifyEmail:Boolean(identity.email&&!identity.emailVerified&&!identity.phoneNumber),
    canLinkContact:Boolean(identity.emailVerified && identity.email || identity.phoneNumber),contact:contact?.contact||null,
    walletAddress:pi?.address||null});
}

// Read the same settled balance used by the payout service. Request only fields displayed to this account.
export async function fundedSnapshot(env, uid, token,{includeDevice=false}={}) {
  const root='https://firestore.googleapis.com/v1/projects/'+encodeURIComponent(env.FIREBASE_PROJECT_ID || 'clipi-f67c0')+'/databases/(default)/documents/earningsWallets/'+encodeURIComponent(uid);
  async function read(url, fields) {
    const query=new URL(url);
    fields.forEach(field=>query.searchParams.append('mask.fieldPaths',field));
    const response=await fetch(query,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(6000)});
    if(response.status===404)return {};
    if(!response.ok)throw Error('wallet read unavailable');
    return (await response.json()).fields || {};
  }
  const wallet=await read(root,['availablePoints','activeWithdrawal','lastWithdrawal','lastPayoutRequestAt',...(includeDevice?['walletDevice.version','walletAccessVersion']:[])]);
  const points=Number(wallet.availablePoints?.integerValue || 0);
  if(!Number.isSafeInteger(points)||points<0)throw Error('invalid wallet balance');
  const id=wallet.activeWithdrawal?.stringValue || wallet.lastWithdrawal?.stringValue;
  let withdrawal=null;
  if(id && /^[a-zA-Z0-9_-]{1,128}$/.test(id)){
    const order=await read(root+'/withdrawals/'+encodeURIComponent(id),['state','points']);
    if(order.state)withdrawal={id,state:order.state.stringValue,points:Number(order.points?.integerValue || 0)};
  }
  const last=Date.parse(wallet.lastPayoutRequestAt?.timestampValue||'');
  return {availableUsdMinor:points,withdrawal,nextEligibleAt:Number.isFinite(last)?last+15*86400000:null,
    ...(includeDevice?{deviceVersion:wallet.walletAccessVersion?.stringValue||wallet.walletDevice?.mapValue?.fields?.version?.stringValue||null}:{})};
}
