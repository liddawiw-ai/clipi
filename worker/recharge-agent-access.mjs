import {isAppOwner} from './app-owners.mjs';

export const rechargeAgentAccessSchema = `CREATE TABLE IF NOT EXISTS recharge_agent_access(
  uid TEXT PRIMARY KEY NOT NULL, assigned_by TEXT NOT NULL,
  active INTEGER NOT NULL CHECK(active IN(0,1)), changed INTEGER NOT NULL DEFAULT(unixepoch())
)`;

export async function hasRechargeAgentAccess(q, uid) {
  return Boolean(await q('SELECT 1 FROM recharge_agent_access WHERE uid=? AND active=1',uid).first());
}

export async function rechargeAgentAccess(q, actor, configuredOwner, input, json) {
  if (!await isAppOwner(q,actor,configuredOwner)) return json({error:'غير مصرح'},403);
  if (typeof input.number !== 'string' || !/^\d{3,15}$/.test(input.number))
    return json({error:'أدخل معرّف حساب صحيحًا.'},400);

  const account = await q(`SELECT n.uid,n.number,p.name,coalesce(a.active,0) AS active
    FROM public_numbers n LEFT JOIN short_profile p ON p.uid=n.uid
    LEFT JOIN recharge_agent_access a ON a.uid=n.uid
    WHERE n.number=? AND n.uid NOT GLOB 'pi:*'`,input.number).first();
  if (!account) return json({error:'حساب الهاتف غير موجود.'},404);
  if (input.op === 'rechargeAgentAccessLookup') return json({account:{...account,active:Boolean(account.active)}});
  if (input.op !== 'rechargeAgentAccessSet' || input.uid !== account.uid || typeof input.active !== 'boolean')
    return json({error:'طلب غير صالح'},400);

  await q(`INSERT INTO recharge_agent_access(uid,assigned_by,active)
    SELECT n.uid,?,? FROM public_numbers n WHERE n.uid=? AND n.number=? AND n.uid NOT GLOB 'pi:*'
      AND (?=? OR EXISTS(SELECT 1 FROM clipi_app_owner WHERE uid=?))
    ON CONFLICT(uid) DO UPDATE SET assigned_by=excluded.assigned_by,active=excluded.active,changed=unixepoch()
    WHERE active<>excluded.active`,
    actor,Number(input.active),account.uid,account.number,actor,configuredOwner??null,actor).run();
  const active = await hasRechargeAgentAccess(q,account.uid);
  if (active !== input.active) return json({error:'تغيّرت حالة الحساب. أعد البحث.',},409);
  return json({account:{...account,active}});
}
