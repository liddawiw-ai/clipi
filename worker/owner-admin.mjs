import {profileDisplayNumber} from './pi-number-store.mjs';
import {diamondBalance} from './diamond-wallet.mjs';
import {isAppOwner,appOwnerSql} from './app-owners.mjs';
import {draftSections,giftCategories,initialSettings,mediaKinds,ownerAssetPath,ownerSections,uuid,validateOwnerFields} from '../pi-web/owner-admin-catalog.mjs';
import {readBoundedBytes,RequestBodyTooLarge} from './http-safety.mjs';
import {shortVideoDuration} from '../pi-web/short-upload-limits.mjs';
import {giftWebmMime,hasEbmlHeader,webmGiftDuration} from './gift-webm.mjs';

export const ownerAdminOperations=['ownerAdminList','ownerAdminSave','ownerAdminAudit','ownerAdminRooms','ownerAdminRoom','ownerAdminReports','ownerAdminOverview','ownerAdminAccess','ownerAdminUsers','ownerAdminUser','ownerAdminUserChange','ownerAdminCaseList','ownerAdminCaseDecision','ownerAdminAgents','ownerAdminAgentSave'];
const columns='section,id,revision,actor,changed_at,operation,platform,enabled,archived,position,document';

export const ownerAdminSchema=[
  `CREATE TABLE IF NOT EXISTS owner_admin_revision(
    section TEXT NOT NULL, id TEXT NOT NULL, revision INTEGER NOT NULL, actor TEXT NOT NULL,
    changed_at INTEGER NOT NULL, operation TEXT NOT NULL, platform TEXT NOT NULL, enabled INTEGER NOT NULL,
    archived INTEGER NOT NULL, position INTEGER NOT NULL, document TEXT NOT NULL,
    PRIMARY KEY(section,id,revision))`,
  `CREATE VIEW IF NOT EXISTS owner_admin_current AS SELECT row.* FROM owner_admin_revision row
    WHERE row.revision=(SELECT MAX(revision) FROM owner_admin_revision WHERE section=row.section AND id=row.id)`,
  `CREATE TABLE IF NOT EXISTS owner_admin_asset(
    id TEXT PRIMARY KEY, kind TEXT NOT NULL, mime TEXT NOT NULL, actor TEXT NOT NULL, created INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS owner_admin_asset_link(asset TEXT NOT NULL,section TEXT NOT NULL,id TEXT NOT NULL,
    PRIMARY KEY(asset,section,id))`,
  `CREATE TRIGGER IF NOT EXISTS owner_admin_link_assets AFTER INSERT ON owner_admin_revision
    BEGIN INSERT OR IGNORE INTO owner_admin_asset_link
      SELECT a.id,NEW.section,NEW.id FROM json_each(NEW.document) f
      JOIN owner_admin_asset a ON f.value='/owner-media/'||a.id WHERE f.key IN ('image','video','audio');
    END`,
  `CREATE TRIGGER IF NOT EXISTS owner_admin_case_review AFTER INSERT ON owner_admin_revision
    WHEN NEW.section='cases'
    BEGIN UPDATE support_case SET state='reviewed' WHERE id=NEW.id AND state='open'; END`,
  `CREATE TRIGGER IF NOT EXISTS owner_admin_agent_access AFTER INSERT ON owner_admin_revision
    WHEN NEW.section='agents' BEGIN
      INSERT INTO recharge_agent_access(uid,assigned_by,active)
      VALUES(NEW.id,NEW.actor,CASE WHEN NEW.archived=1 THEN 0 ELSE NEW.enabled END)
      ON CONFLICT(uid) DO UPDATE SET assigned_by=excluded.assigned_by,active=excluded.active,changed=unixepoch();
    END`,
  `CREATE TABLE IF NOT EXISTS owner_admin_wallet_change(
    nonce TEXT PRIMARY KEY, uid TEXT NOT NULL, scope TEXT NOT NULL, actor TEXT NOT NULL, delta INTEGER NOT NULL,
    reason TEXT NOT NULL, created INTEGER NOT NULL DEFAULT(unixepoch()))`,
  `CREATE TRIGGER IF NOT EXISTS owner_admin_wallet_credit AFTER INSERT ON owner_admin_wallet_change WHEN NEW.delta>0
    BEGIN INSERT INTO diamond_purchase(payment,uid,diamonds,txid)
      VALUES(CASE NEW.scope WHEN 'phone' THEN 'owner-recharge:' ELSE 'owner-pi-credit:' END||NEW.nonce,
        NEW.uid,NEW.delta,'owner-adjustment:'||NEW.nonce);
    END`,
  `CREATE TRIGGER IF NOT EXISTS owner_admin_wallet_debit AFTER INSERT ON owner_admin_wallet_change WHEN NEW.delta<0
    BEGIN INSERT INTO game_cosmetic_purchase(uid,item,cost,wallet_scope)
      VALUES(NEW.uid,'owner-adjustment:'||NEW.nonce,-NEW.delta,NEW.scope);
    END`,
  `CREATE TABLE IF NOT EXISTS owner_cosmetic_order(
    nonce TEXT PRIMARY KEY, uid TEXT NOT NULL, scope TEXT NOT NULL, kind TEXT NOT NULL, item TEXT NOT NULL,
    cost INTEGER NOT NULL, created INTEGER NOT NULL, expires INTEGER)`,
  'CREATE INDEX IF NOT EXISTS owner_cosmetic_inventory ON owner_cosmetic_order(uid,scope,kind,item,expires)',
  `CREATE TABLE IF NOT EXISTS owner_cosmetic_pi_term(
    order_id TEXT PRIMARY KEY, kind TEXT NOT NULL, item TEXT NOT NULL, seconds INTEGER NOT NULL)`,
  `CREATE TRIGGER IF NOT EXISTS owner_cosmetic_pi_save_term AFTER INSERT ON premium_order
    WHEN NEW.sku GLOB 'managed:*'
    BEGIN INSERT INTO owner_cosmetic_pi_term(order_id,kind,item,seconds)
      SELECT NEW.id,section,id,CASE json_extract(document,'$.term')
        WHEN 'week' THEN 604800 WHEN 'month' THEN 2592000 ELSE 0 END
      FROM owner_admin_current WHERE 'managed:'||section||':'||id=NEW.sku;
    END`,
  `CREATE TRIGGER IF NOT EXISTS owner_cosmetic_pi_expiry AFTER UPDATE OF granted ON premium_order
    WHEN OLD.granted IS NULL AND NEW.granted IS NOT NULL AND NEW.sku GLOB 'managed:*'
    BEGIN INSERT OR IGNORE INTO premium_order_expiry(order_id,expires)
      SELECT NEW.id,NEW.granted+seconds FROM owner_cosmetic_pi_term WHERE order_id=NEW.id AND seconds>0;
    END`,
  `CREATE VIEW IF NOT EXISTS owner_cosmetic_entitlement AS
    SELECT uid,scope,kind,item,expires FROM owner_cosmetic_order
    UNION ALL SELECT p.uid,'pi',t.kind,t.item,e.expires FROM premium_order p
    JOIN owner_cosmetic_pi_term t ON t.order_id=p.id
    LEFT JOIN premium_order_expiry e ON e.order_id=p.id
    WHERE p.granted IS NOT NULL AND p.closed=0 AND p.network='Pi Network'`,
  `CREATE TABLE IF NOT EXISTS owner_cosmetic_equipped(
    uid TEXT NOT NULL, scope TEXT NOT NULL, kind TEXT NOT NULL, item TEXT NOT NULL, PRIMARY KEY(uid,scope,kind))`,
  `CREATE TRIGGER IF NOT EXISTS owner_cosmetic_debit AFTER INSERT ON owner_cosmetic_order BEGIN
    INSERT INTO game_cosmetic_purchase(uid,item,cost,wallet_scope)
      VALUES(NEW.uid,'managed-cosmetic:'||NEW.nonce,NEW.cost,NEW.scope);
    END`,
  `CREATE TABLE IF NOT EXISTS owner_admin_gift_snapshot(
    source TEXT NOT NULL,sender TEXT NOT NULL,nonce TEXT NOT NULL,revision INTEGER NOT NULL,gift TEXT NOT NULL,
    PRIMARY KEY(source,sender,nonce))`,
  ...[
    ['paid','paid_room_gift','sender'],['trial','phone_trial_gift','sender'],['moral','moral_support_activity','uid'],
  ].map(([source,table,sender])=>`CREATE TRIGGER IF NOT EXISTS owner_admin_snapshot_${source} AFTER INSERT ON ${table}
    WHEN NEW.gift LIKE 'managed-gift:%'
    BEGIN INSERT OR IGNORE INTO owner_admin_gift_snapshot SELECT '${source}',NEW.${sender},NEW.nonce,revision,id
      FROM owner_admin_current WHERE section='gifts' AND 'managed-gift:'||id=NEW.gift;
    END`),
  `CREATE TABLE IF NOT EXISTS owner_admin_metric(
    kind TEXT NOT NULL, ref TEXT NOT NULL, item TEXT, amount INTEGER NOT NULL,
    occurred INTEGER NOT NULL DEFAULT(unixepoch()), PRIMARY KEY(kind,ref))`,
  'CREATE INDEX IF NOT EXISTS owner_admin_metric_date ON owner_admin_metric(occurred,kind)',
  `CREATE TRIGGER IF NOT EXISTS owner_admin_capture_gifts AFTER INSERT ON paid_room_gift
    BEGIN INSERT OR IGNORE INTO owner_admin_metric(kind,ref,item,amount)
      VALUES('gift',NEW.rowid,NEW.gift,NEW.cost);
    END`,
  `CREATE TRIGGER IF NOT EXISTS owner_admin_capture_diamonds AFTER INSERT ON diamond_purchase
    WHEN NEW.payment NOT LIKE 'owner-recharge:%' AND NEW.payment NOT LIKE 'phone-points:%'
      AND NEW.payment NOT LIKE 'agent-recharge:%' AND NEW.payment NOT LIKE 'owner-pi-credit:%'
    BEGIN INSERT OR IGNORE INTO owner_admin_metric(kind,ref,amount) VALUES('diamonds',NEW.payment,NEW.diamonds);
    END`,
  `CREATE TRIGGER IF NOT EXISTS owner_admin_capture_gift_shares AFTER INSERT ON phone_gift_earnings
    BEGIN
      INSERT OR IGNORE INTO owner_admin_metric(kind,ref,item,amount)
        VALUES('hostUnits',NEW.rowid,NEW.host,NEW.host_units),('agencyUnits',NEW.rowid,NEW.agent,NEW.agent_units);
    END`,
  `CREATE TRIGGER IF NOT EXISTS owner_admin_capture_managed_cosmetics AFTER INSERT ON owner_cosmetic_order
    BEGIN INSERT OR IGNORE INTO owner_admin_metric(kind,ref,item,amount,occurred)
      VALUES('cosmetic','managed:'||NEW.nonce,NEW.item,NEW.cost,NEW.created);
    END`,
  `CREATE TRIGGER IF NOT EXISTS owner_admin_capture_cosmetics AFTER INSERT ON premium_phone_purchase
    BEGIN INSERT OR IGNORE INTO owner_admin_metric(kind,ref,item,amount,occurred)
      VALUES('cosmetic',NEW.rowid,NEW.sku,NEW.cost,NEW.purchased);
    END`,
  `CREATE TRIGGER IF NOT EXISTS owner_admin_capture_pi_cosmetics AFTER UPDATE OF granted ON premium_order
    WHEN OLD.granted IS NULL AND NEW.granted IS NOT NULL
    BEGIN INSERT OR IGNORE INTO owner_admin_metric(kind,ref,item,amount,occurred)
      VALUES('cosmetic','pi:'||NEW.id,NEW.sku,NEW.price,NEW.granted);
    END`,
];

