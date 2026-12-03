import {isAppOwner} from './app-owners.mjs';

export const rechargeAgentSchema = `CREATE TABLE IF NOT EXISTS recharge_agent(
  phone TEXT PRIMARY KEY, name TEXT NOT NULL, created_by TEXT NOT NULL
)`;

export async function rechargeAgentAccount(q, uid, configuredOwnerUid, input, json) {
  const canAdd = await isAppOwner(q, uid, configuredOwnerUid);
  if (input.op === 'rechargeAgentList') {
    const {results} = await q('SELECT name, phone FROM recharge_agent ORDER BY name, phone').all();
    return json({canAdd, agents: results.map(({name, phone}) => ({name, url: 'https://wa.me/' + phone}))});
  }
  if (input.op !== 'rechargeAgentAdd' || !canAdd) return json({error:'غير مصرح'}, 403);

  const name = typeof input.name === 'string' ? input.name.trim() : '';
  const phone = typeof input.phone === 'string' ? input.phone.trim().replace(/^\+/, '') : '';
  if (!name || name.length > 65 || !/^[1-9]\d{7,14}$/.test(phone))
    return json({error:'أدخل اسم الوكيل ورقم واتساب دوليًا صحيحًا'}, 400);

  await q('INSERT INTO recharge_agent(phone,name,created_by) VALUES(?,?,?) ON CONFLICT(phone) DO NOTHING',
    phone, name, uid).run();
  const saved = await q('SELECT name FROM recharge_agent WHERE phone=?', phone).first();
  if (saved?.name !== name) return json({error:'هذا الرقم مسجّل لوكيل آخر'}, 409);
  return json({saved:true});
}
