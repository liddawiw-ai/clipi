import {isAppOwner} from './app-owners.mjs';

export const rechargeAgentSchema = `CREATE TABLE IF NOT EXISTS recharge_agent(
  phone TEXT PRIMARY KEY, name TEXT NOT NULL, created_by TEXT NOT NULL
)`;

export const rechargeAgentDetailsSchema = `CREATE TABLE IF NOT EXISTS recharge_agent_details(
  phone TEXT PRIMARY KEY REFERENCES recharge_agent(phone) ON DELETE CASCADE,
  public_id TEXT NOT NULL DEFAULT '', countries TEXT NOT NULL DEFAULT ''
)`;

export async function rechargeAgentAccount(q, uid, configuredOwnerUid, input, json) {
  const canAdd = await isAppOwner(q, uid, configuredOwnerUid);
  if (input.op === 'rechargeAgentList') {
    const {results} = await q(`SELECT a.name, a.phone, d.public_id AS publicId, d.countries
      FROM recharge_agent a LEFT JOIN recharge_agent_details d ON d.phone=a.phone
      ORDER BY a.name, a.phone`).all();
    return json({canAdd, agents: results.map(({name, phone, publicId, countries}) => ({
      name, url: 'https://wa.me/' + phone,
      ...(publicId ? {publicId} : {}),
      ...(countries ? {countries: countries.split(',')} : {}),
    }))});
  }
  if (input.op !== 'rechargeAgentAdd' || !canAdd) return json({error:'غير مصرح'}, 403);

  const name = typeof input.name === 'string' ? input.name.trim() : '';
  const phone = typeof input.phone === 'string' ? input.phone.trim().replace(/^\+/, '') : '';
  if (!name || name.length > 65 || !/^[1-9]\d{7,14}$/.test(phone))
    return json({error:'أدخل اسم الوكيل ورقم واتساب دوليًا صحيحًا'}, 400);

  const publicId = typeof input.publicId === 'string' ? input.publicId.trim() : '';
  const countries = input.countries ?? [];
  if((input.publicId!=null&&typeof input.publicId!=='string') ||
      (publicId && !/^[\p{L}\p{N} _.-]{1,40}$/u.test(publicId)) ||
      !Array.isArray(countries) || countries.length>40 ||
      countries.some(code=>typeof code!=='string'||!/^[A-Z]{2}$/.test(code)))
    return json({error:'بيانات الوكيل أو رموز الدول غير صالحة'},400);

  await q('INSERT INTO recharge_agent(phone,name,created_by) VALUES(?,?,?) ON CONFLICT(phone) DO NOTHING',
    phone, name, uid).run();
  const saved = await q('SELECT name FROM recharge_agent WHERE phone=?', phone).first();
  if (saved?.name !== name) return json({error:'هذا الرقم مسجّل لوكيل آخر'}, 409);
  if(input.publicId!==undefined||input.countries!==undefined){
    await q(`INSERT INTO recharge_agent_details(phone,public_id,countries) VALUES(?,?,?)
      ON CONFLICT(phone) DO UPDATE SET
        public_id=CASE WHEN ? THEN excluded.public_id ELSE public_id END,
        countries=CASE WHEN ? THEN excluded.countries ELSE countries END`,
      phone,publicId,[...new Set(countries)].sort().join(','),
      Number(input.publicId!==undefined),Number(input.countries!==undefined)).run();
  }
  return json({saved:true});
}