const names=['إضافة','تعديل','حذف'];
function record({section,id,revision,actor,changed_at,operation,platform,enabled,archived,position,document}){
  return {section,id,revision,actor,changedAt:changed_at,operation,platform,enabled:Boolean(enabled),
    deleted:Boolean(archived),position,fields:JSON.parse(document)};
}

async function save(q,uid,configuredOwner,section,input,json){
  const {id,revision,position,enabled,platform}=input;
  if(!Number.isSafeInteger(revision)||revision<0||
     !(section==='settings'?id==='main':typeof id==='string'&&(section==='rooms'?roomId.test(id):uuid.test(id)))||
     !['phone','pi','both'].includes(platform)||!Number.isSafeInteger(position)||Math.abs(position)>100000||
     typeof enabled!=='boolean')return json({error:'بيانات الحفظ غير صالحة'},400);
  const old=await q('SELECT * FROM owner_admin_current WHERE section=? AND id=?',section,id).first();
  if((old?.revision??0)!==revision||old?.archived)return json({error:'تغيّر السجل أو حُذف. أعد التحميل.'},409);
  const deleted=input.remove===true;
  if(deleted&&!old)return json({error:'العنصر غير موجود'},404);
  const normalized=deleted?JSON.parse(old.document):section==='rooms'?input.fields:validateOwnerFields(section,input.fields,platform);
  if(!normalized)return json({error:'راجع الحقول المطلوبة والقيم المدخلة'},422);
  if(section==='gifts'&&normalized.category==='luck'&&enabled&&!deleted)
    return json({error:'هدايا الحظ تحتاج ربط قواعد الصندوق قبل تفعيلها'},422);
  if(section==='packs'&&platform!=='pi'&&enabled&&!deleted)
    return json({error:'باقات الهاتف تحتاج ربط منتج معتمد في Google Play. استخدم Pi لتفعيل هذه الباقة الآن.'},422);
  if(draftSections.has(section)&&enabled&&!deleted)
    return json({error:'يمكن حفظ هذه الإعدادات كمسودة إلى حين ربطها بمسار التشغيل'},422);
  if(section==='notifications'&&old?.enabled&&JSON.parse(old.document).sendAt<=Date.now())
    return json({error:'بدأ إرسال الإشعار بالفعل ولا يمكن تعديله'},409);
  for(const field of ownerSections[section]?.fields??[]){
    const path=normalized[field.key];
    if(!mediaKinds.has(field.type)||!path)continue;
    const asset=await q('SELECT kind,mime FROM owner_admin_asset WHERE id=?',ownerAssetPath.exec(path)[1]).first();
    if(asset?.kind!==field.type)return json({error:'أعد رفع الملف بالصيغة المطلوبة'},422);
    if(asset.mime===giftWebmMime){
      if(section!=='gifts'||platform!=='pi')return json({error:'فيديو WebM متاح لهدايا Pi Browser فقط'},422);
      normalized.videoMime=giftWebmMime;
    }
  }
  const destination=deleted?old.platform:platform;
  const order=deleted?old.position:position;
  const {results}=await q(`INSERT INTO owner_admin_revision(${columns})
    SELECT ?,?,?,?,?,?,?,?,?,?,? WHERE ${appOwnerSql('?')}
    AND COALESCE((SELECT MAX(revision) FROM owner_admin_revision WHERE section=? AND id=?),0)=?
    ON CONFLICT(section,id,revision) DO NOTHING RETURNING *`,
    section,id,revision+1,uid,Date.now(),deleted?names[2]:revision?names[1]:names[0],
    destination,Number(!deleted&&enabled),Number(deleted),order,JSON.stringify(normalized),
    uid,configuredOwner??null,uid,section,id,revision).all();
  if(!results.length)return json({error:'لم يتم الحفظ. حدّث القائمة وأعد المحاولة.'},409);
  return json({item:record(results[0])},revision?200:201);
}

