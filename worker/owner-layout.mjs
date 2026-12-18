import {appOwnerSql,isAppOwner} from './app-owners.mjs';
import {customGiftCatalog} from './custom-gifts.mjs';
import {giftGroups,profileGroups} from '../owner-layout.mjs';
import {roomLuckGifts,roomVideoGifts} from '../room-video-gifts.mjs';

export const ownerLayoutSchema=[
  `CREATE TABLE IF NOT EXISTS owner_layout_revision (
    revision INTEGER PRIMARY KEY, platform TEXT NOT NULL, kind TEXT NOT NULL, section TEXT NOT NULL,
    selection TEXT NOT NULL, actor TEXT NOT NULL, updated_at INTEGER NOT NULL
  )`,
  'CREATE INDEX IF NOT EXISTS owner_layout_latest ON owner_layout_revision(platform,kind,section,revision DESC)',
];

export async function readLayout(q,platform,kind){
  const {results}=await q(`SELECT section,revision,selection FROM owner_layout_revision WHERE revision IN (
    SELECT MAX(revision) FROM owner_layout_revision WHERE platform=? AND kind=? GROUP BY section
  )`,platform,kind).all();
  return Object.fromEntries(results.map(row=>[row.section,{...JSON.parse(row.selection),revision:row.revision}]));
}

async function getOptions(q,platform,kind){
  if(kind==='profile')return profileGroups(platform);
  const gifts=[...await customGiftCatalog(q,platform==='phone'),...roomVideoGifts,...roomLuckGifts];
  return Object.fromEntries(Object.entries(giftGroups).map(([id,category])=>[
    id,gifts.filter(gift=>gift[4]===category).map(gift=>[gift[3],gift[1]]),
  ]));
}

function validIds(values,allowed){
  return Array.isArray(values)&&values.length<=allowed.size&&new Set(values).size===values.length&&
    values.every(value=>typeof value==='string'&&allowed.has(value));
}

export async function editLayout(q,uid,owner,input,json){
  if(!await isAppOwner(q,uid,owner))return json({error:'هذا الإجراء متاح لمالك التطبيق فقط'},403);
  const {platform,kind,section,order,hidden,revision}=input;
  if(!['pi','phone'].includes(platform)||!['profile','gifts'].includes(kind))
    return json({error:'اختر نسخة وقسمًا صالحين'},400);
  const options=await getOptions(q,platform,kind);
  if(input.op==='ownerLayoutEditor')return json({options,layouts:await readLayout(q,platform,kind)});
  if(!Object.hasOwn(options,section)||!Number.isSafeInteger(revision)||revision<0)
    return json({error:'القسم أو رقم التعديل غير صالح'},400);
  const allowed=new Set(options[section].map(([id])=>id));
  const hideable=kind==='profile'&&section!=='settings'?allowed:new Set();
  if(!validIds(order,allowed)||!validIds(hidden,hideable))
    return json({error:'تغيّرت عناصر القسم. حدّث القائمة وحاول مرة أخرى.'},409);
  const selection=JSON.stringify({order,hidden});
  const saved=await q(`INSERT INTO owner_layout_revision(platform,kind,section,selection,actor,updated_at)
    SELECT ?,?,?,?,?,? WHERE ${appOwnerSql('?')} AND ?=COALESCE((
      SELECT MAX(revision) FROM owner_layout_revision WHERE platform=? AND kind=? AND section=?
    ),0)`,platform,kind,section,selection,uid,Date.now(),uid,owner??null,uid,revision,platform,kind,section).run();
  if(saved.meta.changes!==1)return json({error:'تغيّر الترتيب من جلسة أخرى. حدّث القائمة قبل الحفظ.'},409);
  return json({options,layouts:await readLayout(q,platform,kind)});
}
