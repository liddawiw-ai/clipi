import {serviceCatalog,premiumItems} from '../pi-web/premium-catalog.mjs';
import {isAppOwner} from './app-owners.mjs';
import {linkedPi,linkStore} from './pi-account-link.mjs';

const vip=serviceCatalog.find(p=>p.id==='vip');
const week=vip.days*86400;
const defaultPrices=Object.fromEntries(Object.entries(premiumItems)
  .filter(([,item])=>item.price!=null).map(([sku,item])=>[sku,item.price]));
const ownerAccessSql=`SELECT 1 FROM premium_owner_access a WHERE a.uid=?
  AND (a.uid=? OR EXISTS(SELECT 1 FROM clipi_app_owner o WHERE o.uid=a.uid))`;
export const premiumSchema=[
  `CREATE TABLE IF NOT EXISTS premium_order(
    id TEXT PRIMARY KEY, uid TEXT NOT NULL, sku TEXT NOT NULL, network TEXT NOT NULL,
    price INTEGER NOT NULL CHECK(price>0), created INTEGER NOT NULL, payment TEXT UNIQUE,
    txid TEXT UNIQUE, granted INTEGER, closed INTEGER NOT NULL DEFAULT 0)`,
  'CREATE UNIQUE INDEX IF NOT EXISTS premium_open ON premium_order(uid,sku,network) WHERE granted IS NULL AND closed=0',
  'CREATE INDEX IF NOT EXISTS premium_inventory ON premium_order(uid,sku,granted)',
  'CREATE TABLE IF NOT EXISTS premium_owner_access(uid TEXT PRIMARY KEY NOT NULL)',
  'CREATE TABLE IF NOT EXISTS premium_price(sku TEXT PRIMARY KEY,price INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS premium_look(uid TEXT NOT NULL,slot TEXT NOT NULL,sku TEXT NOT NULL,PRIMARY KEY(uid,slot))'
];
const activeSql=`granted IS NOT NULL AND (sku<>'vip' OR granted+${week}>unixepoch())`;
function validSku(sku){return sku==='vip'||Object.hasOwn(premiumItems,sku)}
function network(env){return env.PI_GIFTS_NETWORK==='mainnet'?'Pi Network':env.PI_GIFTS_TESTNET==='1'?'Pi Testnet':null}
function isCancelled(payment){return payment.status?.cancelled===true||payment.status?.user_cancelled===true}
function hasNoTransaction(payment){
  return payment.transaction===null&&payment.status?.transaction_verified===false&&payment.status?.developer_completed===false;
}

export async function premiumAppearance(q,uid,configuredOwnerUid){
  const state=await q(`SELECT
    (EXISTS(SELECT 1 FROM premium_order WHERE uid=? AND sku='vip' AND ${activeSql})
      OR EXISTS(${ownerAccessSql})) AS vip,
    (SELECT sku FROM premium_look WHERE uid=? AND slot='frame') AS frame,
    (SELECT sku FROM premium_look WHERE uid=? AND slot='entrance') AS entrance,
    EXISTS(SELECT 1 FROM premium_order o JOIN premium_look l ON l.uid=o.uid AND l.sku=o.sku WHERE o.uid=? AND l.slot='frame' AND o.granted IS NOT NULL) AS ownsFrame,
    EXISTS(SELECT 1 FROM premium_order o JOIN premium_look l ON l.uid=o.uid AND l.sku=o.sku WHERE o.uid=? AND l.slot='entrance' AND o.granted IS NOT NULL) AS ownsEntrance`,uid,uid,configuredOwnerUid??null,uid,uid,uid,uid).first();
  return {vip:!!state.vip,frame:state.vip?(state.frame??'crown'):state.ownsFrame?state.frame:'',
    entrance:state.vip?(state.entrance??'ember-dragon'):state.ownsEntrance?state.entrance:''};
}

