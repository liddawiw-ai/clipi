import {isAppOwner} from './app-owners.mjs';
import {diamondBalance} from './diamond-wallet.mjs';

export const ownerDiamondRechargeSchema = [
  `CREATE TABLE IF NOT EXISTS owner_diamond_recharge(
    actor TEXT NOT NULL, nonce TEXT NOT NULL UNIQUE, uid TEXT NOT NULL, number TEXT NOT NULL,
    diamonds INTEGER NOT NULL CHECK(diamonds>0), created INTEGER NOT NULL DEFAULT(unixepoch()),
    PRIMARY KEY(actor,nonce))`,
  `CREATE TRIGGER IF NOT EXISTS owner_diamond_recharge_credit
    AFTER INSERT ON owner_diamond_recharge BEGIN
      INSERT INTO diamond_purchase(payment,uid,diamonds,txid)
      VALUES('owner-recharge:'||NEW.nonce,NEW.uid,NEW.diamonds,
        'owner-recharge:'||NEW.nonce);
    END`
];

const validNumber = value => typeof value === 'string' && /^\d{3,15}$/.test(value);
const validNonce = value => typeof value === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);

export async function ownerDiamondRecharge(q, actor, configuredOwner, input, json) {
  if (!await isAppOwner(q, actor, configuredOwner)) return json({error:'غير مصرح'},403);

  if (input.op === 'ownerDiamondHistory'||input.op === 'ownerDiamondDeductionHistory') {
    const ledger=input.op==='ownerDiamondHistory'?'owner_diamond_recharge':'owner_diamond_deduction';
    const {results} = await q(`SELECT r.nonce,r.number,r.diamonds,r.created,p.name
      FROM ${ledger} r LEFT JOIN short_profile p ON p.uid=r.uid
      WHERE r.actor=? ORDER BY r.rowid DESC LIMIT 20`,actor).all();
    return json({recharges:results});
  }

  if (!validNumber(input.number)) return json({error:'أدخل معرّف حساب صحيحًا.'},400);
  if (input.op === 'ownerDiamondLookup'||input.op === 'ownerDiamondDeductionLookup') {
    const account = await q(`SELECT n.uid,n.number,p.name FROM public_numbers n
      LEFT JOIN short_profile p ON p.uid=n.uid WHERE n.number=? AND n.uid NOT GLOB 'pi:*'`,
      input.number).first();
    if(!account)return json({error:'حساب الهاتف غير موجود.'},404);
    if(input.op==='ownerDiamondDeductionLookup'){
      const balance=await q(`SELECT ${diamondBalance(true)} AS diamonds`,account.uid,account.uid).first();
      account.balance=Math.max(0,balance.diamonds);
    }
    return json({account});
  }

  const {number, uid, diamonds} = input;
  const deduction=input.op==='ownerDiamondDeduct';
  if ((!deduction&&input.op!=='ownerDiamondRecharge') || typeof uid !== 'string' || !uid || uid.length > 128 ||
      !validNonce(input.nonce) || !Number.isSafeInteger(diamonds) || diamonds < 1 || !Number.isSafeInteger(diamonds*100)) {
    return json({error:'أدخل كمية ألماس صحيحة.'},400);
  }
  const nonce = input.nonce.toLowerCase();
  if(deduction){
    // A single conditional insert checks available funds and records the debit together.
    await q(`INSERT INTO owner_diamond_deduction(actor,nonce,uid,number,diamonds)
      SELECT ?,?,n.uid,n.number,? FROM public_numbers n
      WHERE n.number=? AND n.uid=? AND n.uid NOT GLOB 'pi:*'
        AND (?=? OR EXISTS(SELECT 1 FROM clipi_app_owner WHERE uid=?))
        AND (${diamondBalance(true)})>=?
      ON CONFLICT(nonce) DO NOTHING`,actor,nonce,diamonds,number,uid,actor,configuredOwner??null,actor,uid,uid,diamonds).run();
    const receipt=await q('SELECT uid,number,diamonds,nonce,created FROM owner_diamond_deduction WHERE actor=? AND nonce=?',actor,nonce).first();
    if(receipt?.uid!==uid||receipt.number!==number||receipt.diamonds!==diamonds)
      return json({error:'الرصيد الحقيقي غير كافٍ أو تعذّر مطابقة عملية الخصم.'},409);
    const balance=await q(`SELECT ${diamondBalance(true)} AS diamonds`,uid,uid).first();
    return json({receipt,balance:Math.max(0,balance.diamonds)});
  }
  // Proof of ownership, recipient binding and ledger credit all apply in the write statement.
  await q(`INSERT INTO owner_diamond_recharge(actor,nonce,uid,number,diamonds)
    SELECT ?,?,n.uid,n.number,? FROM public_numbers n
    WHERE n.number=? AND n.uid=? AND n.uid NOT GLOB 'pi:*'
      AND (?=? OR EXISTS(SELECT 1 FROM clipi_app_owner WHERE uid=?))
    ON CONFLICT(nonce) DO NOTHING`,
    actor,nonce,diamonds,number,uid,actor,configuredOwner??null,actor).run();

  const receipt = await q(`SELECT uid,number,diamonds,nonce,created FROM owner_diamond_recharge
    WHERE actor=? AND nonce=?`,actor,nonce).first();
  if (!receipt || receipt.uid !== uid || receipt.number !== number || receipt.diamonds !== diamonds) {
    return json({error:'تعذّر مطابقة عملية الشحن. راجع السجل.'},409);
  }
  return json({receipt});
}
