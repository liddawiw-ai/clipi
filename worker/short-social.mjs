import {profileDisplayNumber} from './pi-number-store.mjs';
import {differentAccountOwners,piLoginLinkSchema,sameAccountOwner} from './pi-account-link.mjs';
import {profilePhotoSchema} from './profile-photo.mjs';
import {validNameStyle} from '../pi-web/profile-name-style.mjs';
const reactionIds = new Set(['heart','spark','clap']);
const isJpeg = (s,limit) => typeof s==='string' && s.length<=limit && /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(s);
export const socialSchema = [
  piLoginLinkSchema,
  profilePhotoSchema,
  'CREATE TABLE IF NOT EXISTS short_friend_request(sender TEXT NOT NULL,recipient TEXT NOT NULL,accepted INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(sender,recipient),CHECK(sender<>recipient))',
  'CREATE UNIQUE INDEX IF NOT EXISTS short_friend_pair ON short_friend_request(min(sender,recipient),max(sender,recipient))',
  'CREATE INDEX IF NOT EXISTS short_friend_inbox ON short_friend_request(recipient,sender)',
  `CREATE TRIGGER IF NOT EXISTS short_friend_accept AFTER UPDATE OF accepted ON short_friend_request WHEN NEW.accepted=1 BEGIN
    INSERT OR IGNORE INTO short_follow(viewer,owner) VALUES(NEW.sender,NEW.recipient),(NEW.recipient,NEW.sender);
    DELETE FROM short_friend_request WHERE sender=NEW.sender AND recipient=NEW.recipient;
  END`,
  'CREATE TABLE IF NOT EXISTS short_name_style(uid TEXT PRIMARY KEY,color TEXT NOT NULL,fontSize INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS short_profile(uid TEXT PRIMARY KEY, name TEXT NOT NULL, avatar TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS short_follow(viewer TEXT, owner TEXT, PRIMARY KEY(viewer,owner))',
  `CREATE TRIGGER IF NOT EXISTS short_friend_resolve_on_follow AFTER INSERT ON short_follow
    WHEN EXISTS(SELECT 1 FROM short_follow WHERE viewer=NEW.owner AND owner=NEW.viewer)
    BEGIN DELETE FROM short_friend_request
      WHERE (sender=NEW.viewer AND recipient=NEW.owner) OR (sender=NEW.owner AND recipient=NEW.viewer); END`,
  `CREATE TRIGGER IF NOT EXISTS short_friend_clear_on_unfollow BEFORE DELETE ON short_follow
    WHEN EXISTS(SELECT 1 FROM short_follow WHERE viewer=OLD.owner AND owner=OLD.viewer)
    BEGIN DELETE FROM short_friend_request
      WHERE (sender=OLD.viewer AND recipient=OLD.owner) OR (sender=OLD.owner AND recipient=OLD.viewer); END`,
  'CREATE INDEX IF NOT EXISTS short_follow_by_owner ON short_follow(owner,viewer)',
  'CREATE INDEX IF NOT EXISTS short_follow_by_owner_viewer ON short_follow(owner,viewer)',
  `CREATE VIEW IF NOT EXISTS visible_short_follow AS SELECT f.* FROM short_follow f
    WHERE ${differentAccountOwners('f.viewer','f.owner')}`,
  `CREATE VIEW IF NOT EXISTS visible_short_friend_request AS SELECT r.* FROM short_friend_request r
    WHERE ${differentAccountOwners('r.sender','r.recipient')}`,
  'CREATE TABLE IF NOT EXISTS short_comment_meta(uid TEXT,nonce TEXT,clip TEXT,parent INTEGER,created INTEGER,media TEXT,PRIMARY KEY(uid,nonce))',
  'CREATE INDEX IF NOT EXISTS short_comment_parent ON short_comment_meta(clip,parent)',
  'CREATE TABLE IF NOT EXISTS short_comment_heart(comment_id INTEGER,uid TEXT,PRIMARY KEY(comment_id,uid))'
];
export async function saveShortProfile(q,uid,profile) {
  if(!profile || typeof profile.name!=='string' || !profile.name.trim())return;
  const avatar=String(profile.avatar||'');
  const displayAvatar=isJpeg(avatar,36000) || (avatar.length<=16&&!avatar.startsWith('data:')) ? avatar : '';
  await q(`INSERT INTO short_profile(uid,name,avatar) VALUES(?,?,?) ON CONFLICT(uid) DO UPDATE SET name=excluded.name,
    avatar=CASE WHEN EXISTS(SELECT 1 FROM pi_profile_photo WHERE uid=excluded.uid) THEN short_profile.avatar
      ELSE COALESCE(NULLIF(excluded.avatar,''),short_profile.avatar) END`,uid,profile.name.trim().slice(0,35),displayAvatar).run();
}
const counts = (q,clip) => q('SELECT COUNT(*) AS count FROM visible_short_comments WHERE clip=?',clip).first();
export async function authorState(q,uid,clip,owner) {
  const state=await q(`SELECT p.name,p.avatar,
    EXISTS(SELECT 1 FROM visible_short_follow WHERE viewer=? AND owner=?) AS following,
    EXISTS(SELECT 1 FROM visible_short_follow WHERE viewer=? AND owner=?) AS followsYou,
    (SELECT COUNT(*) FROM visible_short_comments WHERE clip=?) AS commentCount
    FROM (SELECT 1) LEFT JOIN short_profile p ON p.uid=?`,uid,owner,owner,uid,clip,owner).first();
  return {owner,authorName:state.name||(owner==='clipi:official'?'Clipi':'صاحب المقطع'),authorAvatar:state.avatar||'',following:!!state.following,followsYou:!!state.followsYou,friends:!!(state.following&&state.followsYou),commentCount:state.commentCount,social:!await sameAccountOwner(q,uid,owner)};
}
async function setFollowing(q,viewer,owner,following) {
  if(following)await q('INSERT OR IGNORE INTO short_follow(viewer,owner) VALUES(?,?)',viewer,owner).run();
  else await q('DELETE FROM short_follow WHERE viewer=? AND owner=?',viewer,owner).run();
}