const roomId=/^[A-Za-z0-9_-]{1,128}$/;
async function rooms(q){
  const rows=await q(`SELECT h.room AS id,h.uid AS host,m.name,
    COALESCE(c.revision,0) AS revision,COALESCE(json_extract(c.document,'$.pinned'),0) AS pinned
    FROM room_host h JOIN room_member m ON m.room=h.room AND m.uid=h.uid
    LEFT JOIN owner_admin_current c ON c.section='rooms' AND c.id=h.room
    WHERE m.seen>=unixepoch()-90 AND COALESCE(json_extract(c.document,'$.closed'),0)=0
      AND h.room<>'clipi-admin-help' ORDER BY pinned DESC,m.seen DESC LIMIT 200`).all();
  return rows.results;
}

export async function isOwnerClosedRoom(q,id){
  return Boolean(await q(`SELECT 1 FROM owner_admin_current WHERE section='rooms' AND id=?
    AND json_extract(document,'$.closed')=1`,id).first());
}

async function users(q,input,json){
  const term=typeof input.query==='string'?input.query.trim().slice(0,80):'';
  if(!term)return json({users:[]});
  const {results}=await q(`SELECT n.uid,n.number,p.name,
    COALESCE(json_extract(v.document,'$.verified'),0) AS verified
    FROM public_numbers n LEFT JOIN short_profile p ON p.uid=n.uid
    LEFT JOIN owner_admin_current v ON v.section='users' AND v.id=n.uid
    WHERE n.cost=0 AND (instr(lower(COALESCE(p.name,'')),lower(?))>0 OR n.number=? OR
      EXISTS(SELECT 1 FROM public_numbers alternate WHERE alternate.uid=n.uid AND alternate.number=?))
    AND NOT EXISTS(SELECT 1 FROM pi_account_deletion d WHERE d.uid=n.uid)
    ORDER BY n.number=? DESC,p.name,n.number LIMIT 40`,term,term,term,term).all();
  return json({users:results});
}

