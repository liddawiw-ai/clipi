import {isAppOwner} from './app-owners.mjs';
import {googleAccess} from './pi-login.mjs';
import {walletFirestore} from './wallet-firestore.mjs';

export async function removeProfilePhoto(q, actor, input, json, env) {
  if (!await isAppOwner(q, actor, env.CLIPI_OWNER_UID)) return json({error:'غير مصرح'},403);
  const {uid,token}=input;
  if (typeof uid!=='string'||!/^[\w:-]{1,128}$/.test(uid)||
      typeof token!=='string'||!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(token))
    return json({error:'طلب غير صالح'},400);
  const findEvent=()=>q('SELECT id,action,target FROM supervisor_event WHERE actor=? AND token=?',actor,token).first();
  const previous=await findEvent();
  if (previous) return previous.action==='profilePhotoRemove'&&previous.target===uid
    ?json({removed:true}):json({error:'طلب غير صالح'},409);
  if (!await q('SELECT 1 FROM public_numbers WHERE uid=? LIMIT 1',uid).first())
    return json({error:'الحساب غير موجود'},404);

  try {
    const access=await googleAccess(env,'https://www.googleapis.com/auth/datastore');
    if (!access) throw Error('Firestore unavailable');
    const firestore=walletFirestore(env.FIREBASE_PROJECT_ID,access);
    const profile=firestore.collection('users').doc(uid);
    const [publicPhoto,roomPhoto,piPhoto]=await Promise.all([
      q('SELECT avatar FROM short_profile WHERE uid=?',uid).first(),
      q('SELECT avatar FROM gift_avatar WHERE uid=?',uid).first(),
      uid.startsWith('pi:')?q('SELECT revision FROM pi_profile_photo WHERE uid=?',uid).first():null,
    ]);
    await firestore.runTransaction(async transaction=>{
      const current=(await transaction.get(profile)).data();
      if (current?.avatar && current.avatar!=='👤') transaction.update(profile,{avatar:'👤'});
    });
    const photoChanges=uid.startsWith('pi:')?[
      q(`INSERT INTO pi_profile_photo(uid,avatar,revision) VALUES(?,'',?)
        ON CONFLICT(uid) DO UPDATE SET avatar='',revision=excluded.revision
        WHERE pi_profile_photo.revision=?`,uid,token,piPhoto?.revision??null),
      q(`UPDATE short_profile SET avatar='' WHERE uid=?
        AND EXISTS(SELECT 1 FROM pi_profile_photo WHERE uid=? AND revision=?)`,uid,uid,token),
      q(`DELETE FROM gift_avatar WHERE uid=?
        AND EXISTS(SELECT 1 FROM pi_profile_photo WHERE uid=? AND revision=?)`,uid,uid,token),
    ]:[
      q("UPDATE short_profile SET avatar='' WHERE uid=? AND avatar=?",uid,publicPhoto?.avatar??null),
      q('DELETE FROM gift_avatar WHERE uid=? AND avatar=?',uid,roomPhoto?.avatar??null),
    ];
    await env.PI_GIFTS_DB.batch([
      ...photoChanges,
      q(`INSERT INTO supervisor_event(actor,token,action,target,reason)
        VALUES(?,?,'profilePhotoRemove',?,'إزالة صورة الحساب') ON CONFLICT(actor,token) DO NOTHING`,actor,token,uid)
    ]);
    const event=await findEvent();
    return event?.action==='profilePhotoRemove'&&event.target===uid
      ?json({removed:true}):json({error:'طلب غير صالح'},409);
  } catch {
    return json({error:'تعذّرت إزالة صورة الحساب. حاول مجددًا.'},503);
  }
}