// Hide requests already resolved by mutual follows, including rows written before these triggers.
const unresolved=`NOT (
  EXISTS(SELECT 1 FROM visible_short_follow WHERE viewer=r.sender AND owner=r.recipient)
  AND EXISTS(SELECT 1 FROM visible_short_follow WHERE viewer=r.recipient AND owner=r.sender)
)`;

// Use the same directed edges as profile totals and short-video follow actions.
export async function profilePeople(q,viewer,input,json,piNumbers=false){
  const owner=input.owner??viewer,after=input.after??'';
  if(typeof owner!=='string'||!owner||owner.length>128||typeof after!=='string'||after.length>128)
    return json({error:'طلب غير صالح'},400);
  if(await q('SELECT 1 FROM pi_account_deletion WHERE uid=?',owner).first())return json({error:'الحساب غير موجود'},404);
  if(input.kind==='requests'){
    if(owner!==viewer)return json({error:'غير مصرح'},403);
    const rows=await q(`SELECT r.sender AS uid,p.name,p.avatar FROM visible_short_friend_request r
      LEFT JOIN short_profile p ON p.uid=r.sender WHERE r.recipient=? AND r.sender>? AND NOT EXISTS(SELECT 1 FROM pi_account_deletion d WHERE d.uid=r.sender) AND ${unresolved} ORDER BY r.sender LIMIT 31`,viewer,after).all();
    const people=rows.results.slice(0,30);
    return json({people,next:rows.results.length>30?people.at(-1).uid:null});
  }
  const incoming=input.kind==='followers';
  if(!incoming&&input.kind!=='friends'&&input.kind!=='followingCount')return json({error:'طلب غير صالح'},400);
  const person=incoming?'f.viewer':'f.owner',account=incoming?'f.owner':'f.viewer';
  const mutual=input.kind==='friends'?'AND EXISTS(SELECT 1 FROM visible_short_follow r WHERE r.viewer=f.owner AND r.owner=f.viewer)':'';
  const rows=await q(`SELECT ${person} AS uid,CASE WHEN ${person}='clipi:official' THEN 'clipi' ELSE p.name END AS name,
    p.avatar,${profileDisplayNumber(person,piNumbers)} AS number FROM visible_short_follow f
    LEFT JOIN short_profile p ON p.uid=${person}
    WHERE ${account}=? AND ${person}>? AND NOT EXISTS(SELECT 1 FROM pi_account_deletion d WHERE d.uid=${person}) ${mutual} ORDER BY ${person} LIMIT 31`,owner,after).all();
  const people=rows.results.slice(0,30);
  return json({people,next:rows.results.length>people.length?people.at(-1).uid:null});
}

