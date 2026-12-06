import {isAppOwner} from './app-owners.mjs';
import {hasRechargeAgentAccess} from './recharge-agent-access.mjs';

export const rechargeAgentStockSchema = [
  `CREATE TABLE IF NOT EXISTS recharge_agent_stock(
    uid TEXT PRIMARY KEY NOT NULL, diamonds INTEGER NOT NULL CHECK(diamonds>=0)
  )`,
  `CREATE TABLE IF NOT EXISTS recharge_agent_movement(
    nonce TEXT PRIMARY KEY NOT NULL, actor TEXT NOT NULL, agent TEXT NOT NULL,
    recipient TEXT NOT NULL, number TEXT NOT NULL, diamonds INTEGER NOT NULL CHECK(diamonds>0),
    kind TEXT NOT NULL CHECK(kind IN('allocate','transfer')), method TEXT, created INTEGER NOT NULL DEFAULT(unixepoch()),
    CHECK((kind='allocate' AND method IS NULL) OR (kind='transfer' AND method IS NOT NULL AND method IN('bank','cliq')))
  )`,
  'CREATE INDEX IF NOT EXISTS recharge_agent_movement_actor ON recharge_agent_movement(actor,kind)',
  `CREATE TRIGGER IF NOT EXISTS recharge_agent_stock_allocate AFTER INSERT ON recharge_agent_movement
  WHEN NEW.kind='allocate' BEGIN
    INSERT INTO recharge_agent_stock(uid,diamonds) VALUES(NEW.agent,NEW.diamonds)
    ON CONFLICT(uid) DO UPDATE SET diamonds=diamonds+excluded.diamonds;
  END`,
  `CREATE TRIGGER IF NOT EXISTS recharge_agent_stock_transfer AFTER INSERT ON recharge_agent_movement
  WHEN NEW.kind='transfer' BEGIN
    UPDATE recharge_agent_stock SET diamonds=diamonds-NEW.diamonds WHERE uid=NEW.agent;
    INSERT INTO diamond_purchase(payment,uid,diamonds,txid)
    VALUES('agent-recharge:'||NEW.nonce,NEW.recipient,NEW.diamonds,'agent-recharge:'||NEW.nonce);
  END`
];

const validNumber = number => typeof number==='string' && /^\d{3,15}$/.test(number);
const validNonce = nonce => typeof nonce==='string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(nonce);
const stockBalance = async(q,uid)=>(await q('SELECT diamonds FROM recharge_agent_stock WHERE uid=?',uid).first())?.diamonds??0;

export async function rechargeAgentStock(q,actor,configuredOwner,input,json) {
  const ownerOperation=input.op==='rechargeAgentAllocate'||input.op==='rechargeAgentAllocations';
  const allowed=ownerOperation?await isAppOwner(q,actor,configuredOwner):await hasRechargeAgentAccess(q,actor);
  if (!allowed) return json({error:'غير مصرح'},403);

  if (input.op==='rechargeAgentTransfers'||input.op==='rechargeAgentAllocations') {
    const kind=ownerOperation?'allocate':'transfer';
    const {results}=await q(`SELECT m.nonce,m.number,m.diamonds,m.created,m.method,p.name
      FROM recharge_agent_movement m LEFT JOIN short_profile p ON p.uid=m.recipient
      WHERE m.actor=? AND m.kind=? ORDER BY m.rowid DESC LIMIT 20`,actor,kind).all();
    return json({recharges:results,...(ownerOperation?{}:{stock:await stockBalance(q,actor)})});
  }
  if (!validNumber(input.number)) return json({error:'أدخل معرّف حساب صحيحًا.'},400);
  if (input.op==='rechargeAgentRecipient') {
    const account=await q(`SELECT n.uid,n.number,p.name FROM public_numbers n
      LEFT JOIN short_profile p ON p.uid=n.uid WHERE n.number=? AND n.uid NOT GLOB 'pi:*' AND n.uid<>?`,
      input.number,actor).first();
    return account?json({account}):json({error:'حساب الهاتف غير موجود.'},404);
  }

  const {uid,number,diamonds}=input;
  if (typeof uid!=='string'||!uid||uid.length>128||!validNonce(input.nonce)||
      !Number.isSafeInteger(diamonds)||diamonds<1||!Number.isSafeInteger(diamonds*100))
    return json({error:'أدخل كمية ألماس صحيحة.'},400);
  const nonce=input.nonce.toLowerCase();
  const kind=ownerOperation?'allocate':'transfer';
  const agent=ownerOperation?uid:actor;
  const method=ownerOperation?null:input.method;
  if(kind==='transfer'&&!['bank','cliq'].includes(method))
    return json({error:'حدّد طريقة استلام المبلغ.'},400);
  const insert=`INSERT INTO recharge_agent_movement(nonce,actor,agent,recipient,number,diamonds,kind,method)
    SELECT ?,?,?,n.uid,n.number,?,?,? FROM public_numbers n WHERE n.uid=? AND n.number=? AND n.uid NOT GLOB 'pi:*'`;
  if (ownerOperation) {
    await q(`${insert} AND (?=? OR EXISTS(SELECT 1 FROM clipi_app_owner WHERE uid=?))
      AND EXISTS(SELECT 1 FROM recharge_agent_access WHERE uid=n.uid AND active=1)
      AND coalesce((SELECT diamonds FROM recharge_agent_stock WHERE uid=n.uid),0)<=?
      ON CONFLICT(nonce) DO NOTHING`,nonce,actor,agent,diamonds,kind,method,uid,number,actor,configuredOwner??null,actor,
      Math.floor(Number.MAX_SAFE_INTEGER/100)-diamonds).run();
  } else if(input.op==='rechargeAgentTransfer') {
    await q(`${insert} AND n.uid<>?
      AND EXISTS(SELECT 1 FROM recharge_agent_access WHERE uid=? AND active=1)
      AND EXISTS(SELECT 1 FROM recharge_agent_stock WHERE uid=? AND diamonds>=?)
      ON CONFLICT(nonce) DO NOTHING`,nonce,actor,agent,diamonds,kind,method,uid,number,actor,actor,actor,diamonds).run();
  } else return json({error:'طلب غير صالح'},400);
  const receipt=await q(`SELECT nonce,recipient AS uid,number,diamonds,created,kind,method
    FROM recharge_agent_movement WHERE nonce=? AND actor=?`,nonce,actor).first();
  if (!receipt&&kind==='transfer'&&await stockBalance(q,actor)<diamonds)
    return json({error:'رصيد الشحن لدى الوكيل غير كافٍ.'},409);
  if (!receipt||receipt.kind!==kind||receipt.uid!==uid||receipt.number!==number||receipt.diamonds!==diamonds||receipt.method!==method)
    return json({error:'تعذّر مطابقة عملية الشحن. راجع السجل.'},409);
  return json({receipt,stock:await stockBalance(q,agent)});
}
