// One bounded operational row. No content, identifiers, raw exception text,
// request details or credentials are ever stored; diagnostics are best-effort.
const stores=new WeakMap();
const phases=new Set(['input','gateway','intercept','start','timeout','monitor']);
const errors=new Set(['TypeError','RangeError','Error','AbortError','TimeoutError']);
const fixedCodes=new Set(['ok','missing_container','missing_token','missing_exports','missing_gateway','unknown',...errors]);
export function encoderErrorCode(error) {
  try {return errors.has(error?.name)?error.name:'unknown';}
  catch {return 'unknown';}
}
function ensure(db){
  if(!stores.has(db)){
    stores.set(db,Promise.resolve().then(()=>db.prepare(`CREATE TABLE IF NOT EXISTS pi_short_encoder_health(
      id INTEGER PRIMARY KEY CHECK(id=1),
      scheduler_code TEXT,scheduler_at INTEGER,
      encoder_phase TEXT,encoder_code TEXT,encoder_at INTEGER,
      gateway_phase TEXT,gateway_status INTEGER,gateway_at INTEGER
    )`).run()).catch(error=>{stores.delete(db);throw error;}));
  }
  return stores.get(db);
}
const now=()=>Math.floor(Date.now()/1000);
async function write(env,sql,values){
  const db=env?.PI_GIFTS_DB;
  if(!db)return;
  try {await ensure(db);await db.prepare(sql).bind(...values,now()).run();}
  catch { /* Never interfere with actual uploads, scheduler or processor. */ }
}
function validCode(code){return fixedCodes.has(code)||/^exit_(?:[0-9]|[1-9][0-9]|1[0-9]{2}|2[0-4][0-9]|25[0-5])$/.test(code);}
export function noteEncoder(env,phase,code){
  if(!phases.has(phase)||typeof code!=='string'||!validCode(code))return Promise.resolve();
  return write(env,`INSERT INTO pi_short_encoder_health(id,encoder_phase,encoder_code,encoder_at) VALUES(1,?,?,?)
    ON CONFLICT(id) DO UPDATE SET encoder_phase=excluded.encoder_phase,encoder_code=excluded.encoder_code,encoder_at=excluded.encoder_at`,[phase,code]);
}
export function noteScheduler(env,code){
  if(typeof code!=='string'||!validCode(code))return Promise.resolve();
  return write(env,`INSERT INTO pi_short_encoder_health(id,scheduler_code,scheduler_at) VALUES(1,?,?)
    ON CONFLICT(id) DO UPDATE SET scheduler_code=excluded.scheduler_code,scheduler_at=excluded.scheduler_at`,[code]);
}
export function noteGateway(env,phase,status){
  if(!['claim','publish'].includes(phase)||!Number.isInteger(status)||status<100||status>599)return Promise.resolve();
  return write(env,`INSERT INTO pi_short_encoder_health(id,gateway_phase,gateway_status,gateway_at) VALUES(1,?,?,?)
    ON CONFLICT(id) DO UPDATE SET gateway_phase=excluded.gateway_phase,gateway_status=excluded.gateway_status,gateway_at=excluded.gateway_at`,[phase,status]);
}
export function monitorCode(error){
  try {const code=error?.exitCode;return Number.isInteger(code)&&code>=0&&code<=255?'exit_'+code:encoderErrorCode(error);}
  catch {return 'unknown';}
}