export async function profileSocial(q,viewer,input,json,piNumbers=false) {
  const owner=input.owner??viewer;
  if(typeof owner!=='string'||!owner||owner.length>128)return json({error:'طلب غير صالح'},400);
  if(await q('SELECT 1 FROM pi_account_deletion WHERE uid=?',owner).first())return json({error:'الحساب غير موجود'},404);
  if(input.nameStyle!==undefined){
    if(owner!==viewer||input.op!=='shortProfileSocial')return json({error:'غير مسموح'},403);
    if(!validNameStyle(input.nameStyle))return json({error:'طلب غير صالح'},400);
    await q(`INSERT INTO short_name_style(uid,color,fontSize) VALUES(?,?,?) ON CONFLICT(uid)
      DO UPDATE SET color=excluded.color,fontSize=excluded.fontSize`,viewer,input.nameStyle.color,input.nameStyle.fontSize).run();
  }
  if(input.op==='shortProfileSocial'&&owner===viewer)await saveShortProfile(q,viewer,input.profile);
  const ownProfile=await sameAccountOwner(q,viewer,owner);
  if(ownProfile&&owner!==viewer&&['shortFriend','shortProfileFollow'].includes(input.op))
    return json({error:'لا يمكنك إضافة حسابك الآخر'},400);
  if(input.op==='shortFriend'){
    if(owner===viewer||owner==='clipi:official')return json({error:'طلب غير صالح'},400);
    if(input.action==='request'){
      const target=await q('SELECT 1 WHERE EXISTS(SELECT 1 FROM public_numbers WHERE uid=?) OR EXISTS(SELECT 1 FROM short_profile WHERE uid=?)',owner,owner).first();
      if(!target)return json({error:'الحساب غير موجود'},404);
      await saveShortProfile(q,viewer,input.profile);
      if(input.followOnRequest===true)await setFollowing(q,viewer,owner,true);
      await q(`INSERT OR IGNORE INTO short_friend_request(sender,recipient) SELECT ?,? WHERE NOT
        (EXISTS(SELECT 1 FROM visible_short_follow WHERE viewer=? AND owner=?) AND EXISTS(SELECT 1 FROM visible_short_follow WHERE viewer=? AND owner=?))`,viewer,owner,viewer,owner,owner,viewer).run();
    }else if(input.action==='accept'){
      await q('UPDATE short_friend_request SET accepted=1 WHERE sender=? AND recipient=?',owner,viewer).run();
    }else if(input.action==='decline'||input.action==='cancel'){
      const outgoing=input.action==='cancel';
      await q('DELETE FROM short_friend_request WHERE sender=? AND recipient=?',outgoing?viewer:owner,outgoing?owner:viewer).run();
    }else return json({error:'طلب غير صالح'},400);
  }
  if(input.op==='shortProfileFollow'){
    if(owner===viewer||typeof input.following!=='boolean')return json({error:'اختيار متابعة غير صالح'},400);
    if(input.following){
      if(await q('SELECT 1 FROM direct_block WHERE blocked=1 AND ((uid=? AND peer=?) OR (uid=? AND peer=?))',viewer,owner,owner,viewer).first())return json({error:'غير مصرح'},403);
      const target=await q(`SELECT 1 WHERE EXISTS(SELECT 1 FROM public_numbers WHERE uid=? AND cost=0)
        OR EXISTS(SELECT 1 FROM short_profile WHERE uid=?)
        OR EXISTS(SELECT 1 FROM visible_short_clips WHERE owner=? AND object_key IS NOT NULL)`,owner,owner,owner).first();
      if(!target)return json({error:'الحساب غير موجود'},404);
    }
    await saveShortProfile(q,viewer,input.profile);
    await setFollowing(q,viewer,owner,input.following);
  }
  const displayedNumber=profileDisplayNumber('subject.uid',piNumbers);
  const state=await q(`SELECT
    (SELECT COUNT(*) FROM visible_short_follow WHERE owner=?) AS followers,
    (SELECT COUNT(*) FROM visible_short_follow WHERE viewer=?) AS followingCount,
    (SELECT COUNT(*) FROM visible_short_follow a JOIN visible_short_follow b ON b.viewer=a.owner AND b.owner=a.viewer
      WHERE a.viewer=?) AS friends,
    EXISTS(SELECT 1 FROM visible_short_follow WHERE viewer=? AND owner=?) AS following,
    ${displayedNumber} AS number, p.name AS displayName, ns.color, ns.fontSize
    FROM (SELECT ? AS uid) subject LEFT JOIN short_profile p ON p.uid=subject.uid
      LEFT JOIN short_name_style ns ON ns.uid=subject.uid`,owner,owner,owner,viewer,owner,owner).first();
  const relation=await q(`SELECT EXISTS(SELECT 1 FROM visible_short_follow WHERE viewer=? AND owner=?) AS reverse,
    EXISTS(SELECT 1 FROM visible_short_friend_request WHERE sender=? AND recipient=?) AS incoming,
    EXISTS(SELECT 1 FROM visible_short_friend_request WHERE sender=? AND recipient=?) AS outgoing`,owner,viewer,owner,viewer,viewer,owner).first();
  const pendingCount=owner===viewer?(await q(`SELECT COUNT(*) AS n FROM visible_short_friend_request r WHERE r.recipient=? AND ${unresolved}`,viewer).first()).n:undefined;
  const otherOwnProfile=ownProfile&&owner!==viewer;
  const friendship=otherOwnProfile?null:state.following&&relation.reverse?'friends':relation.incoming?'incoming':relation.outgoing?'outgoing':'none';
  return json({...state,...(otherOwnProfile?{ownProfile:true}:{}),following:!!state.following,pendingCount,followsYou:!!relation.reverse,friendship});
}
export async function socialComments(q,uid,input,json,owner) {
  const {op,clip}=input;
  if(op==='shortFollow'){
    if(typeof input.following!=='boolean'||await sameAccountOwner(q,uid,owner))return json({error:'اختيار متابعة غير صالح'},400);
    await saveShortProfile(q,uid,input.profile);
    await setFollowing(q,uid,owner,input.following);
    const followsYou=!!await q('SELECT 1 FROM visible_short_follow WHERE viewer=? AND owner=?',owner,uid).first();
    return json({following:input.following,followsYou,friends:input.following&&followsYou});
  }
  if(op==='shortCommentLike'){
    const id=Number(input.commentId);
    if(typeof input.liked!=='boolean'||!Number.isSafeInteger(id)||!await q('SELECT 1 FROM visible_short_comments WHERE clip=? AND rowid=?',clip,id).first())return json({error:'التعليق غير متاح'},404);
    if(input.liked)await q('INSERT OR IGNORE INTO short_comment_heart(comment_id,uid) SELECT rowid,? FROM visible_short_comments WHERE rowid=? AND clip=?',uid,id,clip).run();
    else await q('DELETE FROM short_comment_heart WHERE comment_id=? AND uid=? AND EXISTS(SELECT 1 FROM visible_short_comments WHERE rowid=? AND clip=?)',id,uid,id,clip).run();
    const result=await q('SELECT COUNT(*) AS likes,COALESCE(MAX(uid=?),0) AS liked,COALESCE(MAX(uid=?),0) AS creatorLiked FROM short_comment_heart WHERE comment_id=?',uid,owner,id).first();
    return json({...result,id});
  }
  const parent=input.parent==null?null:Number(input.parent);
  if(parent!==null && (!Number.isSafeInteger(parent)||!await q('SELECT 1 FROM visible_short_comments c LEFT JOIN short_comment_meta m USING(uid,nonce) WHERE c.clip=? AND c.rowid=? AND m.parent IS NULL',clip,parent).first()))return json({error:'التعليق الأصلي غير متاح'},404);
  if(op==='shortComment'){
    const body=typeof input.body==='string'?input.body.trim():'';
    const media=input.media||'';
    if((!body&&!media)||body.length>450||!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(String(input.nonce))||!(media===''||reactionIds.has(media)||isJpeg(media,85000)))return json({error:'تعذّر قبول التعليق أو المرفق'},400);
    await saveShortProfile(q,uid,input.profile);
    // Metadata is written first. A partial attempt is invisible to readers until the comment exists.
    await q('INSERT OR IGNORE INTO short_comment_meta(uid,nonce,clip,parent,created,media) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM visible_short_clips WHERE id=? AND object_key IS NOT NULL)',uid,input.nonce,clip,parent,Date.now(),media,clip).run();
    const stored=await q('SELECT clip,parent,media FROM short_comment_meta WHERE uid=? AND nonce=?',uid,input.nonce).first();
    if(!stored)return json({error:'الفيديو غير متاح'},404);
    if(stored.clip!==clip||stored.parent!==parent||stored.media!==media)return json({error:'طلب إرسال مختلف'},409);
    await q('INSERT OR IGNORE INTO short_comment(clip,uid,nonce,body) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM short_comment_meta WHERE uid=? AND nonce=? AND clip=?)',clip,uid,input.nonce,body,uid,input.nonce,clip).run();
    const existing=await q('SELECT clip,body FROM visible_short_comments WHERE uid=? AND nonce=?',uid,input.nonce).first();
    if(!existing)return json({error:'الفيديو غير متاح'},404);
    if(existing.clip!==clip||existing.body!==body)return json({error:'طلب إرسال مختلف'},409);
  }
  const before=Number(input.before)||Number.MAX_SAFE_INTEGER;
  const rows=await q(`SELECT c.rowid AS id,c.body,c.uid,p.name,p.avatar,m.created,m.media,
    (SELECT COUNT(*) FROM short_comment_heart h WHERE h.comment_id=c.rowid) AS likes,
    EXISTS(SELECT 1 FROM short_comment_heart h WHERE h.comment_id=c.rowid AND h.uid=?) AS liked,
    EXISTS(SELECT 1 FROM short_comment_heart h WHERE h.comment_id=c.rowid AND h.uid=?) AS creatorLiked,
    (SELECT COUNT(*) FROM short_comment_meta r JOIN visible_short_comments t ON t.uid=r.uid AND t.nonce=r.nonce WHERE r.clip=c.clip AND r.parent=c.rowid) AS replyCount
    FROM visible_short_comments c LEFT JOIN short_comment_meta m ON m.uid=c.uid AND m.nonce=c.nonce LEFT JOIN short_profile p ON p.uid=c.uid
    WHERE c.clip=? AND m.parent IS ? AND c.rowid<? ORDER BY c.rowid DESC LIMIT 21`,uid,owner,clip,parent,before).all();
  const comments=rows.results.slice(0,20);
  return json({comments,count:(await counts(q,clip)).count,next:rows.results.length>20?comments.at(-1).id:null,social:true});
}
