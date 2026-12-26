import {sameGiftEdition,crossEditionGiftError} from './edition-scope.mjs';
import {publicArenaDeletionSchema} from './arena-public.mjs';
import {arcadeProgressSchema,arcadeProgressDeletionSchema} from './arcade-progress.mjs';
import {arenaEnabled,arenaSchema,arenaSummary,roomArenaOperation} from './clipi-arena.mjs';
import {arenaProfileDeletionSchema} from './arena-profile.mjs';
import {validSticker,stickerText} from '../chat-stickers.mjs';
import {chatPhotoId,parseChatPhoto,photoScope,validPhotoAccount,photoInputError,photoQuotaError,photoUnavailable,photoQuotaAvailable,reservePhoto,storeChatPhoto,deleteChatPhoto,getChatPhoto,upgradeChatPhotos} from './chat-photos.mjs';
import {managedGiftEligibility,ownerAdminSchema,ownerCosmeticLooks} from './owner-admin.mjs';
import {notificationSchema} from './notification-center.mjs';
import {socialPushSchema} from './social-push.mjs';
import {piPhoneSchema} from './pi-phone-notifications.mjs';
import {marketplaceSchema,upgradeMarketplace} from './marketplace.mjs';
import {recordedEntrances} from './android-entrance-catalog.mjs';
import {androidNumberLeaseTriggers} from './android-number-lease.mjs';
import {profileCommunitySchema} from './phone-profile-community.mjs';
import {moralSupportSchema,interactiveBalance,moralSupportBalance,sendMoralGift} from './moral-support.mjs';
import {directMessageSchema} from './direct-messages.mjs';
import {androidMusicSchema,musicSchema,validMusic} from './music-library.mjs';
import {registrationSchema} from './registration.mjs';
import {supervisorSchema,superviseLive,hasLimit,limitedComment,limitedLive,protectedRoomParticipant,roomRemovalProtected,roomRemovalProtectedSql} from './supervisors.mjs';
import {moderationSchema,isSuspended,suspensionResponse} from './moderation.mjs';
import {shopNewPremium} from '../pi-web/shop-catalog.mjs';
import {premiumSchema,premiumAppearance,premiumMicFrames} from './premium.mjs';
import {premiumItems} from '../pi-web/premium-catalog.mjs';
import {earningsPreferences} from './host-earnings.mjs';
import {coverSchema} from './room-cover.mjs';
import {programSchema} from './live-program.mjs';
import {roomHistorySchema,rootFor,roomDiamonds,roomSupporters,roomSessionSupporters} from './room-history.mjs';
import {broadcastAccessSchema,inviteFriendsAtStart,roomInvites,manageRoomAdmins} from './broadcast-access.mjs';
import {appOwnerSchema,appOwnerSql,isAppOwner} from './app-owners.mjs';
import {tableSchema} from './profile-tables.mjs';
import {trialSchema} from './trial-diamonds.mjs';
import {agencySchema} from './agencies.mjs';
import {agencyMembershipSchema} from './agency-membership.mjs';
import {agencyBroadcastSchema,recordAgencyBroadcast,recordAgencyRoomEntry} from './agency-broadcast.mjs';
import {piOwnerGrantSchema} from './pi-owner-actions.mjs';
import {ownerDiamondRechargeSchema} from './owner-diamond-recharge.mjs';
import {rechargeAgentStockSchema} from './recharge-agent-stock.mjs';
import {rechargeAgentAccessSchema} from './recharge-agent-access.mjs';
import {rechargeAgentDetailsSchema,rechargeAgentSchema} from './recharge-agents.mjs';
import {shortSchema} from './short-videos.mjs';
import {walletSchema,diamondBalance,walletScope,giftWalletScope,diamondSpendScopeMigrations} from './diamond-wallet.mjs';
import {roomVideoGiftCost} from '../room-video-gifts.mjs';
import {customGiftEventSql,customGiftSchema,customGiftVisibilitySchema,customGiftTile,giftUnitCost} from './custom-gifts.mjs';
import {giftQuantities} from '../room-gift-presentation.mjs';
import {ownerLayoutSchema} from './owner-layout.mjs';
import {ownerReleaseSchema} from './owner-releases.mjs';
import {luckGiftTestSchema,readLuckGiftTest,sendLuckGiftTest} from './luck-gift-test.mjs';
import {phoneGiftEarningsSchema,phoneGiftEarning} from './phone-gift-earnings.mjs';
import {phoneTrialBalance,phoneTrialGift,phoneTrialSchema} from './phone-trial-wallet.mjs';
// Room membership is scoped to a browser visit. Seat allocation is one atomic D1 statement.
import {callWaiting,pendingCallMode} from './video-host-call.mjs';
import {pkSchema,pkTrialGiftSchema,pkOperation,pkSnapshot} from './pk-challenges.mjs';
import {audioGameSchema,audioSnapshot,audioOperation} from './audio-games.mjs';
const giftParticipantName=uid=>`COALESCE(
  NULLIF((SELECT name FROM room_member WHERE room=g.room AND uid=${uid}), ''),
  NULLIF((SELECT name FROM short_profile WHERE uid=${uid}), '')
)`;
const giftEventColumns=(sender,recipient,total,mobile,source)=>`g.rowid AS id,${sender} AS sender,g.nonce,g.gift,
  ${recipient} AS recipient,${total} AS total,
  ${giftParticipantName(sender)} AS senderName,${giftParticipantName(recipient)} AS recipientName,
  ${customGiftEventSql('g.gift',mobile,sender,source,'g.nonce')}`;
const paidGiftEvent=mobile=>giftEventColumns('g.sender','g.host','g.cost',mobile,'paid');
const trialGiftEvent=giftEventColumns('g.sender','g.recipient','g.cost',true,'trial');
const moralGiftEvent=giftEventColumns('g.uid','g.recipient','-g.delta',false,'moral');
function giftEventWithQuantity(event,mobile){
  const {customGift,...fields}=event;
  const tile=customGift?customGiftTile(JSON.parse(customGift)):null;
  const quantity=event.total/(tile?.[2]??roomVideoGiftCost(event.gift,mobile));
  return {...fields,quantity:giftQuantities.includes(quantity)?quantity:1,...(tile?{customGift:tile}:{})};
}

