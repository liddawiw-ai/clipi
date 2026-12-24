import {deleteChatPhoto} from './chat-photos.mjs';
import {isAppOwner,appOwnerSql} from './app-owners.mjs';
import {piDisplayNumber} from './pi-number-store.mjs';
import {googleAccess} from './pi-login.mjs';
import {walletFirestore} from './wallet-firestore.mjs';

export const piOwnerGrantSchema=[
  `CREATE TABLE IF NOT EXISTS pi_owner_diamond_grant (
    nonce TEXT PRIMARY KEY, actor TEXT NOT NULL, uid TEXT NOT NULL, number TEXT NOT NULL,
    diamonds INTEGER NOT NULL CHECK(diamonds>0), created INTEGER NOT NULL DEFAULT(unixepoch())
  )`,
  `CREATE TRIGGER IF NOT EXISTS pi_owner_diamond_grant_credit AFTER INSERT ON pi_owner_diamond_grant
    BEGIN INSERT INTO moral_support_activity(uid,nonce,delta)
      VALUES(NEW.uid,'owner-grant:'||NEW.nonce,NEW.diamonds); END`,
];

const publicNumber=piDisplayNumber('n.uid');
const deletionAuthorized='EXISTS(SELECT 1 FROM pi_account_deletion WHERE uid=? AND actor=? AND token=?)';
const registeredPi="n.uid GLOB 'pi:*' AND n.cost=0";
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const denied=json=>json({error:'غير مصرح'},403);

