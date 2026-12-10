import {piDisplayNumber,isReservedPiNumber,piNumberOffers} from './pi-number-store.mjs';
import {diamondBalance} from './diamond-wallet.mjs';
import {androidNumberOffers,customAndroidNumberOffer,isReservedNumber} from './android-number-catalog.mjs';
import {releaseExpiredAndroidNumbers} from './android-number-lease.mjs';

export const offers=['1234567','7777777','121212','345678','12221','12345','8888','1234','777','909','1122334','456789','67890','5656','787'];
export function price(id){
  const lengthPrice={7:50,6:200,5:1000,4:5000,3:20000}[id.length];
  const rare=new Set(id).size===1?5:new Set(id).size<=2?3:'01234567890'.includes(id)?2:1;
  return lengthPrice*rare;
}
export const spend=`(SELECT COALESCE(SUM(cost),0) FROM support_gift WHERE sender=?) + (SELECT COALESCE(SUM(cost),0) FROM diamond_gift WHERE sender=?) + (SELECT COALESCE(SUM(cost),0) FROM public_numbers WHERE uid=? AND wallet_scope IS NOT 'phone')`;
export async function standardNumber(q,uid){
  let normal=await q('SELECT number FROM public_numbers WHERE uid=? AND cost=0',uid).first();
  for(let i=0;!normal&&i<32;i++){
    const n=String(1000000+crypto.getRandomValues(new Uint32Array(1))[0]%9000000);
    if(isReservedNumber(n)||isReservedPiNumber(n)||offers.includes(n))continue;
    await q(`INSERT OR IGNORE INTO public_numbers(number,uid,cost) SELECT ?,?,0
      WHERE NOT EXISTS(SELECT 1 FROM android_owner_number WHERE number=?)`,n,uid,n).run();
    normal=await q('SELECT number FROM public_numbers WHERE uid=? AND cost=0',uid).first();
  }
  return normal;
}
async function quotedAndroidNumber(q,number){
  const custom=customAndroidNumberOffer(number);
  if(!custom||isReservedPiNumber(number))return null;
  if(isReservedNumber(number)){
    const listed=(await androidNumberOffers(q)).find(offer=>offer.number===number);
    if(listed)return listed;
  }
  return custom;
}

async function quoteAndroidNumber(q,number,json){
  if(!customAndroidNumberOffer(number))
    return json({error:'أدخل رقمًا من 3 إلى 7 خانات يبدأ من 1 إلى 9.'},400);
  const offer=await quotedAndroidNumber(q,number);
  if(!offer||await q(`SELECT 1 WHERE EXISTS(SELECT 1 FROM public_numbers WHERE number=?)
    OR EXISTS(SELECT 1 FROM android_number_lease WHERE number=?)
    OR EXISTS(SELECT 1 FROM pi_number_lease WHERE number=?)
    OR EXISTS(SELECT 1 FROM android_owner_number WHERE number=?)`,number,number,number,number).first())
    return json({error:'هذا الرقم لم يعد متاحًا للبيع'},409);
  return json({quote:offer});
}

async function buyAndroidNumber(q,uid,input,json,now){
  const id=input.number;
  const custom=input.custom===true;
  if(typeof id!=='string'||(custom?!customAndroidNumberOffer(id):!isReservedNumber(id)))return json({error:'رقم غير متاح'},400);
  const current=await q('SELECT uid,expires_at,released FROM android_number_lease WHERE number=?',id).first();
  if(current){
    if(current.uid===uid&&!current.released&&current.expires_at>now)return null;
    return json({error:'هذا الرقم لم يعد متاحًا للبيع'},409);
  }
  const offer=custom?await quotedAndroidNumber(q,id):
    (await androidNumberOffers(q)).find(({number})=>number===id);
  if(!offer)return json({error:'هذا الرقم لم يعد متاحًا للبيع'},409);
  if(custom&&input.cost!==offer.cost)return json({error:'أعد عرض سعر الرقم قبل الشراء.'},409);
  if(input.days!==offer.days)return json({error:'حدّث التطبيق وافتح متجر الأرقام لتأكيد مدة صلاحية الرقم قبل الشراء.'},409);
  await q(`INSERT OR IGNORE INTO android_number_lease(number,uid,cost,expires_at)
    SELECT ?,?,?,? WHERE (${diamondBalance(true)}) >= ?
      AND NOT EXISTS(SELECT 1 FROM public_numbers WHERE number=?)
      AND NOT EXISTS(SELECT 1 FROM pi_number_lease WHERE number=?)
      AND NOT EXISTS(SELECT 1 FROM android_owner_number WHERE number=?)`,
    id,uid,offer.cost,now+offer.days*86400,uid,uid,offer.cost,id,id,id).run();
  const awarded=await q('SELECT uid FROM android_number_lease WHERE number=?',id).first();
  if(awarded?.uid===uid)return null;
  return json({error:awarded?'هذا الرقم مباع':'رصيد الماس غير كافٍ أو الرقم لم يعد متاحًا'},409);
}