const audioOps=['audioMode','audioJoin','audioLeave','audioStart','audioMove','audioPerk','audioClassic'];
const publicNumbersSchema='CREATE TABLE IF NOT EXISTS public_numbers(number TEXT PRIMARY KEY,uid TEXT NOT NULL,cost INTEGER NOT NULL)';
const tables = [
  ...arenaSchema,
  arcadeProgressSchema,
  customGiftSchema,
  ...customGiftVisibilitySchema,
  ...ownerReleaseSchema,
  ...ownerLayoutSchema,
  luckGiftTestSchema,
  ...directMessageSchema,
  ...premiumSchema,
  musicSchema,...androidMusicSchema,
  'CREATE TABLE IF NOT EXISTS room_music(room TEXT PRIMARY KEY, id TEXT NOT NULL, started INTEGER NOT NULL)',
  earningsPreferences,
  'CREATE TABLE IF NOT EXISTS host_receiving_contact(uid TEXT PRIMARY KEY,contact TEXT NOT NULL)',
  coverSchema,
  ...programSchema,
  appOwnerSchema,
  'CREATE TABLE IF NOT EXISTS room_public_number (number INTEGER PRIMARY KEY AUTOINCREMENT, room TEXT NOT NULL UNIQUE)',
  publicNumbersSchema,
  'CREATE UNIQUE INDEX IF NOT EXISTS one_standard_number ON public_numbers(uid) WHERE cost=0',
  'CREATE TABLE IF NOT EXISTS selected_number(uid TEXT PRIMARY KEY,number TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS android_owner_number(uid TEXT PRIMARY KEY NOT NULL,number TEXT NOT NULL UNIQUE)',
  ...['INSERT','UPDATE'].map(event=>`CREATE TRIGGER IF NOT EXISTS android_owner_number_select_${event.toLowerCase()}
    AFTER ${event} ON android_owner_number BEGIN
      INSERT OR IGNORE INTO pi_selected_number(uid,number)
        SELECT s.uid,s.number FROM selected_number s JOIN public_numbers n ON n.uid=s.uid AND n.number=s.number
        WHERE s.uid=NEW.uid AND n.wallet_scope IS NOT 'phone';
      INSERT INTO selected_number(uid,number) VALUES(NEW.uid,NEW.number)
        ON CONFLICT(uid) DO UPDATE SET number=excluded.number;
    END`),
  'CREATE TABLE IF NOT EXISTS audio_host_theme(uid TEXT PRIMARY KEY,theme TEXT NOT NULL,image TEXT)',
  'CREATE TABLE IF NOT EXISTS room_theme(room TEXT PRIMARY KEY,theme TEXT NOT NULL,image TEXT)',
  'CREATE TABLE IF NOT EXISTS room_policy (room TEXT PRIMARY KEY,pin TEXT NOT NULL DEFAULT \'\',locked INTEGER NOT NULL DEFAULT 0)',
  'CREATE TABLE IF NOT EXISTS room_member (room TEXT,uid TEXT,visit TEXT,name TEXT,frame INTEGER DEFAULT 1,ride INTEGER DEFAULT 1,seat INTEGER DEFAULT 0,waiting INTEGER DEFAULT 0,muted INTEGER DEFAULT 0,banned INTEGER DEFAULT 0,joined INTEGER,seen INTEGER,PRIMARY KEY(room,uid))',
  ...pkSchema,
  'CREATE TABLE IF NOT EXISTS room_entry_ribbon(room TEXT NOT NULL,uid TEXT NOT NULL,sku TEXT NOT NULL,PRIMARY KEY(room,uid))',
  'CREATE TABLE IF NOT EXISTS room_entrance_id(room TEXT,uid TEXT,token TEXT NOT NULL,PRIMARY KEY(room,uid))',
  `CREATE TRIGGER IF NOT EXISTS room_entry_insert AFTER INSERT ON room_member
    BEGIN INSERT INTO room_entrance_id VALUES(NEW.room,NEW.uid,lower(hex(randomblob(12)))) ON CONFLICT(room,uid) DO UPDATE SET token=excluded.token; END`,
  `CREATE TRIGGER IF NOT EXISTS room_entry_visit AFTER UPDATE OF visit ON room_member WHEN OLD.visit<>NEW.visit
    BEGIN INSERT INTO room_entrance_id VALUES(NEW.room,NEW.uid,lower(hex(randomblob(12)))) ON CONFLICT(room,uid) DO UPDATE SET token=excluded.token; END`,
  `CREATE TRIGGER IF NOT EXISTS room_entry_leave AFTER DELETE ON room_member
    BEGIN DELETE FROM room_entrance_id WHERE room=OLD.room AND uid=OLD.uid; END`,
  // A short-lived signal captures exactly the visits already admitted at entry.
  // The audience is server-only; neither visit tokens nor past room visits are returned.
  'CREATE TABLE IF NOT EXISTS room_entry_signal(room TEXT NOT NULL,id TEXT PRIMARY KEY,uid TEXT NOT NULL,name TEXT NOT NULL,ride INTEGER NOT NULL,joined INTEGER NOT NULL,audience TEXT NOT NULL)',
  'CREATE INDEX IF NOT EXISTS room_entry_signal_recent ON room_entry_signal(room,joined)',
  'CREATE INDEX IF NOT EXISTS room_entry_signal_expiry ON room_entry_signal(joined)',
  `CREATE TRIGGER IF NOT EXISTS room_entry_signal_insert AFTER INSERT ON room_member WHEN NEW.banned=0 AND NEW.visit<>'' AND NEW.joined IS NOT NULL AND NEW.name IS NOT NULL AND NEW.ride IS NOT NULL AND NEW.seen IS NOT NULL
    BEGIN INSERT INTO room_entry_signal SELECT NEW.room,lower(hex(randomblob(12))),NEW.uid,NEW.name,NEW.ride,NEW.joined,
      (SELECT json_group_array(json_array(uid,visit)) FROM room_member WHERE room=NEW.room AND banned=0 AND seen>=NEW.seen-90 AND visit<>'');
    DELETE FROM room_entry_signal WHERE joined<NEW.seen-90; END`,
  `CREATE TRIGGER IF NOT EXISTS room_entry_signal_visit AFTER UPDATE OF visit ON room_member WHEN OLD.visit<>NEW.visit AND NEW.banned=0 AND NEW.visit<>'' AND NEW.joined IS NOT NULL AND NEW.name IS NOT NULL AND NEW.ride IS NOT NULL AND NEW.seen IS NOT NULL
    BEGIN INSERT INTO room_entry_signal SELECT NEW.room,lower(hex(randomblob(12))),NEW.uid,NEW.name,NEW.ride,NEW.joined,
      (SELECT json_group_array(json_array(uid,visit)) FROM room_member WHERE room=NEW.room AND banned=0 AND seen>=NEW.seen-90 AND visit<>'');
    DELETE FROM room_entry_signal WHERE joined<NEW.seen-90; END`,
  'CREATE TABLE IF NOT EXISTS gift_avatar(uid TEXT PRIMARY KEY, avatar TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS room_attempt (room TEXT,uid TEXT,bucket INTEGER,hits INTEGER,PRIMARY KEY(room,uid))',
  'CREATE TABLE IF NOT EXISTS room_gift_target (payment TEXT PRIMARY KEY,uid TEXT,name TEXT)',
  'CREATE TABLE IF NOT EXISTS room_chat_config(room TEXT PRIMARY KEY,slow INTEGER NOT NULL DEFAULT 0,pin INTEGER)',
  'CREATE TABLE IF NOT EXISTS room_shield(room TEXT PRIMARY KEY)',
  'CREATE TABLE IF NOT EXISTS room_chat_filter(room TEXT PRIMARY KEY,words TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS room_video_limits(room TEXT,uid TEXT,camera INTEGER DEFAULT 0,mic INTEGER DEFAULT 0,comments INTEGER DEFAULT 0,PRIMARY KEY(room,uid))',
  'CREATE TABLE IF NOT EXISTS room_video_host_media(room TEXT,uid TEXT,camera INTEGER DEFAULT 0,mic INTEGER DEFAULT 0,PRIMARY KEY(room,uid))',
  'CREATE TABLE IF NOT EXISTS room_chat_clock(room TEXT,uid TEXT,stamp INTEGER,token TEXT,PRIMARY KEY(room,uid))',
  "CREATE TABLE IF NOT EXISTS support_case(id TEXT PRIMARY KEY,uid TEXT NOT NULL,kind TEXT NOT NULL,subject TEXT NOT NULL,detail TEXT NOT NULL,created INTEGER NOT NULL,state TEXT NOT NULL DEFAULT 'open')",
  "CREATE TABLE IF NOT EXISTS support_reply(case_id TEXT PRIMARY KEY, staff TEXT NOT NULL, body TEXT NOT NULL, created INTEGER NOT NULL)",
  "CREATE UNIQUE INDEX IF NOT EXISTS pending_account_deletion ON support_case(uid) WHERE kind='deletion' AND state='open'",
  'CREATE INDEX IF NOT EXISTS case_by_user ON support_case(uid,created)',
  'CREATE TABLE IF NOT EXISTS room_chat_activity(room TEXT PRIMARY KEY,revision INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS room_chat (id INTEGER PRIMARY KEY,room TEXT,uid TEXT,name TEXT,text TEXT,photoId TEXT,stickerId TEXT)',
  'CREATE TABLE IF NOT EXISTS support_gift (sender TEXT, nonce TEXT, room TEXT NOT NULL, recipient TEXT NOT NULL, cost INTEGER NOT NULL CHECK(cost IN (10,50,100)), PRIMARY KEY(sender,nonce))',
  `CREATE TRIGGER IF NOT EXISTS announce_support_gift AFTER INSERT ON support_gift BEGIN
    INSERT INTO room_chat(room,uid,name,text) VALUES(NEW.room,NEW.sender,
      (SELECT name FROM room_member WHERE room=NEW.room AND uid=NEW.sender),
      '🎁 دعم ' || NEW.cost || ' 💎 إلى ' || (SELECT name FROM room_member WHERE room=NEW.room AND uid=NEW.recipient) || ' · غير نقدي'); END`,
  'CREATE TABLE IF NOT EXISTS diamond_gift (sender TEXT, nonce TEXT, room TEXT NOT NULL, recipient TEXT NOT NULL, gift TEXT NOT NULL, cost INTEGER NOT NULL CHECK(cost>0), PRIMARY KEY(sender,nonce))',
  `CREATE TRIGGER IF NOT EXISTS announce_diamond_gift AFTER INSERT ON diamond_gift BEGIN
    INSERT INTO room_chat(room,uid,name,text) VALUES(NEW.room,NEW.sender,
      (SELECT name FROM room_member WHERE room=NEW.room AND uid=NEW.sender),
      '🎁 ' || NEW.gift || ' · ' || NEW.cost || ' 💎 إلى ' || (SELECT name FROM room_member WHERE room=NEW.room AND uid=NEW.recipient)); END`,
  'CREATE TABLE IF NOT EXISTS room_host(room TEXT PRIMARY KEY,uid TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS room_lock(room TEXT,slot INTEGER,PRIMARY KEY(room,slot))',
  ...walletSchema,
  ...androidNumberLeaseTriggers,
  ...ownerDiamondRechargeSchema,
  ...piOwnerGrantSchema,
  ...audioGameSchema,
  `CREATE TRIGGER IF NOT EXISTS pk_stamp_paid_gift AFTER INSERT ON paid_room_gift BEGIN INSERT OR IGNORE INTO pk_gift_clock(sender,nonce,stamp) VALUES(NEW.sender,NEW.nonce,unixepoch()); END`,
  ...roomHistorySchema,
  ...broadcastAccessSchema,
  ...agencySchema,
  ...agencyMembershipSchema,
  ...agencyBroadcastSchema,
  ...profileCommunitySchema,
  ...phoneGiftEarningsSchema,
  ...phoneTrialSchema,
  ...pkTrialGiftSchema,
  rechargeAgentSchema,rechargeAgentDetailsSchema,
  rechargeAgentAccessSchema,
  ...rechargeAgentStockSchema,
  ...trialSchema,
  ...moralSupportSchema,
  ...shortSchema,
  arcadeProgressDeletionSchema,
  arenaProfileDeletionSchema,
  publicArenaDeletionSchema,
  ...socialPushSchema,
  ...notificationSchema,
  ...piPhoneSchema,
  ...marketplaceSchema,
  ...tableSchema,
  'CREATE INDEX IF NOT EXISTS recent_paid_room_gifts ON paid_room_gift(room)',
  'CREATE INDEX IF NOT EXISTS diamond_gift_by_room ON diamond_gift(room)',
  'CREATE INDEX IF NOT EXISTS diamond_gift_by_recipient ON diamond_gift(recipient)',
  'CREATE INDEX IF NOT EXISTS support_gift_by_room ON support_gift(room)',
  'CREATE INDEX IF NOT EXISTS support_gift_by_recipient ON support_gift(recipient)',
  // Prefer the latest ledger if an imported historical receipt appears in two formats.
  `CREATE VIEW IF NOT EXISTS room_level_gifts AS
    SELECT sender,room,host AS recipient,cost FROM paid_room_gift WHERE host<>'' AND room NOT LIKE 'short/%'
    UNION ALL
    SELECT d.sender,d.room,d.recipient,d.cost FROM diamond_gift d
      WHERE NOT EXISTS (SELECT 1 FROM paid_room_gift p WHERE p.sender=d.sender AND p.nonce=d.nonce)
    UNION ALL
    SELECT s.sender,s.room,s.recipient,s.cost FROM support_gift s
      WHERE NOT EXISTS (SELECT 1 FROM paid_room_gift p WHERE p.sender=s.sender AND p.nonce=s.nonce)
        AND NOT EXISTS (SELECT 1 FROM diamond_gift d WHERE d.sender=s.sender AND d.nonce=s.nonce)`,
  // The legacy level view contains historical noncash rows. Keep it intact
  // for audit/recovery, but use only successful real-wallet debits for scores.
  `CREATE VIEW IF NOT EXISTS room_real_support AS
    SELECT sender,room,host AS recipient,cost FROM paid_room_gift
    WHERE host<>'' AND room NOT LIKE 'short/%' AND room NOT LIKE 'dm/%' AND cost>0`,
  'CREATE INDEX IF NOT EXISTS room_chat_recent ON room_chat(room,id)',
  ...supervisorSchema,
  ...registrationSchema,
  ...ownerAdminSchema,
];
// Each legacy bootstrap applied all its statements atomically. Inspect the catalog so
// existing installations only run missing migrations, including after a Worker restart.
function schemaStore(schema, upgrade) {
  const ready=new WeakSet();
  return async db=>{
    const query=(sql,...args)=>db.prepare(sql).bind(...args);
    if(ready.has(db))return query;
    const {results}=await query("SELECT name FROM sqlite_master WHERE type IN ('table','index','view','trigger')").all();
    const existing=new Set(results.map(row=>row.name));
    const policyActive=existing.has('registration_policy') &&
      await query('SELECT 1 FROM registration_policy WHERE id=1').first();
    const missing=schema.filter(sql=>{
      const create=/^CREATE (?:UNIQUE )?(?:TABLE|INDEX|VIEW|TRIGGER) IF NOT EXISTS (\w+)/i.exec(sql);
      if(create)return !existing.has(create[1]);
      const drop=/^DROP TRIGGER IF EXISTS (\w+)/i.exec(sql);
      if(drop)return existing.has(drop[1]);
      if(sql===registrationSchema.at(-1))return !policyActive;
      return true;
    });
    if(missing.length)await db.batch(missing.map(sql=>db.prepare(sql)));
    if(upgrade)await upgrade(db,query);
    ready.add(db);
    return query;
  };
}
async function scopeDiamondSpending(db,query) {
  const hasWalletScope=async table=>(await query(`PRAGMA table_info(${table})`).all()).results.some(column=>column.name==='wallet_scope');
  const missing=[];
  for(const [table,backfill] of diamondSpendScopeMigrations) {
    if(await hasWalletScope(table))continue;
    missing.push(`ALTER TABLE ${table} ADD COLUMN wallet_scope TEXT CHECK(wallet_scope IN('phone','pi'))`);
    if(backfill)missing.push(backfill);
  }
  if(!missing.length)return;
  missing.push('DROP TRIGGER IF EXISTS audio_perk_deliver',`CREATE TRIGGER audio_perk_deliver
    AFTER INSERT ON audio_perk_order BEGIN
    INSERT INTO game_cosmetic_purchase(uid,item,cost,wallet_scope)
    VALUES(NEW.uid,'room-perk/'||NEW.nonce,NEW.cost,NEW.wallet_scope);
    INSERT INTO audio_perk VALUES(NEW.uid,NEW.scope,NEW.item,NEW.until,NEW.color)
    ON CONFLICT(uid,scope,item) DO UPDATE SET until=excluded.until,color=excluded.color;
    END`);
  try {
    await db.batch(missing.map(sql=>db.prepare(sql)));
  } catch(error) {
    // Concurrent cold starts may both plan the same atomic migration.
    if(!/duplicate column name: wallet_scope/i.test(error.message))throw error;
    for(const [table] of diamondSpendScopeMigrations)
      if(!await hasWalletScope(table))throw error;
  }
}
export const roomStore=schemaStore(tables,async(db,query)=>{
  await scopeDiamondSpending(db,query);
  await upgradeMarketplace(db,query);
  await upgradeChatPhotos(db,query);
  for(const table of ['direct_message','room_chat']){
    const has=async()=>(await query(`PRAGMA table_info(${table})`).all()).results.some(c=>c.name==='stickerId');
    if(!await has())try{await db.batch([db.prepare(`ALTER TABLE ${table} ADD COLUMN stickerId TEXT`)]);}
    catch(error){if(!/duplicate column name: stickerId/i.test(error.message)||!await has())throw error;}
  }
});
export const loginStore=schemaStore([appOwnerSchema,publicNumbersSchema,...moderationSchema,...registrationSchema]);
// Existing audio rooms use seat 0 for the owner's main mic and for listeners.
// Number 9 represents a deliberate move to the main mic. An off-stage owner uses -1.
export const helpRoomId='clipi-admin-help';
export const helpRoomName='غرفة أدمن كليبي';
const MAIN_MIC=9;
function mayPublish(member,host,type){
  if(type!=='audio')return (host&&member.seat>=0)||Boolean(member.seat>0&&!member.muted);
  return !member.muted&&(member.seat>0||(host&&member.seat===0));
}
async function pinHash(secret,room,pin){
  const bytes=new TextEncoder();
  const key=await crypto.subtle.importKey('raw',bytes.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',key,bytes.encode(JSON.stringify([room,pin])))),n=>n.toString(16).padStart(2,'0')).join('');
}
export async function roomControls({env,input,room,user,host,ownerUid,type,path,json,disconnect,updateParticipant,mediaToken,sampleParticipant,waitUntil,notifyGift,roomTitle='',accountChecked=false,mobile=false}){
  const q=await roomStore(env.PI_GIFTS_DB);
  const balanceSql=diamondBalance(mobile);
  const appOwner=env.CLIPI_OWNER_UID??null;
  if(!accountChecked&&await isSuspended(q,user,appOwner))return suspensionResponse(json);
  const now=Math.floor(Date.now()/1000), cutoff=now-90;
  const [policy,member]=await Promise.all([
    q('SELECT * FROM room_policy WHERE room=?',room).first(),
    q('SELECT * FROM room_member WHERE room=? AND uid=?',room,user).first()
  ]);
  const visit=input.session;
  const protectedMember=roomRemovalProtectedSql('room_member.uid');
  const ownerMember=appOwnerSql('room_member.uid');
  const ownerVideo=appOwnerSql('room_video_limits.uid');
  const removeOther=async uid=>{
    if(!await roomRemovalProtected(q,uid,appOwner))await disconnect(uid);
  };
  const limitsFor=uid=>q(`SELECT camera,mic,comments FROM room_video_limits WHERE room=? AND uid=? AND NOT ${ownerVideo}
    UNION ALL SELECT camera,mic,0 AS comments FROM room_video_host_media WHERE room=? AND uid=? LIMIT 1`,room,uid,appOwner,room,uid).first();
  const guestPermissions=uid=>q(`SELECT m.seat,m.muted,m.banned,COALESCE(h.camera,l.camera,0) AS camera,COALESCE(h.mic,l.mic,0) AS mic
    FROM room_member m LEFT JOIN room_video_limits l ON l.room=m.room AND l.uid=m.uid AND NOT ${appOwnerSql('m.uid')}
    LEFT JOIN room_video_host_media h ON h.room=m.room AND h.uid=m.uid WHERE m.room=? AND m.uid=?`,appOwner,room,uid).first();
  async function refreshVideoPermissions(uid){
    for(let attempt=0;attempt<3;attempt++){
      const target=await guestPermissions(uid);
      if(!target||target.banned){await removeOther(uid);return;}
      const sources=target.seat>0&&!target.muted?[...(!target.camera?['CAMERA']:[]),...(!target.mic?['MICROPHONE']:[])]:[];
      if(!updateParticipant)throw Error('Video permissions unavailable');
      try{await updateParticipant(uid,sources);}
      catch(error){
        if(await roomRemovalProtected(q,uid,appOwner))throw error;
        await removeOther(uid);
        return;
      }
      const latest=await guestPermissions(uid);
      if(latest&&Object.keys(target).every(key=>latest[key]===target[key]))return;
    }
    await removeOther(uid);
  }
  if(member?.banned){
    const cleared=await q(`UPDATE room_member SET banned=0 WHERE room=? AND uid=? AND ${protectedMember}`,room,user,appOwner).run();
    if(!cleared.meta.changes)return json({error:'أنت محظور من هذه الغرفة'},403);
    member.banned=0;
  }
  if(host&&(input.op==='join'||path==='/token')&&(!member||member.seen<cutoff||member.visit!==visit)&&await hasLimit(q,user,'limitLive',appOwner))return json({error:limitedLive},403);
  if(path==='/token'){
    // Legacy admission is only available when a room has no managed microphone policy.
    if(room!==helpRoomId&&!visit&&!policy&&!member&&!await q('SELECT 1 FROM room_mic_mode WHERE room=?',room).first())return null;
    if(!member||member.visit!==visit||member.seen<cutoff)return json({error:'أعد الدخول إلى الغرفة'},403);
    const limits=type==='video'&&!host?await limitsFor(user):null;
    return {publisher:mayPublish(member,host,type),name:member.name,
      micAllowed:!member.muted&&!limits?.mic,cameraAllowed:!limits?.camera};
  }
  if(typeof visit!=='string'||!/^[a-f0-9-]{36}$/.test(visit))return json({error:'جلسة غير صالحة'},400);
  const op=input.op;
  const trialGifts=mobile&&input.trialGifts===true;
  const dualGifts=trialGifts&&input.dualGifts===true;
  if(![...audioOps,'arenaTicket','arenaLeaderboard','arenaProfile','arenaEquip','arenaInviteChoices','arenaInvite','ludoSync','roomMusic','supervisorLive','join','poll','leave','move','stepDown','slot','settings','request','cancel','approve','reject','demote','ban','eject','kick','mute','unmute','videoGuestControl','videoGuestEnd','videoCommentMute','message','roomPhoto','pinMessage','deleteMessage','supportGift','catalogGift','paidGift','moralGift','phoneTrialGift','luckGiftTest','giftRecipient','micPortraits','hostCard','roomAdmins','setRoomAdmin','roomBans','liftRoomBan','inviteChoices','inviteFriends','inviteAtStart','pkList','pkAuto','pkInvite','pkAccept','pkReject','pkEnd'].includes(op))return json({error:'طلب غير صالح'},400);
  if(room!==helpRoomId&&!host&&['join','poll','hostCard','giftRecipient','micPortraits','roomPhoto'].includes(op)&&!await q('SELECT 1 FROM room_member WHERE room=? AND uid=? AND seen>=?',room,ownerUid,cutoff).first())return json({error:'انتهى البث'},404);
  const resumeVisit=!mobile&&op==='join'&&input.resumeVisit===true;
  if(op==='join'){
    // A foreground recovery may renew only the exact previously admitted
    // visit. It is not a fresh join and cannot replace a newer browser visit,
    // undo an ejection, bypass a changed PIN or restore a removed guest seat.
    if(resumeVisit&&(!member||member.visit!==visit))return json({error:'انتهت جلسة الغرفة',code:'ROOM_VISIT_REVOKED'},403);
    const name=String(input.name||'ضيف').trim().slice(0,35)||'ضيف';
    if(!host&&policy?.pin && !(member?.visit===visit && member.seen>=cutoff)){
      if(!/^\d{4}$/.test(input.pin||''))return json({error:'أدخل رمز الغرفة',pinRequired:true},403);
      const bucket=Math.floor(now/600);
      const attempt=await q('INSERT INTO room_attempt VALUES(?,?,?,1) ON CONFLICT(room,uid) DO UPDATE SET hits=CASE WHEN bucket=excluded.bucket THEN hits+1 ELSE 1 END,bucket=excluded.bucket RETURNING hits',room,user,bucket).first();
      if(attempt.hits>5)return json({error:'محاولات كثيرة. حاول بعد عشر دقائق',pinRequired:true},429);
      if(await pinHash(env.LIVEKIT_API_SECRET,await rootFor(q,room),input.pin)!==policy.pin)return json({error:'رمز الغرفة غير صحيح',pinRequired:true},403);
      await q('UPDATE room_attempt SET hits=hits-1 WHERE room=? AND uid=? AND bucket=? AND hits>0',room,user,bucket).run();
    }
    const look=await premiumAppearance(q,user,env.CLIPI_OWNER_UID,!mobile&&env.PI_GIFTS_NETWORK==='mainnet');
    const legacyRide=[0,3,4,6].includes(input.ride)?input.ride:0;
    const managed=await ownerCosmeticLooks(q,[user],walletScope(mobile),env.CLIPI_OWNER_UID);
    const ride=managed.get(user)?.managedEntrance?3:!mobile&&legacyRide?legacyRide:premiumItems[look.entrance]?.ride??shopNewPremium[look.entrance]?.ride??recordedEntrances[look.entrance]?.ride??legacyRide;
    const entered=await q(`INSERT INTO room_member(room,uid,visit,name,frame,ride,joined,seen,seat)
      SELECT ?,?,?,?,?,?,?,?,CASE WHEN ? AND (
        EXISTS(SELECT 1 FROM room_lock WHERE room=? AND slot=0) OR
        EXISTS(SELECT 1 FROM room_member WHERE room=? AND uid<>? AND seat=9 AND banned=0 AND seen>=?)
      ) THEN -1 ELSE 0 END WHERE COALESCE((SELECT pin FROM room_policy WHERE room=?),'')=?
      AND (?=0 OR EXISTS(SELECT 1 FROM room_member WHERE room=? AND uid=? AND visit=? AND banned=0))
      ON CONFLICT(room,uid) DO UPDATE SET visit=excluded.visit,name=excluded.name,frame=excluded.frame,ride=excluded.ride,
      seat=CASE WHEN ?=1 AND visit=excluded.visit AND seat<0 THEN seat WHEN visit=excluded.visit AND seen>=? THEN seat ELSE excluded.seat END,muted=CASE WHEN visit=excluded.visit THEN muted ELSE 0 END,waiting=CASE WHEN visit=excluded.visit THEN waiting ELSE 0 END,
      joined=CASE WHEN visit=excluded.visit THEN joined ELSE excluded.joined END,seen=excluded.seen WHERE banned=0
      AND (?=0 OR visit=excluded.visit)`,
      room,user,visit,name,Number(Boolean(input.frame)),ride,now,now,Number(host&&type==='audio'),room,room,user,cutoff,room,policy?.pin||'',Number(resumeVisit),room,user,visit,Number(resumeVisit),cutoff,Number(resumeVisit)).run();
    if(!entered.meta.changes){
      if(resumeVisit&&!await q('SELECT 1 FROM room_member WHERE room=? AND uid=? AND visit=? AND banned=0',room,user,visit).first())
        return json({error:'انتهت جلسة الغرفة',code:'ROOM_VISIT_REVOKED'},403);
      const currentPolicy=await q('SELECT length(pin)>0 AS protected FROM room_policy WHERE room=?',room).first();
      return json({error:'تغيرت صلاحية الدخول، أعد المحاولة',pinRequired:!host&&Boolean(currentPolicy?.protected)},403);
    }
    if(look.ribbon)await q('INSERT INTO room_entry_ribbon(room,uid,sku) VALUES(?,?,?) ON CONFLICT(room,uid) DO UPDATE SET sku=excluded.sku',room,user,look.ribbon).run();
    else await q('DELETE FROM room_entry_ribbon WHERE room=? AND uid=?',room,user).run();
  } else if(!member||member.visit!==visit||member.seen<cutoff){
    // Only this expiry can be recovered automatically by Pi. The caller must
    // still rejoin through ordinary admission, including PIN and seat checks.
    const expired=!mobile&&op==='poll'&&member?.visit===visit&&member.seen<cutoff;
    return json({error:'انتهت جلسة الغرفة',...(expired?{code:'ROOM_VISIT_EXPIRED'}:{})},403);
  }
  if(['arenaTicket','arenaLeaderboard','arenaProfile','arenaEquip','arenaInviteChoices','arenaInvite'].includes(op))return roomArenaOperation({env,q,input,room,user,host,ownerUid,type,member,mobile,now});
  if(op==='roomPhoto'){
    const scope=photoScope(mobile);
    if(!validPhotoAccount(user,scope)||!chatPhotoId.test(input.photoId||''))return json({error:photoUnavailable},404);
    const permitted=await q(`SELECT p.id FROM room_chat m JOIN chat_photo p ON p.id=m.photoId
      WHERE m.room=? AND p.id=? AND p.scope=? AND p.kind='room' AND p.deleted=0
      AND EXISTS(SELECT 1 FROM room_member WHERE room=? AND uid=? AND visit=? AND banned=0 AND seen>=?)
      AND NOT EXISTS(SELECT 1 FROM direct_block WHERE blocked=1 AND ((uid=? AND peer=m.uid) OR (uid=m.uid AND peer=?)))`,
      room,input.photoId,scope,room,user,visit,cutoff,user,user).first();
    if(!permitted)return json({error:photoUnavailable},404);
    const photo=await getChatPhoto(env,permitted.id);
    return photo?json({photo}):json({error:photoUnavailable},404);
  }
  if((mobile||sampleParticipant)&&!resumeVisit&&room!==helpRoomId&&(op==='join'||(op==='poll'&&sampleParticipant))){
    const activity=op==='join'
      ?recordAgencyRoomEntry(q,{uid:user,kind:type,time:now,host})
      :recordAgencyBroadcast(q,{uid:user,room,visit,kind:type,host,readParticipant:sampleParticipant});
    const settled=activity.catch(error=>console.warn('Agency broadcast activity failed',error.name));
    if(waitUntil)waitUntil(settled);
    else await settled;
  }
  if(host&&type==='video'&&op==='join')await q('INSERT OR REPLACE INTO pk_video_host(room,uid,title) VALUES(?,?,?)',room,user,String(roomTitle||'').slice(0,55)).run();
  async function entrySignals(){
    const {results}=await q(`SELECT e.id AS entranceId,e.uid,e.name,CASE WHEN e.ride IN (5,7) THEN 0 ELSE e.ride END AS ride,e.joined,
      r.sku AS ribbon,CASE WHEN r.sku IS NOT NULL THEN (SELECT avatar FROM short_profile WHERE uid=e.uid) END AS ribbonAvatar
      FROM room_entry_signal e LEFT JOIN room_entry_ribbon r ON r.room=e.room AND r.uid=e.uid
      WHERE e.room=? AND e.joined>=? AND EXISTS(SELECT 1 FROM json_each(e.audience) WHERE json_extract(value,'$[0]')=? AND json_extract(value,'$[1]')=?)
      AND EXISTS(SELECT 1 FROM room_member WHERE room=? AND uid=? AND visit=? AND banned=0 AND seen>=?)
      AND NOT EXISTS(SELECT 1 FROM room_member WHERE room=e.room AND uid=e.uid AND banned=1)
      ORDER BY e.joined,e.rowid`,room,cutoff,user,visit,room,user,visit,cutoff).all();
    if(env.PI_GIFTS_NETWORK==='mainnet'&&results.length){
      // Appearance follows the entrant's edition, not the viewer's wallet.
      const ids=[...new Set(results.map(person=>person.uid))];
      const [piLooks,phoneLooks]=await Promise.all([
        ownerCosmeticLooks(q,ids.filter(uid=>uid.startsWith('pi:')),'pi',appOwner),
        ownerCosmeticLooks(q,ids.filter(uid=>!uid.startsWith('pi:')),'phone',appOwner)
      ]);
      for(const person of results){
        const media=(person.uid.startsWith('pi:')?piLooks:phoneLooks).get(person.uid)?.managedEntrance;
        if(media)person.managedEntrance=media;
      }
    }
    return results;
  }
  if(mobile&&op==='join'&&input.fastVideoJoin===true&&type==='video'&&!member&&mediaToken){
    const [media,people]=await Promise.all([
      mediaToken(host),
      q('SELECT uid,name,seat FROM room_member WHERE room=? AND banned=0 AND seen>=? AND uid IN (?,?)',room,cutoff,user,ownerUid).all()
    ]);
    return json({media,people:people.results,bootstrap:true,entranceEvents:await entrySignals()});
  }
  if(op==='ludoSync'){
    if(type!=='audio'||room===helpRoomId)return json({error:'غير متاح'},403);
    const table=await q('SELECT rev FROM audio_table WHERE room=?',room).first();
    if((table?.rev??0)===input.rev)return json({});
    return json({audioTable:await audioSnapshot(q,room,user,ownerUid,now)});
  }
  if(type==='audio'&&host&&op==='join'&&room!==helpRoomId&&['ludo','jackaroo','pool'].includes(input.initialGame))
    await q('INSERT OR IGNORE INTO audio_table(room,kind,rev) VALUES(?,?,1)',room,input.initialGame).run();
  if(op==='supervisorLive')return superviseLive(q,user,env.CLIPI_OWNER_UID,room,input,json,disconnect);
  if(audioOps.includes(op)){
    if(type!=='audio'||room===helpRoomId)return json({error:'غير متاح'},403);
    const issue=await audioOperation({q,input,room,user,host,member,now,mobile});
    if(issue)return json({error:issue[0]},issue[1]);
    if(op==='audioMove'&&input.tableOnly===true)return json({audioTable:await audioSnapshot(q,room,user,ownerUid,now)});
  }
  if(['pkList','pkAuto','pkInvite','pkAccept','pkReject','pkEnd'].includes(op))return pkOperation({q,input,room,user,host,type,now,json,mobile,piNumbers:!mobile&&env.PI_GIFTS_NETWORK==='mainnet'});
  const roles=await q(`SELECT EXISTS(SELECT 1 FROM clipi_app_admin WHERE uid=?) AS admin, EXISTS(SELECT 1 FROM platform_supervisor WHERE uid=?) AS supervisor,
    EXISTS(SELECT 1 FROM room_admin WHERE uid=? AND room=COALESCE((SELECT root FROM room_continuation WHERE session=?),?)) AS roomAdmin`,
    user,user,user,room,room).first();
  const appOwnerAccess=await isAppOwner(q,user,env.CLIPI_OWNER_UID);
  const appStaff=!!roles.admin||appOwnerAccess;
  const official=room===helpRoomId;
  if(op==='luckGiftTest'){
    if(!appOwnerAccess||official)return json({error:'تجربة هدايا الحظ متاحة لمالك التطبيق داخل غرف البث'},403);
    return sendLuckGiftTest({q,uid:user,scope:walletScope(mobile),room,input,json});
  }
  const moderator=official?appStaff:host||appStaff||!!roles.roomAdmin;
  if(official && (op==='setRoomAdmin'||(op==='settings'&&input.pin!==undefined))){
    return json({error:'غرفة المساعدة مفتوحة ويديرها فريق كليبي'},403);
  }
  if(op==='roomAdmins'||op==='setRoomAdmin'){
    if(!host&&!appStaff)return json({error:'للمضيف فقط'},403);
    return manageRoomAdmins(q,await rootFor(q,room),ownerUid,user,input,json);
  }
  if(op==='roomBans'||op==='liftRoomBan'){
    if(!moderator)return json({error:'غير مصرح'},403);
    if(op==='liftRoomBan'){
      if(typeof input.uid!=='string'||!input.uid||input.uid.length>128)return json({error:'طلب غير صالح'},400);
      await q("UPDATE room_member SET banned=0,seen=0,visit='',seat=0,waiting=0,muted=0 WHERE room=? AND uid=? AND banned=1",room,input.uid).run();
    }
    const bans=await q('SELECT uid,name FROM room_member WHERE room=? AND banned=1 ORDER BY name,uid',room).all();
    return json({bans:bans.results});
  }
  if(op==='inviteChoices'||op==='inviteFriends'||op==='inviteAtStart'){
    if(!moderator||(op==='inviteAtStart'&&!host))return json({error:'للمضيف فقط'},403);
    if(op==='inviteAtStart'){
      await inviteFriendsAtStart(q,room,user,roomTitle);
      return json({ok:true});
    }
    return roomInvites(q,room,user,roomTitle,input,json);
  }
  if(op==='join'&&typeof input.avatar==='string'&&input.avatar.length>0&&input.avatar.length<=620000&&
      (/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(input.avatar)||Array.from(input.avatar).length<=4)){
    await q(`INSERT INTO gift_avatar(uid,avatar) SELECT ?,? WHERE NOT EXISTS(SELECT 1 FROM pi_profile_photo WHERE uid=?)
      ON CONFLICT(uid) DO UPDATE SET avatar=excluded.avatar`,user,input.avatar,user).run();
  }
  if(op==='micPortraits'){
    const uids=input.uids;
    if(type!=='audio'||!Array.isArray(uids)||!uids.length||uids.length>9||
      uids.some(uid=>typeof uid!=='string'||!uid||uid.length>128))return json({error:'طلب غير صالح'},400);
    const {results}=await q(`SELECT m.uid,COALESCE(NULLIF(a.avatar,''),p.avatar,'') AS avatar
      FROM room_member m LEFT JOIN gift_avatar a ON a.uid=m.uid LEFT JOIN short_profile p ON p.uid=m.uid
      WHERE m.room=? AND m.banned=0 AND m.seen>=? AND m.uid IN (${uids.map(()=>'?').join(',')})
        AND (m.seat BETWEEN 1 AND 9 OR (m.uid=? AND m.seat=0))`,room,cutoff,...uids,ownerUid).all();
    return json({portraits:results});
  }
  if(op==='hostCard'){
    if(!ownerUid)return json({error:'بطاقة المضيف متاحة في الغرفة الصوتية'},400);
    const result={};
    if(input.includeAvatar===true){
      const photo=await q(`SELECT COALESCE(
        (SELECT NULLIF(avatar,'') FROM gift_avatar WHERE uid=?),
        (SELECT avatar FROM short_profile WHERE uid=?),'') AS avatar`,ownerUid,ownerUid).first();
      result.avatar=photo.avatar;
    }
    if(input.profileName===true)result.profileName=(await q('SELECT name FROM short_profile WHERE uid=?',ownerUid).first())?.name||null;
    if(input.roomTotal===true || input.details===true){
      const total=await roomDiamonds(q,await rootFor(q,room));
      if(input.roomTotal===true)result.roomTotal=total;
      if(input.details===true)result.totals={room:total,...await q(`SELECT
        (SELECT COALESCE(SUM(cost),0) FROM room_real_support WHERE recipient=?) AS received,
        (SELECT COALESCE(SUM(cost),0) FROM room_real_support WHERE sender=?) AS sent`,ownerUid,ownerUid).first()};
    }
    // Paid support from either edition is shared in the same broadcast.
    // Owner-granted Pi moral / phone trial gifts still animate and debit their
    // own balance, but never contribute to this real support metric.
    if(input.sessionTotal===true){
      const row=await q('SELECT COALESCE(SUM(cost),0) AS total FROM room_real_support WHERE room=?',room).first();
      result.sessionTotal=row.total;
    }
    if(input.sessionSupporters===true){
      if(input.after!==undefined&&(typeof input.after!=='string'||input.after.length>128))return json({error:'طلب غير صالح'},400);
      result.sessionSupporters=await roomSessionSupporters(q,room,input.after);
      if(result.sessionTotal===undefined)result.sessionTotal=(await q('SELECT COALESCE(SUM(cost),0) AS total FROM room_real_support WHERE room=?',room).first()).total;
    }
    if(input.supporters===true){
      if(input.after!==undefined&&(typeof input.after!=='string'||input.after.length>128))return json({error:'طلب غير صالح'},400);
      result.supporters=await roomSupporters(q,await rootFor(q,room),input.after);
    }
    return json(result);
  }
  if(op==='giftRecipient'){
    if(typeof input.recipient!=='string')return json({error:'اختر مستلمًا للهدية'},400);
    const target=await q(`SELECT m.uid,m.name,COALESCE(NULLIF(a.avatar,''),p.avatar) AS avatar
      FROM room_member m LEFT JOIN gift_avatar a ON a.uid=m.uid LEFT JOIN short_profile p ON p.uid=m.uid
      WHERE m.room=? AND m.uid=? AND m.banned=0 AND m.seen>=?`,room,input.recipient,cutoff).first();
    if(!target||(target.uid===user&&!host))return json({error:'المستلم غير متاح'},409);
    const balance=await q('SELECT '+balanceSql+' AS diamonds',user,user).first();
    return json({recipient:target,senderDiamonds:balance.diamonds,...(!sameGiftEdition(user,target.uid)?{giftAllowed:false}: {})});
  }
  if(host&&(op==='join'||(op==='poll'&&now-member.seen>=20)))await q('INSERT OR REPLACE INTO room_host VALUES(?,?)',room,user).run();
  if(host&&type==='audio'&&op==='join'){
    await env.PI_GIFTS_DB.batch([
      q('INSERT OR IGNORE INTO audio_host_theme(uid,theme,image) SELECT ?,theme,image FROM room_theme WHERE room=?',user,room),
      q('INSERT OR IGNORE INTO audio_host_theme(uid,theme,image) SELECT ?,t.theme,t.image FROM room_theme t JOIN room_host h ON h.room=t.room WHERE h.uid=? ORDER BY t.rowid DESC LIMIT 1',user,user),
      q('INSERT OR REPLACE INTO room_theme(room,theme,image) SELECT ?,theme,image FROM audio_host_theme WHERE uid=?',room,user)
    ]);
  }
  if(op==='slot'){
    const slot=input.slot;
    if(!moderator||type!=='audio'||!Number.isInteger(slot)||slot<0||slot>8||typeof input.locked!=='boolean')return json({error:'طلب غير صالح'},403);
    if(input.locked){
      const stored=slot===0?MAIN_MIC:slot;
      const protectHost=!host&&!appStaff;
      const [locked,removed]=await env.PI_GIFTS_DB.batch([
        q(`INSERT INTO room_lock(room,slot) SELECT ?,? WHERE NOT EXISTS
          (SELECT 1 FROM room_member WHERE room=? AND banned=0 AND seen>=?
            AND (seat=? OR (?=0 AND uid=? AND seat=0)) AND ((? AND uid=?) OR ${protectedMember}))
          ON CONFLICT(room,slot) DO UPDATE SET slot=excluded.slot RETURNING slot`,
          room,slot,room,cutoff,stored,slot,ownerUid,Number(protectHost),ownerUid,appOwner),
        q(`UPDATE room_member SET seat=CASE WHEN uid=? THEN -1 ELSE 0 END,waiting=0
          WHERE room=? AND (seat=? OR (?=0 AND uid=? AND seat=0)) AND (uid<>? OR ?=0)
          AND EXISTS(SELECT 1 FROM room_lock WHERE room=? AND slot=?) AND NOT ${protectedMember} RETURNING uid`,
          ownerUid,room,stored,slot,ownerUid,ownerUid,Number(protectHost),room,slot,appOwner)
      ]);
      if(!locked.results.length)return json({error:'الميكروفون مشغول بمشارك محمي.'},403);
      for(const occupant of removed.results)await removeOther(occupant.uid);
    }else await q('DELETE FROM room_lock WHERE room=? AND slot=?',room,slot).run();
  }
  if(op==='move'){
    const slot=input.slot;
    if(type!=='audio'||!Number.isInteger(slot)||slot<0||slot>8)return json({error:'المقعد غير صالح'},400);
    const stored=slot===0?MAIN_MIC:slot;
    // Claim and release in one UPDATE, including lock and occupancy checks at write time.
    const moved=await q(`UPDATE room_member SET seat=?,waiting=0 WHERE room=? AND uid=? AND visit=? AND seen>=? AND banned=0
      AND NOT EXISTS(SELECT 1 FROM room_lock WHERE room=? AND slot=?)
      AND (? OR (NOT EXISTS(SELECT 1 FROM room_policy WHERE room=? AND locked=1) AND NOT EXISTS(SELECT 1 FROM room_mic_mode f WHERE f.room=room_member.room AND f.free=0)))
      AND NOT EXISTS(SELECT 1 FROM room_member WHERE room=? AND uid<>? AND banned=0 AND seen>=?
        AND (seat=? OR (?=0 AND uid=? AND seat=0)))`,
      stored,room,user,visit,cutoff,room,slot,Number(moderator),room,room,user,cutoff,stored,slot,ownerUid).run();
    if(!moved.meta.changes)return json({error:'المايك مشغول أو مقفل'},409);
  }
  if(op==='stepDown'){
    if(type!=='audio'&&(host||type!=='video'))return json({error:'المقعد غير صالح'},400);
    const released=await q(`UPDATE room_member SET seat=?,waiting=0 WHERE room=? AND uid=? AND visit=?
      AND (seat>0 OR (? AND seat=0))`,host?-1:0,room,user,visit,Number(host)).run();
    if(released.meta.changes)await disconnect(user);
  }
  if(op==='roomMusic'){
    if(!mobile||!host||!['audio','video'].includes(type))return json({error:'للمضيف فقط'},403);
    if(input.id===null)await q('DELETE FROM room_music WHERE room=?',room).run();
    else{
      if(!await validMusic(q,input.id,user))return json({error:'المقطع الصوتي غير متاح'},400);
      await q('INSERT OR REPLACE INTO room_music VALUES(?,?,?)',room,input.id,now).run();
    }
  }
  if(op==='settings'){
    if(!moderator)return json({error:'للمضيف فقط'},403);
    if(input.shield!==undefined){
      if(typeof input.shield!=='boolean')return json({error:'طلب غير صالح'},400);
      if(input.shield)await q('INSERT OR IGNORE INTO room_shield(room) VALUES(?)',room).run();
      else await q('DELETE FROM room_shield WHERE room=?',room).run();
    }
    if(input.micFree!==undefined){
      if(type!=='audio'||typeof input.micFree!=='boolean')return json({error:'طلب غير صالح'},400);
      await q('INSERT INTO room_mic_mode VALUES(?,?) ON CONFLICT(room) DO UPDATE SET free=excluded.free',room,Number(input.micFree)).run();
    }
    if(input.words!==undefined){
      if(!Array.isArray(input.words)||input.words.length>20||input.words.some(w=>typeof w!=='string'||w.length>40))return json({error:'أدخل حتى ٢٠ كلمة، بحد ٤٠ حرفًا للكلمة'},400);
      const words=[...new Set(input.words.map(w=>w.normalize('NFKC').trim().toLowerCase()).filter(Boolean))];
      await q('INSERT INTO room_chat_filter VALUES(?,?) ON CONFLICT(room) DO UPDATE SET words=excluded.words',room,JSON.stringify(words)).run();
    }
    if(input.slow!==undefined){
      if(![0,5,15,30].includes(input.slow))return json({error:'مهلة غير صالحة'},400);
      await q('INSERT INTO room_chat_config(room,slow) VALUES(?,?) ON CONFLICT(room) DO UPDATE SET slow=excluded.slow',room,input.slow).run();
    }
    if(input.theme!==undefined){
      const builtins=['default','palace','aurora','dunes'];
      const photo=input.theme==='upload'&&typeof input.image==='string'&&input.image.length<=620000&&/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(input.image);
      if(!builtins.includes(input.theme)&&!photo)return json({error:'صورة غير صالحة'},400);
      const theme=photo?crypto.randomUUID():input.theme;
      const image=photo?input.image:null;
      const writes=[q('INSERT OR REPLACE INTO room_theme(room,theme,image) VALUES(?,?,?)',room,theme,image)];
      if(host&&type==='audio')writes.push(q('INSERT OR REPLACE INTO audio_host_theme(uid,theme,image) VALUES(?,?,?)',user,theme,image));
      await env.PI_GIFTS_DB.batch(writes);
    }
    if(input.pin!==undefined){
      if(input.pin!==''&&!/^\d{4}$/.test(input.pin))return json({error:'أدخل أربعة أرقام'},400);
      await q('INSERT INTO room_policy(room,pin) VALUES(?,?) ON CONFLICT(room) DO UPDATE SET pin=excluded.pin',room,input.pin?await pinHash(env.LIVEKIT_API_SECRET,await rootFor(q,room),input.pin):'').run();
    }
    if(typeof input.locked==='boolean'){
      const save=q('INSERT INTO room_policy(room,locked) VALUES(?,?) ON CONFLICT(room) DO UPDATE SET locked=excluded.locked',room,Number(input.locked));
      if(type==='audio'&&input.locked){
        // Release occupied guest microphones only on the transition to locked.
        // Host-approved speakers may still join while the room is locked.
        const [removed]=await env.PI_GIFTS_DB.batch([
          q(`UPDATE room_member SET seat=0,waiting=0,muted=0 WHERE room=? AND uid<>? AND seat>0
            AND NOT EXISTS(SELECT 1 FROM room_policy WHERE room=? AND locked=1) AND NOT ${protectedMember} RETURNING uid`,room,ownerUid,room,appOwner),
          save
        ]);
        await Promise.all(removed.results.map(person=>removeOther(person.uid)));
      }else await save.run();
    }
  }
  const capacity=type==='audio'?8:1;
  const pkGuestGuard=type==='video'?` AND NOT EXISTS(
    SELECT 1 FROM pk_challenge WHERE state='active' AND expires>?
      AND (fromRoom=room_member.room OR toRoom=room_member.room))`:'';
  const pkGuestArgs=pkGuestGuard?[now]:[];
  const claim=(uid,condition,slot=null)=>q(`WITH RECURSIVE slots(n) AS (SELECT 1 UNION ALL SELECT n+1 FROM slots WHERE n<?),
    available AS (SELECT MIN(n) AS n FROM slots WHERE (? IS NULL OR n=?) AND NOT EXISTS(SELECT 1 FROM room_lock WHERE room=? AND slot=n)
    AND NOT EXISTS(SELECT 1 FROM room_member WHERE room=? AND seat=n AND seen>=?))
    UPDATE room_member SET seat=(SELECT n FROM available),waiting=0 WHERE room=? AND uid=? AND banned=0 AND seen>=? AND seat=0 AND (SELECT n FROM available) IS NOT NULL AND `+condition+pkGuestGuard,capacity,slot,slot,room,room,cutoff,room,uid,cutoff,...pkGuestArgs);
  if(op==='request'&&!host){
    const slot=input.slot;
    const call=input.callMode===undefined?null:callWaiting(input.callMode);
    if(input.callMode!==undefined&&(type!=='video'||!call||slot!==undefined))return json({error:'طلب غير صالح'},400);
    if(call&&await q('SELECT 1 FROM room_member WHERE room=? AND uid<>? AND seat>0 AND banned=0 AND seen>=?',room,user,cutoff).first())return json({error:'مقعد الضيف مشغول'},409);
    if(slot!==undefined&&(type!=='audio'||!Number.isInteger(slot)||slot<0||slot>capacity))return json({error:'المقعد غير صالح'},400);
    if(slot!==undefined&&slot>0&&!input.permissionOnly)await claim(user,'NOT EXISTS(SELECT 1 FROM room_policy p WHERE p.room=room_member.room AND locked=1) AND NOT EXISTS(SELECT 1 FROM room_mic_mode f WHERE f.room=room_member.room AND f.free=0)',slot).run();
    const queued=await q('UPDATE room_member SET waiting=? WHERE room=? AND uid=? AND seat=0'+pkGuestGuard,
      call??(input.permissionOnly===true&&slot!==undefined?slot+2:1),room,user,...pkGuestArgs).run();
    if(pkGuestGuard&&!queued.meta.changes&&member.seat===0)return json({error:'طلبات الجيست غير متاحة أثناء PK'},409);
  }
  if(op==='cancel')await q('UPDATE room_member SET waiting=0 WHERE room=? AND uid=?',room,user).run();
  if(['videoGuestControl','videoGuestEnd','videoCommentMute'].includes(op)){
    if(type!=='video'||!moderator||(mobile&&op!=='videoCommentMute'&&!host))return json({error:'غير مصرح'},403);
    const uid=input.uid;
    if(typeof uid!=='string'||!uid||uid.length>128||uid===user||uid===ownerUid)return json({error:'طلب غير صالح'},400);
    const seated=op!=='videoCommentMute';
    if(op==='videoGuestEnd'){
      const changed=await q(`UPDATE room_member SET seat=0,waiting=0,muted=0
        WHERE room=? AND uid=? AND seat>0 AND banned=0 AND seen>=? AND NOT ${protectedMember}`,room,uid,cutoff,appOwner).run();
      if(!changed.meta.changes)return await roomRemovalProtected(q,uid,appOwner)
        ?json({error:protectedRoomParticipant},403):json({error:'المشارك غير متاح'},404);
      await refreshVideoPermissions(uid);
    }else{
      const column=op==='videoCommentMute'?'comments':({camera:'camera',mic:'mic'})[input.source];
      if(!['camera','mic','comments'].includes(column)||typeof input.locked!=='boolean')return json({error:'طلب غير صالح'},400);
      const appOwnerGuest=await isAppOwner(q,uid,appOwner);
      if(appOwnerGuest&&!(mobile&&seated))return json({error:'لا يمكن تقييد حساب مالك التطبيق'},403);
      // A seated Android guest can be moderated by the room host. Keep these media locks
      // separate from legacy restrictions that do not apply to an app owner.
      const table=appOwnerGuest?'room_video_host_media':'room_video_limits';
      const changed=await q(`INSERT INTO ${table}(room,uid,${column})
        SELECT room,uid,? FROM room_member WHERE room=? AND uid=? AND banned=0 AND seen>=? AND (?=0 OR seat>0)
        AND ${appOwnerGuest?'':'NOT '}${ownerMember}
        ON CONFLICT(room,uid) DO UPDATE SET ${column}=excluded.${column}`,Number(input.locked),room,uid,cutoff,Number(seated),appOwner).run();
      if(!changed.meta.changes)return json({error:'المشارك غير متاح'},404);
      if(seated){
        try{await refreshVideoPermissions(uid);}
        catch(error){
          console.warn('Could not synchronize guest media permissions',error.message);
          return json({error:'تعذّر تطبيق التحكم بوسائط الضيف. حاول مجددًا.'},502);
        }
      }
    }
  }
  if(['approve','reject','demote','ban','eject','kick','mute','unmute'].includes(op)){
    if(!moderator||typeof input.uid!=='string'||input.uid===user||
      (input.uid===ownerUid&&(!appStaff||!['demote','mute','unmute','eject','kick'].includes(op))))return json({error:'للـمضيف فقط'},403);
    const uid=input.uid;
    if(op==='approve'){
      const pending=await q('SELECT waiting FROM room_member WHERE room=? AND uid=?',room,uid).first();
      const slot=input.slot??(type==='audio'&&pending?.waiting>=2?pending.waiting-2:undefined);
      if(slot!==undefined&&(type!=='audio'||!Number.isInteger(slot)||slot<0||slot>8))return json({error:'المقعد غير صالح'},400);
      const requested=slot===0
        ?q(`UPDATE room_member SET seat=9,waiting=0 WHERE room=? AND uid=? AND seat=0 AND banned=0 AND waiting>0 AND seen>=?
            AND NOT EXISTS(SELECT 1 FROM room_lock WHERE room=? AND slot=0)
            AND NOT EXISTS(SELECT 1 FROM room_member WHERE room=? AND banned=0 AND seen>=? AND (seat=9 OR (uid=? AND seat=0)))`,
            room,uid,cutoff,room,room,cutoff,ownerUid)
        :claim(uid,'waiting>0',slot);
      if(!(await requested.run()).meta.changes)return json({error:'المقعد ممتلئ أو انتهى الطلب'},409);
    }else{
      const update={reject:'waiting=0',demote:uid===ownerUid?'seat=-1,waiting=0,muted=0':'seat=0,waiting=0,muted=0',kick:uid===ownerUid?"seat=-1,waiting=0,seen=0,visit=''":'seat=0,waiting=0,banned=1',ban:'seat=0,waiting=0,banned=1',eject:"seat=0,waiting=0,seen=0,visit=''",mute:'muted=1',unmute:'muted=0'}[op];
      const removes=['ban','eject','kick','mute','demote'].includes(op);
      // Only an authenticated app founder may remove a protected supervisor from
      // a voice room. Other app owners remain protected; no ban or mute exception.
      const founderRemoval=type==='audio'&&appOwnerAccess&&['demote','eject'].includes(op);
      const removalGuard=founderRemoval?ownerMember:protectedMember;
      const changed=await q(`UPDATE room_member SET ${update} WHERE room=? AND uid=? AND banned=0
        ${removes?'AND NOT '+removalGuard:''}
        ${founderRemoval?`AND seen>=? AND EXISTS(SELECT 1 FROM room_member actor WHERE actor.room=room_member.room AND actor.uid=? AND actor.visit=? AND actor.banned=0 AND actor.seen>=? AND ${appOwnerSql('actor.uid')})`:''}`,
        room,uid,...(removes?[appOwner]:[]),...(founderRemoval?[cutoff,user,visit,cutoff,appOwner]:[])).run();
      if(!changed.meta.changes&&removes&&await roomRemovalProtected(q,uid,appOwner))return json({error:protectedRoomParticipant},403);
      if(!changed.meta.changes&&!(op==='ban'&&await q('SELECT 1 FROM room_member WHERE room=? AND uid=? AND banned=1',room,uid).first()))return json({error:'المشارك غير متاح'},404);
      if(removes){
        if(founderRemoval){
          // Recheck owner roles before disconnecting; disconnect callback is bound
          // to the authenticated request's current LiveKit room.
          if(await isAppOwner(q,user,appOwner)&&!await isAppOwner(q,uid,appOwner))await disconnect(uid);
        }else await removeOther(uid);
      }
    }
  }
  if(op==='leave'){
    await q('DELETE FROM room_member WHERE room=? AND uid=? AND visit=? AND banned=0',room,user,visit).run();
    return json({ok:true});
  }
  const moralEnabled=!mobile&&env.PI_GIFTS_NETWORK==='mainnet';
  const readInteractiveBalance=()=>appStaff?moralSupportBalance(q,user,env.CLIPI_OWNER_UID):interactiveBalance(q,user);
  if(op==='paidGift'||op==='moralGift'||op==='phoneTrialGift'){
    const {gift,cost,nonce,quantity=1}=input;
    const giftCost=await giftUnitCost(q,gift,mobile);
    const recipient=input.recipient??ownerUid;
    if(giftCost===undefined)return json({error:'هذه الهدية لم تعد متاحة للإرسال'},400);
    if(typeof recipient!=='string'||!recipient||(recipient===user&&!host)||!giftQuantities.includes(quantity)||giftCost*quantity!==cost||!Number.isSafeInteger(cost)||typeof nonce!=='string'||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(nonce))return json({error:'Invalid support gift'},400);
    if(!sameGiftEdition(user,recipient))return json({error:crossEditionGiftError,code:'GIFT_EDITION_MISMATCH'},403);
    if(op==='phoneTrialGift'){
      if(!trialGifts)return json({error:'خيار غير متاح'},403);
      const sent=await phoneTrialGift(q,{user,nonce,room,recipient,gift,cost,ownerUid:official?null:ownerUid??'',cutoff,allowPkSelf:host&&type==='video',allowHostSelf:host&&input.quickGifts===true});
      if(!sent)return json({error:'الألماس التجريبي غير كافٍ أو المستلم غير متاح.'},409);
      if(notifyGift&&waitUntil)waitUntil((async()=>{
        const event=await q(`SELECT ${trialGiftEvent} FROM phone_trial_gift g WHERE g.sender=? AND g.nonce=?`,user,nonce).first();
        if(event)await notifyGift({...giftEventWithQuantity(event,mobile),trial:true});
      })().catch(()=>{}));
      return json({senderDiamonds:sent.diamonds,receipt:{nonce,recipient,gift,diamonds:cost,trial:true}});
    }
    // The permanent help room has no host account to check for presence.
    const requiredGiftHost=official?null:ownerUid??'';
    if(op==='moralGift'){
      if(!moralEnabled)return json({error:'خيار غير متاح'},403);
      if(await readInteractiveBalance()===null)return json({error:'الرصيد التفاعلي غير كافٍ'},403);
      const sent=await sendMoralGift(q,{uid:user,nonce,room,recipient,gift,cost,host:requiredGiftHost,cutoff});
      if(!sent)return json({error:'الرصيد غير كافٍ أو المستلم غادر الغرفة'},409);
      return json({moralBalance:sent.balance,receipt:{nonce,recipient,gift,diamonds:cost,moral:true}});
    }
    if(trialGifts&&recipient===user)return json({error:'الدعم الذاتي متاح بالألماس التجريبي في التحدي فقط.'},403);
    // Both writes use the same eligibility check and commit with a single gift receipt.
    const availability=managedGiftEligibility(gift,mobile,giftCost);
    const eligible=`(${balanceSql})>=? AND ${availability.sql}
      AND EXISTS(SELECT 1 FROM room_member WHERE room=? AND uid=? AND banned=0 AND seen>=?)
      AND (? IS NULL OR EXISTS(SELECT 1 FROM room_member WHERE room=? AND uid=? AND banned=0 AND seen>=?))`;
    const eligibilityArgs=[user,user,cost,...availability.args,room,recipient,cutoff,requiredGiftHost,room,requiredGiftHost,cutoff];
    const debit=q(`INSERT INTO paid_room_gift(sender,nonce,room,host,gift,cost,hostUnits,wallet_scope) SELECT ?,?,?,?,?,?,0,?
      WHERE ${eligible} ON CONFLICT(sender,nonce) DO NOTHING`,
      user,nonce,room,recipient,gift,cost,walletScope(mobile),...eligibilityArgs);
    if(mobile){
      const allocation=phoneGiftEarning(q,{sender:user,nonce,host:recipient,cost},eligible,eligibilityArgs);
      await env.PI_GIFTS_DB.batch([allocation,debit]);
    }else await debit.run();
    const sent=await q(`SELECT room,host,gift,cost,nonce,${balanceSql} AS senderDiamonds FROM paid_room_gift g WHERE sender=? AND nonce=? AND (${giftWalletScope})=?`,user,user,user,nonce,walletScope(mobile)).first();
    if(sent?.gift!==gift||sent.cost!==cost||sent.room!==room||sent.host!==recipient)return json({error:'Purchased diamonds insufficient or host offline'},409);
    if(notifyGift&&waitUntil)waitUntil((async()=>{
      const event=await q(`SELECT ${paidGiftEvent(mobile)} FROM paid_room_gift g WHERE g.sender=? AND g.nonce=?`,user,nonce).first();
      if(event)await notifyGift({...giftEventWithQuantity(event,mobile),scope:walletScope(mobile)});
    })().catch(()=>{}));
    return json({senderDiamonds:sent.senderDiamonds,receipt:{nonce:sent.nonce,recipient:sent.host,gift:sent.gift,diamonds:sent.cost}});
  }
  if(op==='supportGift'||op==='catalogGift')return json({error:'حدّث كليبي لإرسال الهدية من الماس المشترى'},409);
  if(op==='message'){
    if(await hasLimit(q,user,'limitComment',appOwner))return json({error:limitedComment},403);
    if(type==='video'&&(await limitsFor(user))?.comments)return json({error:'المضيف أوقف تعليقاتك في هذا البث'},403);
    const stickerId=input.stickerId??null;
    if(input.stickerId!==undefined&&!validSticker(input.stickerId))return json({error:'طلب غير صالح'},400);
    if(stickerId&&!validPhotoAccount(user,photoScope(mobile)))return json({error:'غير مصرح'},403);
    const text=stickerText(typeof input.text==='string'?input.text.trim():'',stickerId);
    const hasPhoto=input.photo!==undefined;
    if((!text&&!hasPhoto)||text.length>500)return json({error:'تعليق غير صالح'},400);
    const filter=await q('SELECT (SELECT words FROM room_chat_filter WHERE room=?) AS words, EXISTS(SELECT 1 FROM room_shield WHERE room=?) AS shield',room,room).first();
    const normalized=text.normalize('NFKC').toLowerCase();
    const words=JSON.parse(filter?.words||'[]');
    if(filter?.shield)words.push('كلمة السر الخاصة بك','send your password','أرسل رمز التحقق','send your verification code');
    if(!host&&words.some(word=>normalized.includes(word)))return json({error:'تتضمن الرسالة عبارة محظورة في هذه الغرفة'},422);
    let stored=null;
    const scope=photoScope(mobile),ms=Date.now();
    if(hasPhoto){
      if(!validPhotoAccount(user,scope))return json({error:'غير مصرح'},403);
      const photo=parseChatPhoto(input.photo);
      if(!photo)return json({error:photoInputError},400);
      if(!env.CLIP_MEDIA)return json({error:photoUnavailable},503);
      if(!await photoQuotaAvailable(q,user,scope,photo.bytes.length,ms))return json({error:photoQuotaError},429);
      stored=await storeChatPhoto(env,photo);
    }
    const token=crypto.randomUUID(),photoId=stored?.id??null;
    const accepted='EXISTS(SELECT 1 FROM room_chat_clock WHERE room=? AND uid=? AND token=?)';
    let linked=false,parts=[];
    try{
      if(stored)parts.push(reservePhoto(q,{...stored,owner:user,scope,kind:'room',now:ms}));
      parts.push(
        q(`INSERT INTO room_chat_clock(room,uid,stamp,token) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM room_member WHERE room=? AND uid=? AND visit=? AND banned=0 AND seen>=?)
          AND (?=0 OR NOT EXISTS(SELECT 1 FROM room_video_limits WHERE room=? AND uid=? AND comments=1 AND NOT ${ownerVideo}))
          AND (? IS NULL OR EXISTS(SELECT 1 FROM chat_photo WHERE id=?))
          ON CONFLICT(room,uid) DO UPDATE SET stamp=excluded.stamp,token=excluded.token
          WHERE ? OR excluded.stamp-room_chat_clock.stamp>=MAX(COALESCE((SELECT slow FROM room_chat_config WHERE room=?),0),10*EXISTS(SELECT 1 FROM room_shield WHERE room=?))
          RETURNING stamp`,room,user,now,token,room,user,visit,cutoff,Number(type==='video'),room,user,appOwner,photoId,photoId,Number(moderator),room,room),
        q('INSERT INTO room_chat(room,uid,name,text,photoId,stickerId) SELECT ?,?,?,?,?,? WHERE '+accepted,room,user,member.name,text,photoId,stickerId,room,user,token),
        q('INSERT INTO room_chat_activity(room,revision) SELECT ?,1 WHERE '+accepted+
          ' ON CONFLICT(room) DO UPDATE SET revision=revision+1',room,room,user,token));
      if(stored)parts.push(q('DELETE FROM chat_photo WHERE id=? AND NOT EXISTS(SELECT 1 FROM room_chat WHERE photoId=?)',photoId,photoId));
      const results=await env.PI_GIFTS_DB.batch(parts);
      const clockResult=results[stored?1:0];
      if(!clockResult.results.length)return json({error:stored&&!results[0].meta?.changes?photoQuotaError:'الوضع البطيء مفعّل. انتظر قبل إرسال رسالة أخرى.'},429);
      linked=true;
    }finally{
      if(stored&&!linked){const attached=await q('SELECT 1 FROM room_chat WHERE photoId=?',photoId).first();
        if(!attached)await deleteChatPhoto(env,photoId).catch(()=>{});}
    }
  }
  if(op==='pinMessage'){
    if(!moderator)return json({error:'للمضيف فقط'},403);
    if(!host&&!appStaff){
      const message=await q('SELECT uid FROM room_chat WHERE room=? AND id=COALESCE(?,(SELECT pin FROM room_chat_config WHERE room=?))',room,input.id,room).first();
      if(message?.uid===ownerUid)return json({error:'غير مسموح'},403);
    }
    if(input.id===null)await q('UPDATE room_chat_config SET pin=NULL WHERE room=?',room).run();
    else{
      if(!Number.isSafeInteger(input.id))return json({error:'رسالة غير صالحة'},400);
      const result=await q(`INSERT INTO room_chat_config(room,pin) SELECT room,id FROM room_chat WHERE room=? AND id=?
        ON CONFLICT(room) DO UPDATE SET pin=excluded.pin`,room,input.id).run();
      if(!result.meta.changes)return json({error:'الرسالة غير متاحة'},404);
    }
  }
  if(op==='deleteMessage'){
    const allowed=`(uid=? OR (?=1 AND (uid<>? OR ?=1) AND NOT ${appOwnerSql('room_chat.uid')}))`;
    const args=[user,Number(moderator),ownerUid,Number(appStaff),appOwner];
    const [,deleted]=await env.PI_GIFTS_DB.batch([
      q(`UPDATE room_chat_config SET pin=NULL WHERE room=? AND pin=? AND EXISTS(SELECT 1 FROM room_chat WHERE room=? AND id=? AND ${allowed})`,room,input.id,room,input.id,...args),
      q(`DELETE FROM room_chat WHERE room=? AND id=? AND ${allowed} RETURNING id,photoId`,room,input.id,...args)
    ]);
    if(!deleted.results.length&&await q('SELECT 1 FROM room_chat WHERE room=? AND id=?',room,input.id).first())return json({error:'غير مسموح'},403);
    if(deleted.results[0]?.photoId){
      const id=deleted.results[0].photoId;
      await q('UPDATE chat_photo SET deleted=1 WHERE id=?',id).run();
      await deleteChatPhoto(env,id).catch(()=>{});
    }
  }
  if(member&&now-member.seen>=20)await q('UPDATE room_member SET seen=? WHERE room=? AND uid=? AND visit=?',now,room,user,visit).run();
  const [people,settings,history,pinned,events,wallet,theme,locks,challenge,micFrames,moralBalance,moralEvents,paidWallet,paidEvents]=await Promise.all([
    q(`SELECT m.uid,m.name,m.frame,CASE WHEN m.ride IN (5,7) THEN 0 ELSE m.ride END AS ride,m.seat,m.waiting,m.muted,m.joined,e.token AS entranceId,r.sku AS ribbon,CASE WHEN r.sku IS NOT NULL THEN (SELECT avatar FROM short_profile WHERE uid=m.uid) END AS ribbonAvatar,COALESCE(h.camera,v.camera,0) AS videoCameraLocked,COALESCE(h.mic,v.mic,0) AS videoMicLocked,COALESCE(v.comments,0) AS videoCommentsLocked,
      ${roomRemovalProtectedSql('m.uid')} AS removalProtected,CASE WHEN ?=1 AND NOT ${appOwnerSql('m.uid')} THEN 1 ELSE 0 END AS founderRoomRemovalAllowed FROM room_member m LEFT JOIN room_video_limits v ON v.room=m.room AND v.uid=m.uid AND NOT ${appOwnerSql('m.uid')} LEFT JOIN room_video_host_media h ON h.room=m.room AND h.uid=m.uid LEFT JOIN room_entrance_id e ON e.room=m.room AND e.uid=m.uid LEFT JOIN room_entry_ribbon r ON r.room=m.room AND r.uid=m.uid WHERE m.room=? AND m.banned=0 AND m.seen>=? ORDER BY m.joined,m.uid`,appOwner,Number(type==='audio'&&appOwnerAccess),appOwner,appOwner,room,cutoff).all(),
    q(`SELECT COALESCE((SELECT free FROM room_mic_mode WHERE room=r.room),1) AS micFree,p.locked,length(p.pin)>0 AS protected,COALESCE(a.revision,0) AS chatRevision,MAX(COALESCE(c.slow,0),10*EXISTS(SELECT 1 FROM room_shield WHERE room=r.room)) AS slow,EXISTS(SELECT 1 FROM room_shield WHERE room=r.room) AS shield,f.words
      FROM (SELECT ? AS room) r LEFT JOIN room_policy p ON p.room=r.room
      LEFT JOIN room_chat_activity a ON a.room=r.room LEFT JOIN room_chat_config c ON c.room=r.room LEFT JOIN room_chat_filter f ON f.room=r.room`,room).first(),
    q(`SELECT id,uid AS userUid,name AS userName,text,photoId,stickerId FROM room_chat m WHERE room=? AND (photoId IS NULL OR EXISTS(SELECT 1 FROM chat_photo p WHERE p.id=m.photoId AND p.scope=? AND p.deleted=0)) ORDER BY id DESC LIMIT 100`,room,photoScope(mobile)).all(),
    q(`SELECT m.id,m.uid AS userUid,m.name AS userName,m.text,m.photoId,m.stickerId FROM room_chat_config c JOIN room_chat m ON m.id=c.pin AND m.room=c.room WHERE c.room=? AND (m.photoId IS NULL OR EXISTS(SELECT 1 FROM chat_photo p WHERE p.id=m.photoId AND p.scope=? AND p.deleted=0))`,room,photoScope(mobile)).first(),
    trialGifts?q(`SELECT ${trialGiftEvent} FROM phone_trial_gift g WHERE g.room=? ORDER BY g.rowid DESC LIMIT 80`,room).all()
      :q(`SELECT ${paidGiftEvent(mobile)} FROM paid_room_gift g WHERE g.room=? AND (${giftWalletScope})=? ORDER BY g.rowid DESC LIMIT 80`,room,walletScope(mobile)).all(),
    trialGifts?q('SELECT '+phoneTrialBalance+' AS diamonds',user,user,user).first():q('SELECT '+balanceSql+' AS diamonds',user,user).first(),
    q('SELECT theme FROM room_theme WHERE room=?',room).first(),
    q('SELECT slot FROM room_lock WHERE room=?',room).all(),
    type==='video'&&op!=='join'?pkSnapshot(q,room,now,host?user:null):null,
    (type==='audio'||(mobile&&type==='video'))?premiumMicFrames(q,room,ownerUid,cutoff,env.CLIPI_OWNER_UID,!mobile&&env.PI_GIFTS_NETWORK==='mainnet'):null,
    moralEnabled?readInteractiveBalance():null,
    moralEnabled?q(`SELECT ${moralGiftEvent} FROM moral_support_activity g WHERE g.room=? ORDER BY g.rowid DESC LIMIT 80`,room).all():null,
    dualGifts?q('SELECT '+balanceSql+' AS diamonds',user,user).first():null,
    dualGifts?q(`SELECT ${paidGiftEvent(mobile)} FROM paid_room_gift g WHERE g.room=? AND (${giftWalletScope})=? ORDER BY rowid DESC LIMIT 80`,room,walletScope(mobile)).all():null
  ]);
  if(type==='video'){
    for(const person of people.results){
      const mode=pendingCallMode(person.waiting);
      if(mode){person.callMode=mode;person.waiting=1}
    }
  }
  if(micFrames)for(const person of people.results){
    const frame=micFrames.get(person.uid);
    if(frame)person.premiumFrame=frame;
  }
  if(env.PI_GIFTS_NETWORK==='mainnet'&&people.results.length){
    const looks=await ownerCosmeticLooks(q,people.results.map(person=>person.uid),walletScope(mobile),env.CLIPI_OWNER_UID);
    for(const person of people.results){
      const existing=looks.get(person.uid);
      if(existing?.managedFrame)person.managedFrame=existing.managedFrame;
    }
    const opposite=people.results.filter(person=>person.uid.startsWith('pi:')===mobile).map(person=>person.uid);
    const other=await ownerCosmeticLooks(q,opposite,mobile?'pi':'phone',appOwner);
    for(const person of people.results){
      const appearance=(person.uid.startsWith('pi:')===mobile?other:looks).get(person.uid);
      if(appearance?.managedEntrance)person.managedEntrance=appearance.managedEntrance;
    }
  }
  const me=people.results.find(person=>person.uid===user);
  if(!me)return json({error:'انتهت جلسة الغرفة'},403);
  const publisher=mayPublish(me,host,type);
  const changedSeat=member&&['move','stepDown','request'].includes(op)&&mayPublish(member,host,type)!==publisher;
  const approvedVideoGuest=mobile&&type==='video'&&!host&&op==='poll'&&input.waitingForVideoGuest===true&&publisher;
  const media=(op==='join'||changedSeat||approvedVideoGuest)&&mediaToken?await mediaToken(publisher,!me.muted&&!me.videoMicLocked,!me.videoCameraLocked):undefined;
  const pending=challenge?.state==='pending';
  const audioTable=type==='audio'&&room!==helpRoomId?await audioSnapshot(q,room,user,ownerUid,now):null;
  const music=mobile&&['audio','video'].includes(type)?await q('SELECT id,started FROM room_music WHERE room=?',room).first():null;
  const arenaAvailable=!mobile&&room!==helpRoomId&&user.startsWith('pi:')&&ownerUid?.startsWith('pi:')&&arenaEnabled(env);
  const arena=arenaAvailable?await arenaSummary(q,room,Date.now()).catch(()=>null):null;
  return json({entranceEvents:await entrySignals(),...(arenaAvailable?{arenaEnabled:true,arena}:{}),...(appOwnerAccess&&!official?{luckTest:await readLuckGiftTest(q,user,walletScope(mobile))}:{}),music:music??null,platformSupervisor:!!roles.supervisor,audioTable,pk:pending?null:challenge,pkInvitationId:pending?challenge.id:null,pkInvitationCount:pending?challenge.count:0,shield:!!settings.shield,micFree:!!settings.micFree,roomAdmin:!!roles.roomAdmin,appStaff,...(moderator?{words:JSON.parse(settings.words||'[]')} :{}),pinned:pinned||null,slow:settings.slow,chatRevision:settings.chatRevision,lockedSlots:locks.results.map(row=>row.slot),theme:theme?.theme||'default',supportBalance:wallet.diamonds,...(trialGifts?{trialGifts:true}:{}),...(paidWallet?{paidSupportBalance:paidWallet.diamonds,paidGiftEvents:paidEvents.results.reverse().map(event=>giftEventWithQuantity(event,mobile))}:{}),...(moralBalance===null?{}:{moralBalance}),...(moralEvents?{moralGiftEvents:moralEvents.results.reverse().map(event=>giftEventWithQuantity(event,mobile))}:{}),media,people:people.results,locked:Boolean(settings?.locked),protected:Boolean(settings?.protected),giftEvents:events.results.reverse().map(event=>giftEventWithQuantity(event,mobile)),chat:history.results.reverse()});
}

