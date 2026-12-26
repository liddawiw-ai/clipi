import {isAppOwner} from './app-owners.mjs';
const sensitive=new Set(['piOwnerGrantDiamonds','piOwnerDeleteAccount','piOwnerChangePublicNumber','ownerChangePublicNumber','ownerDiamondRecharge','ownerDiamondDeduct','phoneTrialGrant','rechargeAgentAllocate','ownerReleaseStart']);
export const founderSensitive=input=>sensitive.has(input?.op)||(input?.op==='ownerAdminUserChange'&&['credit','debit'].includes(input.action));
const schema=[
 "CREATE TABLE IF NOT EXISTS founder_step_challenge(id TEXT PRIMARY KEY,uid TEXT NOT NULL,edition TEXT NOT NULL,intent TEXT NOT NULL,expires INTEGER NOT NULL,used_step INTEGER)",
 "CREATE INDEX IF NOT EXISTS founder_step_expiry ON founder_step_challenge(expires)",
 "CREATE TABLE IF NOT EXISTS founder_step_rate(uid TEXT NOT NULL,edition TEXT NOT NULL,kind TEXT NOT NULL,bucket INTEGER NOT NULL,hits INTEGER NOT NULL,PRIMARY KEY(uid,edition,kind))",
 "CREATE TABLE IF NOT EXISTS founder_step_used(uid TEXT NOT NULL,edition TEXT NOT NULL,step INTEGER NOT NULL,PRIMARY KEY(uid,edition,step))",
 `CREATE TRIGGER IF NOT EXISTS founder_step_consume AFTER UPDATE OF used_step ON founder_step_challenge
 WHEN OLD.used_step IS NULL AND NEW.used_step IS NOT NULL BEGIN
 INSERT INTO founder_step_used VALUES(NEW.uid,NEW.edition,NEW.used_step); END`
];
const cache=new WeakMap();
async function ready(db){if(!cache.has(db))cache.set(db,db.batch(schema.map(sql=>db.prepare(sql))).catch(e=>{cache.delete(db);throw e}));await cache.get(db)}
const canonical=value=>Array.isArray(value)?'['+value.map(canonical).join(',')+']':value&&typeof value==='object'?'{' +Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+canonical(value[k])).join(',')+'}':JSON.stringify(value);
const encoder=new TextEncoder();
async function intent(uid,edition,input){const {stepUp,...payload}=input;return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(canonical([uid,edition,payload])))),b=>b.toString(16).padStart(2,'0')).join('')}
function decodeSecret(value){
 if(typeof value!=='string'||!/^[A-Z2-7]{32}$/.test(value))return null;
 let n=0,bits=0;const result=[];
 for(const c of value){n=(n<<5)|'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c);bits+=5;if(bits>=8){bits-=8;result.push((n>>>bits)&255)}}
 return new Uint8Array(result);
}
function secretFor(env,uid,edition){
 try{
  const map=JSON.parse(env.CLIPI_FOUNDER_TOTP_SECRETS);
  const values=Object.values(map).flatMap(group=>Object.values(group));
  if(values.length!==new Set(values).size||!values.every(decodeSecret))return null;
  return Object.hasOwn(map,edition)&&Object.hasOwn(map[edition],uid)?decodeSecret(map[edition][uid]):null;
 }catch{return null}
}
async function totp(secret,step){
 const key=await crypto.subtle.importKey('raw',secret,{name:'HMAC',hash:'SHA-1'},false,['sign']);
 const counter=new ArrayBuffer(8);new DataView(counter).setBigUint64(0,BigInt(step));
 const bytes=new Uint8Array(await crypto.subtle.sign('HMAC',key,counter)),offset=bytes[bytes.length-1]&15;
 const code=(new DataView(bytes.buffer).getUint32(offset)&0x7fffffff)%1000000;
 return String(code).padStart(6,'0');
}
const equal=(a,b)=>{let diff=0;for(let i=0;i<6;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0};
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const denied=json=>json({error:'تعذّر التحقق من رمز المؤسس. أعد المحاولة.',code:'FOUNDER_STEPUP_INVALID'},403);
const limited=json=>json({error:'محاولات تحقق كثيرة. حاول بعد خمس دقائق.',code:'FOUNDER_STEPUP_LIMIT'},429);
const unavailable=json=>json({error:'تحقق المؤسس غير متاح. راجع إعدادات الأمان.',code:'FOUNDER_STEPUP_UNAVAILABLE'},503);
export async function founderStepUp(q,env,uid,edition,input,json){
 if(!founderSensitive(input))return null;
 const piOnly=input.op.startsWith('piOwner'),phoneOnly=['ownerChangePublicNumber','ownerDiamondRecharge','ownerDiamondDeduct','phoneTrialGrant','rechargeAgentAllocate'].includes(input.op);
 if(!edition||(piOnly&&edition!=='pi')||(phoneOnly&&edition!=='phone')||!await isAppOwner(q,uid,env.CLIPI_OWNER_UID))return json({error:'غير مصرح'},403);
 // Default and explicit zero preserve existing behavior until operator separately activates.
 const mode=env.CLIPI_FOUNDER_STEP_UP_ENABLED;
 if(mode===undefined||mode==='0')return null;
 if(mode!=='1')return unavailable(json);
 const secret=secretFor(env,uid,edition);
 if(!secret)return unavailable(json);
 try{
  await ready(env.PI_GIFTS_DB);
  const time=Math.floor(Date.now()/1000),bucket=Math.floor(time/300),step=Math.floor(time/30),hash=await intent(uid,edition,input);
  const rate=async(kind,max)=>!!await q(`INSERT INTO founder_step_rate VALUES(?,?,?,?,1) ON CONFLICT(uid,edition,kind)
    DO UPDATE SET hits=CASE WHEN bucket=excluded.bucket THEN hits+1 ELSE 1 END,bucket=excluded.bucket
    WHERE bucket<>excluded.bucket OR hits<? RETURNING hits`,uid,edition,kind,bucket,max).first();
  // Bounded challenge and replay cleanup; neither resets the current attempt bucket.
  await q('DELETE FROM founder_step_challenge WHERE id IN (SELECT id FROM founder_step_challenge WHERE expires<? LIMIT 100)',time-300).run();
  await q('DELETE FROM founder_step_used WHERE step<?',step-3).run();
  if(input.stepUp===undefined){
   if(!await rate('challenge',10))return limited(json);
   const id=crypto.randomUUID(),expires=time+120;
   await q('INSERT INTO founder_step_challenge(id,uid,edition,intent,expires) VALUES(?,?,?,?,?)',id,uid,edition,hash,expires).run();
   return json({error:'أدخل رمز تطبيق المصادقة للمؤسس.',code:'FOUNDER_STEPUP_REQUIRED',challenge:id,expires},428);
  }
  if(!await rate('verify',5))return limited(json);
  const {challenge,code}=input.stepUp??{};
  if(typeof challenge!=='string'||!uuid.test(challenge)||typeof code!=='string'||!/^\d{6}$/.test(code))return denied(json);
  const row=await q('SELECT 1 FROM founder_step_challenge WHERE id=? AND uid=? AND edition=? AND intent=? AND expires>? AND used_step IS NULL',challenge,uid,edition,hash,time).first();
  if(!row)return denied(json);
  let matched=null;
  for(const candidate of [step,step-1,step+1])if(equal(code,await totp(secret,candidate))&&matched===null)matched=candidate;
  if(matched===null)return denied(json);
  const consumed=await q(`UPDATE founder_step_challenge SET used_step=?
    WHERE id=? AND uid=? AND edition=? AND intent=? AND expires>? AND used_step IS NULL
    AND NOT EXISTS(SELECT 1 FROM founder_step_used WHERE uid=? AND edition=? AND step=?)`,matched,challenge,uid,edition,hash,Math.floor(Date.now()/1000),uid,edition,matched).run();
  return consumed.meta.changes?null:denied(json);
 }catch{return unavailable(json)}
}
