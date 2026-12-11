// Keep historical pairs for payment reconciliation and to recognize an account holder’s two profiles.
export const piLoginLinkSchema = 'CREATE TABLE IF NOT EXISTS clipi_pi_login_link(pi_uid TEXT PRIMARY KEY NOT NULL,email_uid TEXT UNIQUE NOT NULL)';
const ready = new WeakSet();
export async function linkStore(env) {
  if (env.PI_GIFTS_NETWORK !== 'mainnet') return null;
  const db = env.PI_GIFTS_DB;
  if (!db) throw Error('Missing login database');
  if (!ready.has(db)) {
    const exists=await db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='clipi_pi_login_link'").first();
    if(!exists)await db.prepare(piLoginLinkSchema).run();
    ready.add(db);
  }
  return db;
}
export async function linkedEmail(db,piUid) {
  if (!db) return null;
  const row=await db.prepare('SELECT email_uid FROM clipi_pi_login_link WHERE pi_uid=?').bind(piUid).first();
  return row?.email_uid ?? null;
}
export async function linkedPi(db,emailUid) {
  if (!db) return null;
  const row=await db.prepare('SELECT pi_uid FROM clipi_pi_login_link WHERE email_uid=?').bind(emailUid).first();
  return row?.pi_uid ?? null;
}
export const differentAccountOwners=(left,right)=>`(${left}<>${right} AND NOT EXISTS (
  SELECT 1 FROM clipi_pi_login_link link WHERE
    (link.pi_uid=${left} AND link.email_uid=${right})
    OR (link.email_uid=${left} AND link.pi_uid=${right})
))`;

export async function sameAccountOwner(q,left,right){
  if(left===right)return true;
  if(left.startsWith('pi:')===right.startsWith('pi:'))return false;
  const [piUid,emailUid]=left.startsWith('pi:')?[left,right]:[right,left];
  return Boolean(await q('SELECT 1 FROM clipi_pi_login_link WHERE pi_uid=? AND email_uid=?',piUid,emailUid).first());
}