export async function premiumAccount(q,uid,input,env,json){
  const {op,sku}=input, net=network(env);
  if(!net)return json({error:'الدفع غير متاح حالياً.'},503);
  const priceFor=async key=>key==='vip'?vip.price:(await q('SELECT price FROM premium_price WHERE sku=?',key).first())?.price??premiumItems[key]?.price??null;
  if(op==='premiumState'){
    const [owned,prices,owner,appearance,pending,ownerAccess]=await Promise.all([
      q(`SELECT sku,payment,MAX(granted) AS granted FROM premium_order WHERE uid=? AND ${activeSql} GROUP BY sku`,uid).all(),
      q('SELECT sku,price FROM premium_price').all(),isAppOwner(q,uid,env.CLIPI_OWNER_UID),premiumAppearance(q,uid,env.CLIPI_OWNER_UID),
      q('SELECT sku,payment FROM premium_order WHERE uid=? AND network=? AND payment IS NOT NULL AND granted IS NULL AND closed=0',uid,net).all(),
      q(ownerAccessSql,uid,env.CLIPI_OWNER_UID??null).first()
    ]);
    return json({network:net,enabled:!!env.PI_NETWORK_API_KEY,owner,ownerAccess:!!ownerAccess,appearance,pending:pending.results,
      prices:{vip:vip.price,...defaultPrices,...Object.fromEntries(prices.results.map(p=>[p.sku,p.price]))},
      owned:owned.results.map(p=>({sku:p.sku,receipt:p.payment,expires:p.sku==='vip'?p.granted+week:null}))});
  }
  if(op==='premiumEnableOwnerAccess'){
    if(!await isAppOwner(q,uid,env.CLIPI_OWNER_UID))return json({error:'غير مصرح'},403);
    await q('INSERT OR IGNORE INTO premium_owner_access(uid) VALUES(?)',uid).run();
    return json({enabled:true});
  }
  if(op==='premiumPrice'){
    if(!await isAppOwner(q,uid,env.CLIPI_OWNER_UID))return json({error:'غير مصرح'},403);
    if(!Object.hasOwn(premiumItems,sku)||!Number.isSafeInteger(input.price)||input.price<1||input.price>1000000000000)
      return json({error:'سعر غير صالح'},400);
    await q('INSERT INTO premium_price(sku,price) VALUES(?,?) ON CONFLICT(sku) DO UPDATE SET price=excluded.price',sku,input.price).run();
    return json({saved:true});
  }
  if(op==='premiumEquip'){
    const slot=premiumItems[sku]?.slot;
    if(!Object.hasOwn(premiumItems,sku)||!slot)return json({error:'طلب غير صالح'},400);
    const result=await q(`INSERT INTO premium_look(uid,slot,sku) SELECT ?,?,? WHERE EXISTS
      (SELECT 1 FROM premium_order WHERE uid=? AND (sku=? OR (sku='vip' AND ?)) AND ${activeSql})
      OR EXISTS(${ownerAccessSql})
      ON CONFLICT(uid,slot) DO UPDATE SET sku=excluded.sku`,uid,slot,input.remove===true?'':sku,uid,sku,Number(!!premiumItems[sku].includedInVip),uid,env.CLIPI_OWNER_UID??null).run();
    return result.meta.changes?json({saved:true}):json({error:'يتطلب امتلاك المقتنى'},403);
  }
  if(!env.PI_NETWORK_API_KEY)return json({error:'الدفع غير متاح حالياً.'},503);
  if(op==='premiumQuote'){
    if(!validSku(sku))return json({error:'طلب غير صالح'},400);
    const price=await priceFor(sku);
    if(!price||price!==input.price)return json({error:'تغيّر السعر. حدّث العرض.'},409);
    const id=crypto.randomUUID();
    await q(`INSERT OR IGNORE INTO premium_order(id,uid,sku,network,price,created)
      SELECT ?,?,?,?,?,unixepoch() WHERE NOT EXISTS(SELECT 1 FROM premium_order WHERE uid=? AND sku=? AND ${activeSql})`,id,uid,sku,net,price,uid,sku).run();
    await q('UPDATE premium_order SET price=?,created=unixepoch() WHERE uid=? AND sku=? AND network=? AND closed=0 AND granted IS NULL AND payment IS NULL',price,uid,sku,net).run();
    const order=await q('SELECT id,price,payment FROM premium_order WHERE uid=? AND sku=? AND network=? AND granted IS NULL AND closed=0',uid,sku,net).first();
    return order?json(order):json({error:'مملوكة'},409);
  }
  if(!['premiumApprove','premiumComplete','premiumRestore','premiumRecordCancellation'].includes(op))return json({error:'طلب غير صالح'},400);
  const {paymentId,accessToken}=input;
  if(typeof paymentId!=='string'||!/^[a-zA-Z0-9_-]{1,128}$/.test(paymentId)||typeof accessToken!=='string'||!accessToken||accessToken.length>8192)
    return json({error:'طلب غير صالح'},400);
  const paymentPath='/payments/'+paymentId;
  async function pi(path,token=null,body=null){
    const res=await fetch('https://api.minepi.com/v2'+path,{method:body?'POST':'GET',headers:{
      Authorization:token?'Bearer '+token:'Key '+env.PI_NETWORK_API_KEY,'Content-Type':'application/json'},
      signal:AbortSignal.timeout(10000),body:body?JSON.stringify(body):undefined});
    if(!res.ok)throw Error('Pi upstream');
    return res.json();
  }
  try{
    const [me,initialPayment]=await Promise.all([pi('/me',accessToken),pi(paymentPath)]);
    let p=initialPayment;
    const piUid='pi:'+me.uid;
    if(!me.uid||p.user_uid!==me.uid||(uid!==piUid&&piUid!==await linkedPi(await linkStore(env),uid)))
      return json({error:'حساب Pi المفتوح مختلف عن حساب التطبيق.'},403);
    const m=p.metadata;
    if(p.identifier!==paymentId||p.direction!=='user_to_app'||p.network!==net||m?.kind!=='premium_service'||typeof m.order!=='string')
      return json({error:'الدفعة لا تطابق الطلب'},403);
    const order=await q('SELECT * FROM premium_order WHERE id=? AND uid=? AND network=?',m.order,uid,net).first();
    if(!order||order.sku!==m.sku||order.price/1000000!==p.amount||!validSku(order.sku)||!p.status)
      return json({error:'الدفعة لا تطابق الطلب'},403);
    if(isCancelled(p)){
      if(!hasNoTransaction(p))return json({error:'الدفعة بانتظار التأكيد'},409);
      await q('UPDATE premium_order SET closed=1 WHERE id=? AND payment=? AND granted IS NULL',order.id,paymentId).run();
      return json({cancelled:true});
    }
    if(op==='premiumRecordCancellation')return json({error:'الدفعة بانتظار التأكيد'},409);
    if(order.closed||(order.payment&&order.payment!==paymentId))return json({error:'الدفعة لا تطابق الطلب'},409);
    if(op==='premiumApprove'){
      const held=await q(`UPDATE premium_order SET payment=? WHERE id=? AND closed=0 AND price=?
        AND (payment=? OR (payment IS NULL AND created>=unixepoch()-900))`,paymentId,order.id,order.price,paymentId).run();
      if(!held.meta.changes)return json({error:'تغيّر السعر. حدّث العرض.'},409);
      if(!p.status.developer_approved)await pi(paymentPath+'/approve',null,{});
      return json({approved:true});
    }
    if(order.payment!==paymentId)return json({error:'الدفعة لا تطابق الطلب'},409);
    // Only an explicit check of the selected order can cancel an unsigned payment.
    if(op==='premiumRestore'&&input.closeUnpaid===true&&hasNoTransaction(p)){
      try{
        p=await pi(paymentPath+'/cancel',null,{});
      }catch{
        // The original transaction may have appeared while the cancellation was in progress.
        p=await pi(paymentPath);
      }
      if(p.identifier!==paymentId)return json({error:'الدفعة لا تطابق الطلب'},409);
      if(isCancelled(p)&&hasNoTransaction(p)){
        await q('UPDATE premium_order SET closed=1 WHERE id=? AND payment=? AND granted IS NULL',order.id,paymentId).run();
        return json({cancelled:true});
      }
    }
    if(isCancelled(p)||!p.status?.developer_approved)return json({error:'الدفعة بانتظار التأكيد'},409);
    const txid=op==='premiumRestore'?p.transaction?.txid:input.txid;
    if(typeof txid!=='string'||!/^[a-f0-9]{64}$/i.test(txid))return json({error:'الدفعة بانتظار التأكيد'},409);
    let confirmed=p;
    if(!p.status.developer_completed){
      try{confirmed=await pi(paymentPath+'/complete',null,{txid})}catch{confirmed=await pi(paymentPath)}
    }
    if(confirmed.identifier!==paymentId||confirmed.transaction?.txid!==txid||!confirmed.status?.developer_completed||
      !confirmed.status?.transaction_verified||confirmed.status.cancelled||confirmed.status.user_cancelled)
      return json({error:'الدفعة بانتظار التأكيد'},409);
    const row=await q('UPDATE premium_order SET granted=COALESCE(granted,unixepoch()),txid=? WHERE id=? AND payment=? AND closed=0 AND (txid IS NULL OR txid=?) RETURNING sku,granted',txid,order.id,paymentId,txid).first();
    return row?json({completed:true,sku:row.sku,receipt:paymentId}):json({error:'الدفعة بانتظار التأكيد'},409);
  }catch{return json({error:'تعذر تأكيد الدفعة. تحقق من المحفظة قبل إعادة المحاولة.'},502)}
}
