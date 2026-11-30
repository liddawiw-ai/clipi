import {ageMessages,checkBirthDate} from '../pi-web/registration-age.mjs';

// The initial snapshot is atomic within roomStore's migration batch. A number allocated later cannot establish a legacy account.
export const registrationSchema=[
  'CREATE TABLE IF NOT EXISTS registration_policy(id INTEGER PRIMARY KEY, activated_ms INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS registration_access(uid TEXT PRIMARY KEY, basis TEXT NOT NULL)',
  `CREATE TRIGGER IF NOT EXISTS registration_initial_accounts AFTER INSERT ON registration_policy BEGIN
    INSERT OR IGNORE INTO registration_access(uid,basis) SELECT uid,'existing' FROM public_numbers WHERE cost=0; END`,
  "INSERT OR IGNORE INTO registration_policy VALUES(1,unixepoch()*1000)"
];
export const ageError=(code,json)=>json({code,error:ageMessages[code]},code==='AGE_REQUIRED'?428:code==='UNDER_18'?403:400);

export async function admitted(q,uid,createdAt){
  if(await q('SELECT 1 FROM registration_access WHERE uid=? UNION ALL SELECT 1 FROM clipi_app_owner WHERE uid=? LIMIT 1',uid,uid).first())return true;
  const created=Number(createdAt);
  if(!Number.isSafeInteger(created)||created<=0)return false;
  const done=await q("INSERT OR IGNORE INTO registration_access(uid,basis) SELECT ?,'existing' FROM registration_policy WHERE id=1 AND ?<activated_ms",uid,created).run();
  return !!done.meta.changes||!!await q('SELECT 1 FROM registration_access WHERE uid=?',uid).first();
}
export async function admitBirthDate(q,uid,birthDate,json){
  const code=checkBirthDate(birthDate);
  if(code)return ageError(code,json);
  await q("INSERT OR IGNORE INTO registration_access(uid,basis) VALUES(?,'declared_18')",uid).run();
  return null;
}
export async function readRegistrationInput(request){
  if(!request.body)return {};
  if(request.headers.get('Content-Type')?.split(';')[0]!=='application/json')return {};
  const reader=request.body.getReader(),decoder=new TextDecoder();
  let length=0,body='';
  try{
    for(;;){
      const {value,done}=await reader.read();
      if(done)break;
      length+=value.length;
      if(length>512){await reader.cancel();return {}}
      body+=decoder.decode(value,{stream:true});
    }
    return JSON.parse(body+decoder.decode())||{};
  }catch{return {}}
}