async function ownerUser(q,actor,owner,input,json){
  const {target}=input;
  if(typeof target!=='string'||target.length>128)return json({error:'الحساب غير صالح'},400);
  const subject=await q(`SELECT n.uid,CASE WHEN n.uid GLOB 'pi:*' THEN ${profileDisplayNumber('n.uid',true)} ELSE n.number END AS number,p.name FROM public_numbers n LEFT JOIN short_profile p ON p.uid=n.uid
    WHERE n.cost=0 AND n.uid=? AND NOT EXISTS(SELECT 1 FROM pi_account_deletion d WHERE d.uid=n.uid)`,target).first();
  if(!subject)return json({error:'الحساب غير موجود'},404);
  const mobile=!target.startsWith('pi:'),scope=mobile?'phone':'pi';
  const balance=()=>q(`SELECT ${diamondBalance(mobile)} AS balance`,target,target).first();
  const current=()=>q("SELECT * FROM owner_admin_current WHERE section='users' AND id=?",target).first();
  if(input.op==='ownerAdminUser'){
    const [wallet,verification,gifts,adjustments]=await Promise.all([balance(),current(),
      q(`SELECT gift,cost,CASE WHEN sender=? THEN 'sent' ELSE 'received' END AS direction
        FROM paid_room_gift WHERE (sender=? OR host=?) AND COALESCE(wallet_scope,'pi')=? ORDER BY rowid DESC LIMIT 30`,
        target,target,target,scope).all(),
      q(`SELECT nonce,delta,actor,reason,created FROM owner_admin_wallet_change WHERE uid=? AND scope=?
        ORDER BY created DESC LIMIT 30`,target,scope).all()]);
    return json({user:{...subject,balance:Math.max(0,wallet.balance),verified:!!(verification&&JSON.parse(verification.document).verified),
      revision:verification?.revision??0,gifts:gifts.results,adjustments:adjustments.results}});
  }
  if(target===actor||await isAppOwner(q,target,owner))return json({error:'هذا الحساب محمي'},403);
  const reason=typeof input.reason==='string'?input.reason.trim():'';
  if(!reason||reason.length>400)return json({error:'أدخل سبب الإجراء'},400);
  if(input.action==='verify'||input.action==='unverify'){
    const previous=await current();
    if((previous?.revision??0)!==input.revision)return json({error:'تغيّر الحساب. أعد تحميله.'},409);
    const result=await q(`INSERT INTO owner_admin_revision(${columns}) SELECT 'users',?,?,?,?,?, ?,1,0,0,?
      WHERE ${appOwnerSql('?')} AND COALESCE((SELECT MAX(revision) FROM owner_admin_revision
      WHERE section='users' AND id=?),0)=? ON CONFLICT(section,id,revision) DO NOTHING`,
      target,input.revision+1,actor,Date.now(),input.action==='verify'?'توثيق':'إلغاء التوثيق',scope,
      JSON.stringify({verified:input.action==='verify',reason}),actor,owner??null,actor,target,input.revision).run();
    return result.meta.changes?json({ok:true}):json({error:'تعذّر حفظ التوثيق'},409);
  }
  if(input.action!=='credit'&&input.action!=='debit')return json({error:'الإجراء غير متاح'},400);
  const {amount,nonce}=input;
  if(!Number.isSafeInteger(amount)||amount<1||amount>1000000||typeof nonce!=='string'||!uuid.test(nonce))
    return json({error:'أدخل كمية ماس صحيحة'},422);
  const delta=input.action==='debit'?-amount:amount;
  await q(`INSERT INTO owner_admin_wallet_change(nonce,uid,scope,actor,delta,reason)
    SELECT ?,?,?,?,?,? WHERE ${appOwnerSql('?')} AND NOT ${appOwnerSql('?')}
    AND (? > 0 OR (${diamondBalance(mobile)})>=?)
    ON CONFLICT(nonce) DO NOTHING`,nonce,target,scope,actor,delta,reason,
    actor,owner??null,actor,target,owner??null,target,delta,target,target,amount).run();
  const receipt=await q('SELECT uid,scope,actor,delta,reason FROM owner_admin_wallet_change WHERE nonce=?',nonce).first();
  if(receipt?.uid!==target||receipt.scope!==scope||receipt.actor!==actor||receipt.delta!==delta||receipt.reason!==reason)
    return json({error:'تعذّر تعديل الرصيد. تحقّق من الماس المتاح وأعد المحاولة.'},409);
  return json({ok:true,balance:Math.max(0,(await balance()).balance)});
}

