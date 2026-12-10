export const androidNumberLeaseSchema = [
  `CREATE TABLE IF NOT EXISTS android_number_lease(
    number TEXT PRIMARY KEY, uid TEXT NOT NULL, cost INTEGER NOT NULL CHECK(cost>0),
    expires_at INTEGER NOT NULL, released INTEGER NOT NULL DEFAULT 0)`,
  'CREATE INDEX IF NOT EXISTS android_number_lease_expiry ON android_number_lease(expires_at) WHERE released=0',
  'CREATE INDEX IF NOT EXISTS android_number_lease_owner ON android_number_lease(uid)'
];

export const androidNumberLeaseTriggers = [
  `CREATE TRIGGER IF NOT EXISTS android_number_lease_grant AFTER INSERT ON android_number_lease BEGIN
    INSERT INTO public_numbers(number,uid,cost,wallet_scope) VALUES(NEW.number,NEW.uid,NEW.cost,'phone');
    INSERT INTO selected_number(uid,number) VALUES(NEW.uid,NEW.number)
      ON CONFLICT(uid) DO UPDATE SET number=excluded.number;
  END`,
  `CREATE TRIGGER IF NOT EXISTS android_number_lease_release AFTER UPDATE OF released ON android_number_lease
    WHEN OLD.released=0 AND NEW.released=1 BEGIN
    DELETE FROM selected_number WHERE uid=NEW.uid AND number=NEW.number;
    DELETE FROM public_numbers WHERE number=NEW.number AND uid=NEW.uid AND wallet_scope='phone';
  END`
];

export async function releaseExpiredAndroidNumbers(q,now=Math.floor(Date.now()/1000)){
  await q(`UPDATE android_number_lease SET released=1
    WHERE released=0 AND expires_at<=?`,now).run();
}