async function piNumberAccount(q,uid,input,json,normalNumber){
  const now=Math.floor(Date.now()/1000);
  if(input.op==='buy'){
    if(typeof input.number!=='string'||!isReservedPiNumber(input.number))return json({error:'رقم غير متاح'},400);
    const prior=await q('SELECT uid,expires_at FROM pi_number_lease WHERE number=?',input.number).first();
    if(prior&&(prior.uid!==uid||prior.expires_at<=now))return json({error:'هذا الرقم لم يعد متاحًا للبيع'},409);
    if(!prior){
      const offer=(await piNumberOffers(q)).find(item=>item.number===input.number);
      if(!offer||input.days!==offer.days)return json({error:'أعد فتح المتجر وأكّد صلاحية الرقم'},409);
      const awarded=await q(`INSERT OR IGNORE INTO pi_number_lease(number,uid,cost,expires_at)
        SELECT ?,?,?,? WHERE (${diamondBalance(false)})>=?
          AND NOT EXISTS(SELECT 1 FROM public_numbers WHERE number=?)
        RETURNING number`,offer.number,uid,offer.cost,now+offer.days*86400,uid,uid,offer.cost,offer.number).first();
      if(!awarded){
        const retry=await q('SELECT uid FROM pi_number_lease WHERE number=?',offer.number).first();
        if(retry?.uid!==uid)return json({error:'رصيد ألماس Pi غير كافٍ أو الرقم لم يعد متاحًا'},409);
      }
    }
  }
  if(input.op==='equip'){
    const owned=await q(`SELECT number FROM pi_number_lease WHERE uid=? AND number=? AND expires_at>unixepoch()
      UNION ALL SELECT number FROM public_numbers WHERE uid=? AND number=? AND wallet_scope IS NOT 'phone'`,
      uid,input.number,uid,input.number).first();
    if(!owned)return json({error:'الرقم غير مملوك للحساب أو انتهت صلاحيته'},403);
    await q(`INSERT INTO pi_selected_number(uid,number) VALUES(?,?)
      ON CONFLICT(uid) DO UPDATE SET number=excluded.number`,uid,input.number).run();
  }
  const {number,balance}=await q(`SELECT COALESCE(${piDisplayNumber('subject.uid')},?) AS number,
      ${diamondBalance(false)} AS balance FROM (SELECT ? AS uid) subject`,normalNumber,uid,uid,uid).first();
  const owned=(await q(`SELECT number,expires_at FROM pi_number_lease WHERE uid=? AND expires_at>unixepoch()
    UNION ALL SELECT number,NULL FROM public_numbers WHERE uid=? AND wallet_scope IS NOT 'phone'`,uid,uid).all()).results;
  const expiries=Object.fromEntries(owned.filter(item=>item.expires_at!=null).map(item=>[item.number,item.expires_at]));
  return json({number,balance,purchasedDiamonds:balance,owned:owned.map(item=>item.number),expiries,offers:await piNumberOffers(q)});
}

const validPublicNumber=number=>typeof number==='string'&&/^[1-9][0-9]{0,6}$/.test(number);
const invalidPublicNumber=json=>json({error:'أدخل من خانة واحدة إلى 7 خانات، بدءًا من 1 إلى 9.'},400);

async function selectOwnedNumber(q,uid,number){
  return q(`INSERT INTO selected_number(uid,number)
    SELECT uid,number FROM public_numbers WHERE uid=? AND number=?
    ON CONFLICT(uid) DO UPDATE SET number=excluded.number RETURNING number`,uid,number).first();
}

async function selectManagedAndroidNumber(q,uid,id,standard){
  if(id===standard){
    await q(`INSERT OR IGNORE INTO pi_selected_number(uid,number)
      SELECT s.uid,s.number FROM selected_number s JOIN public_numbers n ON n.uid=s.uid AND n.number=s.number
      WHERE s.uid=? AND n.wallet_scope IS NOT 'phone'`,uid).run();
    return selectOwnedNumber(q,uid,id);
  }
  if(isReservedNumber(id)||isReservedPiNumber(id)||offers.includes(id))return null;
  return q(`INSERT INTO android_owner_number(uid,number) SELECT ?,?
    WHERE NOT EXISTS(SELECT 1 FROM public_numbers WHERE number=?)
      AND NOT EXISTS(SELECT 1 FROM android_number_lease WHERE number=?)
      AND NOT EXISTS(SELECT 1 FROM pi_number_lease WHERE number=?)
      AND NOT EXISTS(SELECT 1 FROM android_owner_number WHERE number=? AND uid<>?)
    ON CONFLICT(uid) DO UPDATE SET number=excluded.number RETURNING number`,uid,id,id,id,id,id,uid).first();
}