async function ownerAgents(q,actor,owner,input,json){
  if(input.op==='ownerAdminAgents'){
    const search=typeof input.query==='string'?input.query.trim().slice(0,80):'';
    const {results}=await q(`SELECT n.uid,n.number,COALESCE(json_extract(c.document,'$.name'),p.name,n.number) AS name,
      COALESCE(json_extract(c.document,'$.commission'),0) AS commission,
      COALESCE(c.revision,0) AS revision,COALESCE(c.archived,0) AS deleted,COALESCE(a.active,0) AS enabled,
      COALESCE(s.diamonds,0) AS stock,COALESCE(c.position,0) AS position
      FROM public_numbers n LEFT JOIN recharge_agent_access a ON a.uid=n.uid LEFT JOIN short_profile p ON p.uid=n.uid
      LEFT JOIN recharge_agent_stock s ON s.uid=n.uid LEFT JOIN owner_admin_current c ON c.section='agents' AND c.id=n.uid
      WHERE n.cost=0 AND n.uid NOT GLOB 'pi:*'
      AND ((?<>'' AND (n.number=? OR instr(lower(COALESCE(p.name,'')),lower(?))>0)) OR (?='' AND a.uid IS NOT NULL))
      ORDER BY position,name,n.number LIMIT 60`,search,search,search,search).all();
    let movements=[];
    if(typeof input.agent==='string'&&results.some(row=>row.uid===input.agent)){
      movements=(await q(`SELECT number,diamonds,method,kind,actor,created,nonce FROM recharge_agent_movement
        WHERE agent=? ORDER BY rowid DESC LIMIT 30`,input.agent).all()).results;
    }
    return json({agents:results,movements});
  }
  const {id,revision,position,enabled,commission,remove}=input;
  const name=typeof input.name==='string'?input.name.trim():'';
  if(typeof id!=='string'||!id||id.length>128||!name||name.length>65||
     !Number.isSafeInteger(revision)||revision<0||!Number.isSafeInteger(position)||Math.abs(position)>100000||
     typeof enabled!=='boolean'||!Number.isInteger(commission)||commission<0||commission>100)
    return json({error:'أدخل اسم الوكيل ونسبة عمولة وترتيبًا صالحًا'},400);
  const changes=await q(`INSERT INTO owner_admin_revision(${columns})
    SELECT 'agents',n.uid,?,?,?,?, 'phone',?,?,?,json_object('name',?,'commission',?)
    FROM public_numbers n LEFT JOIN owner_admin_current a ON a.section='agents' AND a.id=n.uid
    WHERE n.uid=? AND n.cost=0 AND n.uid NOT GLOB 'pi:*' AND COALESCE(a.revision,0)=? AND ${appOwnerSql('?')}
    ON CONFLICT(section,id,revision) DO NOTHING`,revision+1,actor,Date.now(),remove?'حذف':revision?'تعديل':'إضافة',
      Number(!remove&&enabled),Number(remove===true),position,name,commission,id,revision,actor,owner??null,actor).run();
  return changes.meta.changes?json({ok:true}):json({error:'تغيّر سجل الوكيل. أعد تحميله.'},409);
}

async function ownerCases(q,uid,owner,input,json){
  if(input.op==='ownerAdminCaseList'){
    const {results}=await q(`SELECT c.id,c.kind,c.detail,c.created,c.state,e.target,
      COALESCE(json_extract(a.document,'$.state'),'pending') AS decision,
      COALESCE(a.revision,0) AS revision
      FROM support_case c LEFT JOIN case_evidence e ON e.case_id=c.id
      LEFT JOIN owner_admin_current a ON a.section='cases' AND a.id=c.id
      WHERE c.kind IN ('video','comment','room','participant','message') AND COALESCE(a.archived,0)=0
      ORDER BY c.created DESC LIMIT 100`).all();
    return json({cases:results});
  }
  const {id,revision,action}=input;
  if(typeof id!=='string'||!uuid.test(id)||!Number.isSafeInteger(revision)||revision<0||!['accept','reject','archive'].includes(action))
    return json({error:'البلاغ أو الإجراء غير صالح'},400);
  const saved=await q(`INSERT INTO owner_admin_revision(${columns})
    SELECT 'cases',c.id,?,?,?,?, 'both',1,?,0,json_object('state',?)
    FROM support_case c LEFT JOIN owner_admin_current a ON a.section='cases' AND a.id=c.id
    WHERE c.id=? AND c.kind IN ('video','comment','room','participant','message')
      AND COALESCE(a.revision,0)=? AND COALESCE(a.archived,0)=0
      AND (?<>'archive' OR a.revision IS NOT NULL) AND ${appOwnerSql('?')}
    ON CONFLICT(section,id,revision) DO NOTHING`,
    revision+1,uid,Date.now(),action==='accept'?'قبول البلاغ':action==='reject'?'رفض البلاغ':'حذف البلاغ من اللوحة',
    Number(action==='archive'),action,id,revision,action,uid,owner??null,uid).run();
  return saved.meta.changes?json({ok:true}):json({error:'البلاغ غير متاح أو تغيّر'},409);
}

async function reports(q,input,json){
  if(!['day','month'].includes(input.period))return json({error:'اختر تقرير اليوم أو الشهر'},400);
  const [year,month,day]=new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Amman'}).split('-').map(Number);
  const cutoff=Date.UTC(year,month-1,input.period==='month'?1:day,-3)/1000;
  const [totals,rankings]=await Promise.all([
    q('SELECT kind,count(*) AS count,sum(amount) AS amount FROM owner_admin_metric WHERE occurred>=? GROUP BY kind',cutoff).all(),
    q(`SELECT kind,item,count(*) AS count,sum(amount) AS amount FROM owner_admin_metric
     WHERE occurred>=? AND kind IN ('gift','cosmetic','hostUnits','agencyUnits') AND item IS NOT NULL
     GROUP BY kind,item ORDER BY count DESC,kind,item LIMIT 80`,cutoff).all(),
  ]);
  return json({since:cutoff*1000,totals:totals.results,rankings:rankings.results});
}

