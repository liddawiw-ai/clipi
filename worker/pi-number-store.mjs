import {piAccountDeletionSchema} from './moderation.mjs';
import {isReservedNumber} from './android-number-catalog.mjs';

const digits='123456789';
const pairs=Array.from(digits).flatMap(a=>Array.from(digits).filter(b=>a!==b).map(b=>a+b));
const unique=candidates=>[...new Set(candidates)].filter(n=>!isReservedNumber(n));
const catalog=[
  {cost:250,days:14,count:110,numbers:unique(pairs.flatMap(pair=>Array.from(digits,c=>pair+'0'+c+pair+'0')))},
  {cost:600,days:14,count:65,numbers:unique(pairs.flatMap(([a,b])=>Array.from(digits,c=>a+b+c+'0'+c+b+a)))},
  {cost:1250,days:7,count:25,numbers:unique(pairs.flatMap(([a,b])=>[a+a+b+b+a+a+b,b+a+'00'+a+b+'0']))}
];
const reserved=new Set(catalog.flatMap(tier=>tier.numbers));
export const isReservedPiNumber=number=>reserved.has(number);

export const piNumberSchema=[
  piAccountDeletionSchema,
  `CREATE TABLE IF NOT EXISTS pi_number_lease(number TEXT PRIMARY KEY,uid TEXT NOT NULL,
    cost INTEGER NOT NULL CHECK(cost>0),expires_at INTEGER NOT NULL)`,
  'CREATE INDEX IF NOT EXISTS pi_number_lease_owner ON pi_number_lease(uid,expires_at)',
  'CREATE TABLE IF NOT EXISTS pi_selected_number(uid TEXT PRIMARY KEY,number TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS pi_owner_number(uid TEXT PRIMARY KEY,number TEXT NOT NULL UNIQUE)',
  ...['INSERT','UPDATE'].map(event=>`CREATE TRIGGER IF NOT EXISTS pi_owner_number_select_${event.toLowerCase()}
    AFTER ${event} ON pi_owner_number BEGIN
      DELETE FROM pi_selected_number WHERE uid=NEW.uid;
    END`),
  `CREATE TRIGGER IF NOT EXISTS pi_number_lease_grant AFTER INSERT ON pi_number_lease BEGIN
    INSERT INTO pi_selected_number(uid,number) VALUES(NEW.uid,NEW.number)
      ON CONFLICT(uid) DO UPDATE SET number=excluded.number;
  END`
];

// An expired selection falls through on every read, including during a delayed client refresh.
export const activePiNumber=uid=>`(SELECT l.number FROM pi_selected_number s JOIN pi_number_lease l
  ON l.uid=s.uid AND l.number=s.number WHERE s.uid=${uid} AND l.expires_at>unixepoch())`;

export const piDisplayNumber=uid=>`COALESCE(${activePiNumber(uid)},
  (SELECT s.number FROM pi_selected_number s JOIN public_numbers n ON s.uid=n.uid AND s.number=n.number
    WHERE s.uid=${uid} AND n.wallet_scope IS NOT 'phone'),
  (SELECT number FROM pi_owner_number WHERE uid=${uid}),
  (SELECT s.number FROM selected_number s JOIN public_numbers n ON s.uid=n.uid AND s.number=n.number
    WHERE s.uid=${uid} AND n.wallet_scope IS NOT 'phone'
      AND NOT EXISTS(SELECT 1 FROM pi_selected_number ps WHERE ps.uid=s.uid)),
  (SELECT number FROM public_numbers WHERE uid=${uid} AND cost=0))`;

// Public identity follows the account being displayed, not the viewer's app.
export function profileDisplayNumber(uid,_piNumbers){
  const android=`COALESCE((SELECT number FROM selected_number WHERE uid=${uid}),
    (SELECT number FROM public_numbers WHERE uid=${uid} AND cost=0))`;
  return `CASE WHEN EXISTS(SELECT 1 FROM pi_account_deletion d WHERE d.uid=${uid}) THEN NULL
    WHEN ${uid} GLOB 'pi:*' THEN ${piDisplayNumber(uid)} ELSE ${android} END`;
}
export async function profileByPublicNumber(q,number,piNumbers){
  const numberSql=profileDisplayNumber('candidate.uid',piNumbers);
  return q(`WITH candidate AS (
    SELECT uid FROM public_numbers WHERE number=?
    UNION SELECT uid FROM selected_number WHERE number=?
    UNION SELECT uid FROM pi_owner_number WHERE number=?
    UNION SELECT uid FROM pi_number_lease WHERE number=?)
    SELECT candidate.uid,p.name,p.avatar,${numberSql} AS number
    FROM candidate LEFT JOIN short_profile p ON p.uid=candidate.uid
    WHERE ${numberSql}=? AND NOT EXISTS(SELECT 1 FROM pi_account_deletion d WHERE d.uid=candidate.uid)
    LIMIT 1`,number,number,number,number,number).first();
}

export async function piNumberOffers(q){
  const tiers=await Promise.all(catalog.map(async({cost,days,count,numbers})=>{
    const {results}=await q(`SELECT value AS number FROM json_each(?) pool
      WHERE NOT EXISTS(SELECT 1 FROM public_numbers WHERE number=pool.value)
        AND NOT EXISTS(SELECT 1 FROM pi_number_lease WHERE number=pool.value)
      ORDER BY pool.key LIMIT ?`,JSON.stringify(numbers),count).all();
    return results.map(({number})=>({number,cost,days}));
  }));
  return tiers.flat();
}