const unavailablePublicNumber=json=>json({error:'المعرّف غير متاح. اختر رقمًا آخر.'},409);

export async function manageUserPublicNumber(q,actor,input,json,androidOwner){
  if(!androidOwner)return json({error:'غير مصرح'},403);
  const {targetUid,number}=input;
  if(typeof targetUid!=='string'||!targetUid.trim()||targetUid.length>128||
    targetUid===actor||/^(pi:|clipi:)/.test(targetUid))return json({error:'طلب غير صالح'},400);
  if(!validPublicNumber(number))return invalidPublicNumber(json);
  const target=await q(`SELECT 1 WHERE EXISTS(SELECT 1 FROM public_numbers WHERE uid=? AND cost=0)
    OR EXISTS(SELECT 1 FROM short_profile WHERE uid=?)`,targetUid,targetUid).first();
  if(!target)return json({error:'الحساب غير موجود'},404);
  const normal=await standardNumber(q,targetUid);
  if(!normal)return json({error:'تعذّر تخصيص رقم الآن'},503);
  const selected=await selectManagedAndroidNumber(q,targetUid,number,normal.number);
  return selected?json({uid:targetUid,number:selected.number}):unavailablePublicNumber(json);
}

export async function account(q,uid,input,allowance,json,mobile=false,piStore=false,canChangeOwnerNumber=false){
  const changeOwnerNumber=input.op==='ownerChangePublicNumber';
  if(changeOwnerNumber&&(!mobile||!canChangeOwnerNumber))return json({error:'غير مصرح'},403);
  if(changeOwnerNumber&&!validPublicNumber(input.number))return invalidPublicNumber(json);
  const now=Math.floor(Date.now()/1000);
  await releaseExpiredAndroidNumbers(q,now);
  if(input.op==='customNumberQuote')return mobile?quoteAndroidNumber(q,input.number,json):json({error:'غير مصرح'},403);
  const normal=await standardNumber(q,uid);
  if(!normal)return json({error:'تعذّر تخصيص رقم الآن'},503);
  if(piStore)return piNumberAccount(q,uid,input,json,normal.number);
  if(changeOwnerNumber){
    const selected=await selectManagedAndroidNumber(q,uid,input.number,normal.number);
    if(!selected)return unavailablePublicNumber(json);
  }
  if(input.op==='buy'&&mobile){
    const declined=await buyAndroidNumber(q,uid,input,json,now);
    if(declined)return declined;
  }
  if(input.op==='buy'&&!mobile){
    const id=input.number;
    if(!offers.includes(id))return json({error:'رقم غير متاح'},400);
    const cost=price(id);
    await q(`INSERT OR IGNORE INTO public_numbers(uid,number,cost)
      SELECT ?,?,? WHERE ? >= ? + ${spend}
        AND NOT EXISTS(SELECT 1 FROM android_number_lease WHERE number=?)`,uid,id,cost,allowance,cost,uid,uid,uid,id).run();
    const bought=await q('SELECT uid FROM public_numbers WHERE number=?',id).first();
    if(bought?.uid!==uid)return json({error:bought?'هذا الرقم مباع':'رصيد الماس غير كافٍ أو الرقم غير متاح'},409);
  }
  if(input.op==='equip'||(input.op==='buy'&&!mobile)){
    const active=await selectOwnedNumber(q,uid,input.number);
    if(!active)return json({error:'الرقم غير مملوك للحساب'},403);
  }
  const active=await q('SELECT number FROM selected_number WHERE uid=?',uid).first();
  const owned=(await q(`SELECT n.number,l.expires_at FROM public_numbers n
    LEFT JOIN android_number_lease l ON n.number=l.number AND l.released=0 WHERE n.uid=?`,uid).all()).results;
  const {purchasedDiamonds}=await q(`SELECT ${diamondBalance(mobile)} AS purchasedDiamonds`,uid,uid).first();
  const balance=mobile?purchasedDiamonds:
    (await q(`SELECT ? - (${spend}) AS balance`,allowance,uid,uid,uid).first()).balance;
  const available=mobile?await androidNumberOffers(q):
    (await q(`SELECT value AS number FROM json_each(?) AS pool
      WHERE NOT EXISTS(SELECT 1 FROM public_numbers WHERE number=pool.value)
        AND NOT EXISTS(SELECT 1 FROM android_number_lease WHERE number=pool.value)
      ORDER BY pool.key`,JSON.stringify(offers)).all()).results.map(({number})=>({number,cost:price(number)}));
  const expiries=Object.fromEntries(owned.filter(row=>row.expires_at!=null).map(row=>[row.number,row.expires_at]));
  return json({number:active?.number||normal.number,owned:owned.map(row=>row.number),balance,purchasedDiamonds,offers:available,...(mobile?{expiries}:{})});
}