export async function ownerAdmin(q,uid,owner,input,json,{closeRoom,helpId}={}){
  if(!await isAppOwner(q,uid,owner))return json({error:'لوحة التحكم متاحة للمالك فقط'},403);
  if(input.op==='ownerAdminAgents'||input.op==='ownerAdminAgentSave')return ownerAgents(q,uid,owner,input,json);
  if(input.op==='ownerAdminUsers')return users(q,input,json);
  if(input.op==='ownerAdminUser'||input.op==='ownerAdminUserChange')return ownerUser(q,uid,owner,input,json);
  if(input.op==='ownerAdminCaseList'||input.op==='ownerAdminCaseDecision')return ownerCases(q,uid,owner,input,json);
  if(input.op==='ownerAdminAccess')return json({owner:true});
  if(input.op==='ownerAdminRooms')return json({rooms:(await rooms(q)).filter(room=>room.id!==helpId)});
  if(input.op==='ownerAdminRoom'){
    if(!['pin','unpin','close','remove'].includes(input.action)||typeof input.id!=='string'||
      !roomId.test(input.id)||input.id===helpId)return json({error:'الغرفة أو الإجراء غير صالح'},400);
    const row=(await rooms(q)).find(room=>room.id===input.id);
    const closing=input.action==='close'||input.action==='remove';
    const closed=closing&&await isOwnerClosedRoom(q,input.id);
    if(closed){
      try{await closeRoom(input.id);return json({closed:true});}
      catch{return json({error:'تم حجب الغرفة. حاول إنهاء اتصال البث مجددًا.'},502);}
    }
    if(!row)return json({error:'الغرفة ليست مفتوحة'},404);
    const result=await save(q,uid,owner,'rooms',{id:row.id,revision:input.revision,position:0,platform:'both',
      enabled:!closing,fields:{pinned:input.action==='pin',closed:closing,removed:input.action==='remove'}},json);
    if(result.ok&&closing){
      try{await closeRoom(input.id);}
      catch{return json({error:'تم حجب الغرفة. حاول إنهاء اتصال البث مجددًا.'},502);}
    }
    return result;
  }
  if(input.op==='ownerAdminReports')return reports(q,input,json);
  if(input.op==='ownerAdminAudit'){
    const rows=await q(`SELECT section,id,revision,actor,changed_at AS changedAt,operation
      FROM owner_admin_revision
      UNION ALL SELECT 'users',nonce,1,actor,created*1000,CASE WHEN delta<0 THEN 'خصم ماس' ELSE 'إضافة ماس' END
        FROM owner_admin_wallet_change
      ORDER BY changedAt DESC,revision DESC LIMIT 100`).all();
    return json({history:rows.results});
  }
  if(!Object.hasOwn(ownerSections,input.section))return json({error:'القسم غير متاح'},404);
  if(input.op==='ownerAdminSave')return save(q,uid,owner,input.section,input,json);
  const rows=await q(`SELECT * FROM owner_admin_current WHERE section=?
    ORDER BY archived,position,id LIMIT 200`,input.section).all();
  const items=rows.results.map(record);
  if(input.section==='settings'&&!items.length)
    items.push({id:'main',revision:0,position:0,enabled:false,platform:'both',fields:initialSettings});
  return json({items});
}

const liveCosmetic=`a.enabled=1 AND a.archived=0 AND a.platform IN (?,'both')`;
const ownedCosmetic=`(o.expires IS NULL OR o.expires>unixepoch())`;
export const ownerCosmeticOps=['managedCosmetics','managedCosmeticBuy','managedCosmeticEquip'];
function appearance(row){
  const {image,video,audio,nameAr,nameEn}=JSON.parse(row.document);
  return {image,video,audio,nameAr,nameEn};
}

export async function ownerCosmeticLooks(q,uids,scope,configuredOwner){
  if(!uids.length)return new Map();
  const rows=await q(`SELECT e.uid,e.kind,e.item,a.document FROM owner_cosmetic_equipped e
    JOIN owner_admin_current a ON a.section=e.kind AND a.id=e.item
    WHERE ${liveCosmetic} AND e.scope=? AND e.uid IN (SELECT value FROM json_each(?))
    AND (${appOwnerSql('e.uid')} OR EXISTS(SELECT 1 FROM owner_cosmetic_entitlement o WHERE o.uid=e.uid AND o.scope=e.scope
      AND o.kind=e.kind AND o.item=e.item AND ${ownedCosmetic}))`,scope,scope,JSON.stringify(uids),configuredOwner??null).all();
  const result=new Map();
  for(const row of rows.results){
    if(!result.has(row.uid))result.set(row.uid,{});
    const media=appearance(row);
    const looks=result.get(row.uid);
    if(row.kind==='frames')looks.managedFrame=media;
    else looks.managedEntrance={...media,id:row.item};
  }
  return result;
}

export async function ownerCosmetics(q,uid,input,mobile,json,configuredOwner){
  const scope=mobile?'phone':'pi';
  if(input.op==='managedCosmetics'){
    const owner=await isAppOwner(q,uid,configuredOwner);
    const {results}=await q(`SELECT a.id,a.section,a.document,
      ${mobile?'NULL':`(SELECT payment FROM premium_order p WHERE p.uid=? AND p.sku='managed:'||a.section||':'||a.id
        AND p.network='Pi Network' AND p.closed=0 AND p.granted IS NULL)`} AS pendingPayment,
      EXISTS(SELECT 1 FROM owner_cosmetic_entitlement o WHERE o.uid=? AND o.scope=? AND o.kind=a.section AND o.item=a.id AND ${ownedCosmetic}) AS owned,
      EXISTS(SELECT 1 FROM owner_cosmetic_equipped e WHERE e.uid=? AND e.scope=? AND e.kind=a.section AND e.item=a.id) AS equipped
      FROM owner_admin_current a WHERE a.section IN ('frames','entrances') AND ${liveCosmetic}
      ORDER BY a.position,a.id LIMIT 150`,...(mobile?[]:[uid]),uid,scope,uid,scope,scope).all();
    return json({items:results.map(row=>({id:row.id,section:row.section,owned:!!row.owned,canUse:owner||!!row.owned,
      equipped:(owner||!!row.owned)&&!!row.equipped,pendingPayment:row.pendingPayment,fields:JSON.parse(row.document)}))});
  }
  const {id,section,nonce,price}=input;
  if(!['frames','entrances'].includes(section)||typeof id!=='string'||!uuid.test(id))return json({error:'العنصر غير متاح'},400);
  if(input.op==='managedCosmeticEquip'){
    if(input.equip===false){
      await q('DELETE FROM owner_cosmetic_equipped WHERE uid=? AND scope=? AND kind=? AND item=?',uid,scope,section,id).run();
      return json({ok:true});
    }
    const result=await q(`INSERT INTO owner_cosmetic_equipped(uid,scope,kind,item)
      SELECT ?,?,a.section,a.id FROM owner_admin_current a WHERE ${liveCosmetic} AND a.section=? AND a.id=?
      AND (${appOwnerSql('?')} OR EXISTS(SELECT 1 FROM owner_cosmetic_entitlement o WHERE o.uid=? AND o.scope=? AND o.kind=a.section AND o.item=a.id
      AND ${ownedCosmetic})) ON CONFLICT(uid,scope,kind) DO UPDATE SET item=excluded.item`,
      uid,scope,scope,section,id,uid,configuredOwner??null,uid,uid,scope).run();
    return result.meta.changes?json({ok:true}):json({error:'اشترِ العنصر أولًا أو جدد مدته'},409);
  }
  if(await isAppOwner(q,uid,configuredOwner))return json({error:'يمكن للمالك استخدام العنصر مباشرة'},409);
  if(typeof nonce!=='string'||!uuid.test(nonce)||!Number.isSafeInteger(price)||price<1)return json({error:'أعد تحميل السعر'},422);
  await q(`INSERT INTO owner_cosmetic_order(nonce,uid,scope,kind,item,cost,created,expires)
    SELECT ?,?,?,a.section,a.id,?,unixepoch(),CASE json_extract(a.document,'$.term')
      WHEN 'week' THEN unixepoch()+604800 WHEN 'month' THEN unixepoch()+2592000 ELSE NULL END
    FROM owner_admin_current a WHERE ${liveCosmetic} AND a.section=? AND a.id=?
      AND json_extract(a.document,'$.diamonds')=? AND (${diamondBalance(mobile)})>=?
      ${mobile?'':"AND json_extract(a.document,'$.piMicros') IS NULL"}
      AND NOT EXISTS(SELECT 1 FROM owner_cosmetic_entitlement o WHERE o.uid=? AND o.scope=? AND o.kind=a.section AND o.item=a.id AND ${ownedCosmetic})
    ON CONFLICT(nonce) DO NOTHING`,nonce,uid,scope,price,scope,section,id,price,uid,uid,price,uid,scope).run();
  const receipt=await q('SELECT uid,scope,kind,item,cost,expires FROM owner_cosmetic_order WHERE nonce=?',nonce).first();
  return receipt?.uid===uid&&receipt.scope===scope&&receipt.kind===section&&receipt.item===id&&receipt.cost===price
    ?json({ok:true,expires:receipt.expires}):json({error:'السعر تغيّر، أو العنصر مملوك، أو الرصيد غير كافٍ'},409);
}