export async function piOwnerAction(q,actor,input,env,json){
  if(!actor.startsWith('pi:')||!await isAppOwner(q,actor,env.CLIPI_OWNER_UID))return denied(json);
  const {uid,number,token,diamonds}=input;
  if(typeof uid!=='string'||!/^pi:[\w-]{1,110}$/.test(uid)||
     typeof number!=='string'||!/^\d{1,15}$/.test(number)||typeof token!=='string'||!uuid.test(token))
    return json({error:'طلب غير صالح'},400);

  if(input.op==='piOwnerGrantDiamonds'){
    if(!Number.isSafeInteger(diamonds)||diamonds<1||!Number.isSafeInteger(diamonds*100))
      return json({error:'أدخل كمية ألماس صحيحة.'},400);
    await q(`INSERT INTO pi_owner_diamond_grant(nonce,actor,uid,number,diamonds)
      SELECT ?,?,n.uid,?,? FROM public_numbers n WHERE n.uid=? AND ${registeredPi} AND ${publicNumber}=?
      AND ${appOwnerSql('?')} AND NOT EXISTS(SELECT 1 FROM pi_account_deletion WHERE uid=n.uid)
      ON CONFLICT(nonce) DO NOTHING`,token,actor,number,diamonds,uid,number,actor,env.CLIPI_OWNER_UID??null,actor).run();
    const receipt=await q('SELECT uid,number,diamonds,created FROM pi_owner_diamond_grant WHERE nonce=? AND actor=?',token,actor).first();
    return receipt?.uid===uid&&receipt.number===number&&receipt.diamonds===diamonds
      ?json({receipt}):json({error:'تعذّر تأكيد الحساب. أعد البحث بالمعرّف الحالي.'},409);
  }

  if(input.op!=='piOwnerDeleteAccount'||uid===actor||await isAppOwner(q,uid,env.CLIPI_OWNER_UID))return denied(json);
  const reason=typeof input.reason==='string'?input.reason.trim():'';
  if(!reason||reason.length>400||input.confirmNumber!==number)return json({error:'أكد معرّف الحساب وأدخل سبب الحذف.'},400);
  // Record an irreversible admission block before deleting the Firebase identity, which Pi sign-in can otherwise recreate.
  const matches=await q(`SELECT 1 FROM public_numbers n WHERE n.uid=? AND ${registeredPi} AND ${publicNumber}=?`,uid,number).first();
  let removal=await q('SELECT * FROM pi_account_deletion WHERE uid=?',uid).first();
  if(!removal){
    if(!matches)return json({error:'تعذّر تأكيد الحساب. أعد البحث بالمعرّف الحالي.'},409);
    await env.PI_GIFTS_DB.batch([
      q(`INSERT INTO pi_account_deletion(uid,actor,token,number,reason)
        SELECT n.uid,?,?,?,? FROM public_numbers n WHERE n.uid=? AND ${registeredPi} AND ${publicNumber}=?
        AND ${appOwnerSql('?')} AND NOT ${appOwnerSql('n.uid')} ON CONFLICT DO NOTHING`,
        actor,token,number,reason,uid,number,actor,env.CLIPI_OWNER_UID??null,actor,env.CLIPI_OWNER_UID??null),
      q(`UPDATE room_member SET seen=0,seat=0,waiting=0,visit='' WHERE uid=?
        AND ${deletionAuthorized}`,uid,uid,actor,token),
      q(`INSERT INTO case_action(case_id,action,target,clip,actor,created)
        SELECT 'pi-deletion:'||c.id,'hide',c.owner,c.id,?,unixepoch() FROM short_clip c
        WHERE c.owner=? AND ${deletionAuthorized}
        ON CONFLICT(case_id,action) DO NOTHING`,actor,uid,uid,actor,token),
      ...['short_profile','pi_profile_photo','gift_avatar'].map(table=>
        q(`DELETE FROM ${table} WHERE uid=? AND ${deletionAuthorized}`,uid,uid,actor,token)),
      q(`DELETE FROM short_follow WHERE (viewer=? OR owner=?) AND ${deletionAuthorized}`,uid,uid,uid,actor,token),
      q(`DELETE FROM short_friend_request WHERE (sender=? OR recipient=?) AND ${deletionAuthorized}`,uid,uid,uid,actor,token),
      q(`UPDATE chat_photo SET deleted=1 WHERE owner=? AND scope='pi' AND ${deletionAuthorized}`,uid,uid,actor,token)
    ]);
    removal=await q('SELECT * FROM pi_account_deletion WHERE uid=?',uid).first();
  }
  if(!removal||removal.number!==number)return json({error:'تعذّر تأكيد الحساب.'},409);
  if(removal.completed)return json({deleted:true});
  try{
    // Only remove new private photo objects uploaded by this already blocked Pi
    // account; do not delete another participant's messages or phone media.
    const {results:photos}=await q("SELECT id FROM chat_photo WHERE owner=? AND scope='pi' AND deleted=1",uid).all();
    if(photos.length&&!env.CLIP_MEDIA)throw Error('Chat media unavailable');
    for(const {id} of photos){
      await deleteChatPhoto(env,id);
      await q("DELETE FROM chat_photo WHERE id=? AND owner=? AND scope='pi' AND deleted=1",id,uid).run();
    }
    const auth=await googleAccess(env,'https://www.googleapis.com/auth/identitytoolkit');
    if(!auth)throw Error('Account service unavailable');
    const profileAccess=await googleAccess(env,'https://www.googleapis.com/auth/datastore');
    if(!profileAccess)throw Error('Profile service unavailable');
    const firestore=walletFirestore(env.FIREBASE_PROJECT_ID,profileAccess);
    const profile=firestore.collection('users').doc(uid);
    await firestore.runTransaction(async tx=>{if((await tx.get(profile)).data())tx.delete(profile);});
    const response=await fetch('https://identitytoolkit.googleapis.com/v1/projects/'+encodeURIComponent(env.FIREBASE_PROJECT_ID)+'/accounts:delete',{
      method:'POST',signal:AbortSignal.timeout(8000),
      headers:{Authorization:'Bearer '+auth,'Content-Type':'application/json'},body:JSON.stringify({localId:uid})
    });
    if(!response.ok&&(await response.json().catch(()=>null))?.error?.message!=='USER_NOT_FOUND')throw Error('Account removal failed');
    await q('UPDATE pi_account_deletion SET completed=unixepoch() WHERE uid=? AND completed IS NULL',uid).run();
    return json({deleted:true});
  }catch{
    return json({error:'تم إيقاف دخول الحساب. أعد محاولة الحذف لإكمال إزالة بيانات الدخول.'},503);
  }
}