export async function ownerPublicContent(q,platform,uid,now=Date.now()){
  const rows=await q(`SELECT * FROM owner_admin_current
    WHERE section IN ('settings','banners','notifications') AND enabled=1 AND archived=0 AND platform IN (?, 'both')
    ORDER BY position,id LIMIT 200`,platform).all();
  let maintenance=null;
  const banners=[],notices=[];
  for(const {section,id,fields} of rows.results.map(record)){
    if(section==='settings')maintenance={messageAr:fields.messageAr,messageEn:fields.messageEn};
    if(section==='banners'&&(!fields.start||fields.start<=now)&&(!fields.end||fields.end>now))
      banners.push({id,image:fields.image,url:fields.url,nameAr:fields.nameAr,nameEn:fields.nameEn});
    if(section==='notifications'&&fields.sendAt<=now&&fields.sendAt>now-7*86400000&&(!fields.recipient||fields.recipient===uid))
      notices.push({id,nameAr:fields.nameAr,nameEn:fields.nameEn,bodyAr:fields.bodyAr,bodyEn:fields.bodyEn,sentAt:fields.sendAt});
  }
  return {maintenance,banners:banners.slice(0,10),notices:notices.sort((a,b)=>b.sentAt-a.sentAt).slice(0,10)};
}

function giftTile(gift){
  const {id,fields}=gift;
  const {image,video,videoMime,audio,category,size,seconds,nameAr,nameEn,diamonds}=fields;
  const path=video||image;
  return ['🎁','managed-gift:'+id,diamonds,id,giftCategories[category],null,image,
    {path,mime:video?(videoMime??'video/mp4'):'image/png',audio,size,seconds,nameAr,nameEn}];
}
export async function ownerManagedGifts(q,mobile){
  const {results}=await q(`SELECT * FROM owner_admin_current WHERE section='gifts' AND archived=0
    AND enabled=1 AND platform IN (?,'both') ORDER BY position,id LIMIT 100`,mobile?'phone':'pi').all();
  return results.map(row=>giftTile(record(row)));
}
export async function ownerManagedGiftCost(q,name,mobile){
  const id=typeof name==='string'&&name.startsWith('managed-gift:')?name.slice(13):'';
  if(!uuid.test(id))return undefined;
  const row=await q(`SELECT document FROM owner_admin_current WHERE section='gifts' AND id=?
    AND enabled=1 AND archived=0 AND platform IN (?,'both')`,id,mobile?'phone':'pi').first();
  return row?JSON.parse(row.document).diamonds:undefined;
}
export function managedGiftEligibility(name,mobile,unitPrice){
  if(!name.startsWith('managed-gift:'))return {sql:'1',args:[]};
  return {sql:`EXISTS(SELECT 1 FROM owner_admin_current
    WHERE section='gifts' AND id=? AND enabled=1 AND archived=0
      AND platform IN (?,'both') AND json_extract(document,'$.diamonds')=?)`,
    args:[name.slice(13),mobile?'phone':'pi',unitPrice]};
}
export function managedGiftEventSql(gift,sender,source,nonce){
  // Keep the most recently published definition available for old events after hiding or deleting it.
  const pick=source?`COALESCE((SELECT revision FROM owner_admin_gift_snapshot
    WHERE source='${source}' AND sender=${sender} AND nonce=${nonce}),
    (SELECT revision FROM owner_admin_current WHERE section='gifts' AND 'managed-gift:'||id=${gift}))`:null;
  return `(SELECT json_object('id',v.id,'key',${gift},'name',json_extract(v.document,'$.nameAr'),
    'category',json_extract(v.document,'$.category'),'price',json_extract(v.document,'$.diamonds'),
    'image',json_extract(v.document,'$.image'),'video',json_extract(v.document,'$.video'),
    'videoMime',json_extract(v.document,'$.videoMime'),'audio',json_extract(v.document,'$.audio'),'size',json_extract(v.document,'$.size'),
    'seconds',json_extract(v.document,'$.seconds'),'nameEn',json_extract(v.document,'$.nameEn'))
    FROM ${source?'owner_admin_revision':'owner_admin_current'} v
    WHERE v.section='gifts' AND 'managed-gift:'||v.id=${gift}${pick?' AND v.revision='+pick:''})`;
}

const mediaStub=(media,id)=>media.get(media.idFromName('owner-media:'+id));
const internal='https://video.internal/custom-gift';
function mediaMime(bytes){
  const read=(a,b)=>String.fromCharCode(...bytes.subarray(a,b));
  if(bytes[0]===255&&bytes[1]===216&&bytes[2]===255&&bytes.length>4)return 'image/jpeg';
  if(read(0,8)==='\x89PNG\r\n\x1a\n'&&read(12,16)==='IHDR')return 'image/png';
  if(read(0,4)==='RIFF'&&read(8,12)==='WEBP')return 'image/webp';
  if(bytes.length>24&&read(4,8)==='ftyp')return 'video/mp4';
  if(hasEbmlHeader(bytes))return giftWebmMime;
  if(bytes.length>10&&(read(0,3)==='ID3'||bytes[0]===255&&(bytes[1]&0xe0)===0xe0))return 'audio/mpeg';
  if(bytes.length>44&&read(0,4)==='RIFF'&&read(8,12)==='WAVE')return 'audio/wav';
  return null;
}
export async function ownerMediaUpload(q,media,request,uid,owner,json){
  if(!await isAppOwner(q,uid,owner))return json({error:'غير مصرح'},403);
  if(!media)return json({error:'خدمة رفع الملفات غير متاحة'},503);
  const fields=new URL(request.url).searchParams;
  const kind=fields.get('kind');
  if(!mediaKinds.has(kind))return json({error:'نوع الملف غير معروف'},400);
  let bytes;
  try{bytes=await readBoundedBytes(request,12*1024*1024);}
  catch(error){if(error instanceof RequestBodyTooLarge)return json({error:'الحد الأقصى 12 ميغابايت'},413);throw error;}
  const mime=mediaMime(bytes);
  if(!mime?.startsWith(kind+'/'))return json({error:'صيغة الملف لا تطابق الحقل المختار'},415);
  if(mime===giftWebmMime&&fields.get('purpose')!=='pi-gift')
    return json({error:'فيديو WebM متاح لهدايا Pi Browser فقط'},415);
  if(kind==='video'){
    const duration=await (mime===giftWebmMime?webmGiftDuration(bytes):shortVideoDuration(bytes));
    if(!duration||duration>20)return json({error:'اختر فيديو صالحًا لا يتجاوز 20 ثانية'},422);
  }
  const id=crypto.randomUUID();
  const stored=await mediaStub(media,id).fetch(internal,{method:'PUT',headers:{'Content-Type':mime},body:bytes});
  if(!stored.ok)return json({error:'تعذّر حفظ الملف'},503);
  const result=await q(`INSERT INTO owner_admin_asset(id,kind,mime,actor,created) SELECT ?,?,?,?,?
    WHERE ${appOwnerSql('?')}`,id,kind,mime,uid,Date.now(),uid,owner??null,uid).run();
  if(!result.meta.changes){
    await mediaStub(media,id).fetch(internal,{method:'DELETE'}).catch(()=>{});
    return json({error:'غير مصرح'},403);
  }
  return json({path:'/owner-media/'+id},201);
}

export async function ownerMediaRead(q,media,request,id,json){
  if(!media||!await q('SELECT 1 FROM owner_admin_asset_link WHERE asset=? LIMIT 1',id).first())
    return json({error:'الملف غير متاح'},404);
  return mediaStub(media,id).fetch(internal,{method:request.method,headers:request.headers});
}

export async function queueOwnerNotices(q){
  await q(`INSERT OR IGNORE INTO social_push_delivery(event,token,recipient,actor,kind,target,created)
    SELECT 'owner-notice:'||n.id,d.token,d.uid,n.actor,'ownerNotice',n.id,json_extract(n.document,'$.sendAt')/1000
    FROM owner_admin_current n JOIN social_push_device d
      ON (NULLIF(json_extract(n.document,'$.recipient'),'') IS NULL OR d.uid=json_extract(n.document,'$.recipient'))
    WHERE n.section='notifications' AND n.enabled=1 AND n.archived=0
      AND (n.platform='both' OR n.platform=CASE WHEN d.uid LIKE 'pi:%' THEN 'pi' ELSE 'phone' END)
      AND json_extract(n.document,'$.sendAt') BETWEEN (unixepoch()-3600)*1000 AND unixepoch()*1000`).run();
}

export async function isOwnerVerifiedAccount(q,id){
  return Boolean(await q(`SELECT 1 FROM owner_admin_current WHERE section='users' AND id=?
    AND json_extract(document,'$.verified')=1`,id).first());
}


export async function ownerPiPacks(q){
  const {results}=await q(`SELECT id,revision,document FROM owner_admin_current WHERE section='packs' AND platform='pi'
    AND enabled=1 AND archived=0 ORDER BY position,id LIMIT 100`).all();
  return results.map(row=>({id:row.id,revision:row.revision,...JSON.parse(row.document)}));
}

export async function matchesManagedPiPack(q,metadata,amount,useHistory){
  if(typeof metadata?.packId!=='string'||!uuid.test(metadata.packId)||!Number.isSafeInteger(metadata.packRevision)||
     !Number.isFinite(amount)||amount<=0)return false;
  const row=await q(`SELECT document FROM ${useHistory?'owner_admin_revision':'owner_admin_current'}
    WHERE section='packs' AND platform='pi' AND id=? AND revision=? AND enabled=1 AND archived=0`,
    metadata.packId,metadata.packRevision).first();
  if(!row)return false;
  const fields=JSON.parse(row.document);
  return metadata.diamonds===fields.diamonds+fields.bonus&&Math.abs(amount-fields.piMicros/1000000)<1e-10;
}
