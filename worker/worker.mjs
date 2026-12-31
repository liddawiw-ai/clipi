import {clipiFpsAccount} from './clipi-fps-online.mjs';
import {seriesClipInfo,seriesCard,seriesCardVisible,seriesCatalogResponse,openSeriesClip,privateSeriesPath,serveSeriesClip} from './series-redirect.mjs';
import {countryLocaleHint} from '../pi-web/guest-locale.mjs';
import {guestShorts} from './guest-shorts.mjs';
import {seriesPlaybackPath,viewerZeroPlayback,viewerZeroAccount,viewerZeroGuestHome,seriesStopPath,viewerZeroStop} from './viewer-zero.mjs';
import {arenaSocketRoute as androidArenaSocketRoute,arenaEnabled as androidArenaEnabled,arenaLeaderboard as androidArenaLeaderboard,androidArenaRoomOps} from './clipi-android-arena.mjs';
import {androidArenaAccountOps,standaloneArenaAccount as androidArenaAccount} from './android-arena-public.mjs';
import {arenaSelection as androidArenaSelection,arenaProfileOperation as androidArenaProfile,arenaInvitationInbox as androidArenaInvitationInbox,dismissArenaInvitation as androidArenaDismissInvite} from './android-arena-profile.mjs';
import {validAndroidArcadeSession} from './android-arena-identity.mjs';
import {arcadeProgressAccount} from './arcade-progress.mjs';
import {arenaSocketRoute,arenaEnabled,arenaLeaderboard} from './clipi-arena.mjs';
import {standaloneArenaAccount} from './arena-public.mjs';
import {arenaProfileOperation,arenaSelection} from './arena-profile.mjs';
import {ARENA_GEOMETRY_VERSION} from '../pi-web/arena-world.mjs';
import {isOwnerClosedRoom,isOwnerVerifiedAccount,ownerAdmin,ownerAdminOperations,ownerCosmetics,ownerCosmeticOps,ownerCosmeticLooks,ownerManagedGifts,ownerMediaRead,ownerMediaUpload,ownerPublicContent,ownerPiPacks} from './owner-admin.mjs';
import {ownerAssetPath} from '../pi-web/owner-admin-catalog.mjs';
import {customGiftCatalog,customGiftPath,dreamShipGiftPath,manageCustomGift,publishCustomGift,serveCustomGift} from './custom-gifts.mjs';
import {notificationAccount,notificationOps} from './notification-center.mjs';
import {enqueueLivePush,piNotificationSettings,registerSocialPush} from './social-push.mjs';
import {piPhoneAccount,piPhoneOps} from './pi-phone-notifications.mjs';
import {marketplace} from './marketplace.mjs';
import {marketFilePath,marketFileRequest} from './market-files.mjs';
import {serveEntranceFilm} from './entrance-film.mjs';
import {piShortAccount,piShortPartPath,receivePiShortPart,shortEditAccount,editPartPath,editPreviewPath,serveEditPreview,editSourcePath,serveEditSource} from './pi-short-transcoding.mjs';
import {shortStreamPlayback,shortAndroidStatus} from './short-stream.mjs';
import {recordedEntrances,recordedEntrancePath} from './android-entrance-catalog.mjs';
import {recordedRoomGiftIds} from '../room-video-gifts.mjs';
import {animatedShopFrameAsset} from '../pi-web/shop-catalog.mjs';
import {phoneProfileCommunity} from './phone-profile-community.mjs';
import {boundedRequestText,RequestBodyTooLarge} from './http-safety.mjs';
import {dailyLoginReward,interactiveBalance,moralSupportBalance} from './moral-support.mjs';
import {directMessages} from './direct-messages.mjs';
import {androidMusicId,musicId,musicList,musicObject,putAndroidMusic,putMusic,serveAndroidMusic} from './music-library.mjs';
import {nativeCommunityIdentity} from './verified-play.mjs';
import {sameAccountOwner} from './pi-account-link.mjs';
import {admitted,admitBirthDate,ageError,readRegistrationInput} from './registration.mjs';
import {checkBirthDate} from '../pi-web/registration-age.mjs';
import {communityPath} from './community-path.mjs';
import {piOwnerAction} from './pi-owner-actions.mjs';
import {editLayout,readLayout} from './owner-layout.mjs';
import {ownerRelease} from './owner-releases.mjs';
import {ownerDiamondRecharge} from './owner-diamond-recharge.mjs';
import {phoneWheelAccount,phoneWheelOperations} from './phone-wheel.mjs';
import {phoneTrialDiceAccount,phoneTrialDiceOperations} from './phone-trial-dice.mjs';
import {phoneTrialBalance,phoneTrialGrant,phoneTrialGrantOperations} from './phone-trial-wallet.mjs';
import {rechargeAgentStock} from './recharge-agent-stock.mjs';
import {hasRechargeAgentAccess,rechargeAgentAccess} from './recharge-agent-access.mjs';
import {rechargeAgentAccount} from './recharge-agents.mjs';
import {standardNumber} from './identity.mjs';
import {supervisorAccount,hasLimit,limitedComment,limitedLive,protectedRoomParticipant,roomRemovalProtected} from './supervisors.mjs';
import {isSuspended,suspendedAccounts,suspensionResponse} from './moderation.mjs';
import {entranceFiles,entranceAsset} from '../pi-web/entrance-scenes.mjs';
import {premiumAccount,premiumAppearance} from './premium.mjs';
import {verifiedPlayer} from './verified-play.mjs';
import {hostEarnings} from './host-earnings.mjs';
import {isAppOwner} from './app-owners.mjs';
import {exchangePhoneGiftPoints,readPhoneGiftEarnings} from './phone-gift-earnings.mjs';
import {walletAppCheck} from './wallet-app-check.mjs';
import {saveCover,saveHelpCover,coverResponse} from './room-cover.mjs';
import {liveProgram,tagRoom} from './live-program.mjs';
import {deviceInstall} from './device-install.mjs';
import {interfaceCopy} from './interface-copy.mjs';
import {invitationInbox} from './broadcast-access.mjs';
import {reserveBroadcast,rootFor} from './room-history.mjs';
export {ClipiVideo} from './video-storage.mjs';
import {profileTables} from './profile-tables.mjs';
import {trialAccount} from './trial-diamonds.mjs';
import {agencyAccount} from './agencies.mjs';
import {agencyMembership,agencyJoinOperations} from './agency-membership.mjs';
import {agencyBroadcastOperation,agencyBroadcastReport} from './agency-broadcast.mjs';
import {shortAccount,receiveShort,serveShort,deleteShort} from './short-videos.mjs';
import {publicReactionNames} from './reaction-public-names.mjs';
import {supportCase} from './support-case.mjs';
import {accountCheckout,externalPayment} from './external-checkout.mjs';
import {linkHostWallet,unlinkHostWallet,readWallet,readPiPurchaseHistory} from './diamond-wallet.mjs';
import {account,changePiPublicNumber} from './identity.mjs';
import {loginStore,roomStore,roomControls,helpRoomId,helpRoomName} from './room-controls.mjs';
import { piLogin,revokeAccountSessions } from './pi-login.mjs';
import {profilePhoto} from './profile-photo.mjs';
import {removeProfilePhoto} from './profile-photo-moderation.mjs';
import { piGifts } from './pi-gifts.mjs';

const entranceAssets=new Set([
  ...Array.from(entranceFiles,entranceAsset),
  ...Object.keys(recordedEntrances).flatMap(id=>['.mp3','.webp','-still.webp'].map(ext=>recordedEntrancePath(id+ext)))
]);

async function approvalKey(secret) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret));
  return 'w:' + Array.from(new Uint8Array(digest).slice(0,16), n => n.toString(16).padStart(2,'0')).join('');
}
const encoder = new TextEncoder();
const firebaseWebApiKey='AIzaSyAjP8dTGO_XdWrtmNRZQS4fifNalGzI2wI';

function base64url(bytes) {
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

async function manageParticipant(env,room,identity,actor,permission){
  const now=Math.floor(Date.now()/1000);
  const admin=await signToken(env,{iss:env.LIVEKIT_API_KEY,sub:actor,nbf:now-5,exp:now+30,video:{roomAdmin:true,room}});
  const origin=new URL(env.LIVEKIT_URL.replace('wss:','https:')).origin;
  const result=await fetch(origin+'/twirp/livekit.RoomService/'+(permission?'UpdateParticipant':'RemoveParticipant'),{method:'POST',headers:{Authorization:'Bearer '+admin,'Content-Type':'application/json'},
    body:JSON.stringify({room,identity,...(permission?{permission}:{})}),signal:AbortSignal.timeout(8000)});
  if(!result.ok&&result.status!==404)throw Error('Participant change failed');
}

const removeParticipant=(env,room,identity,actor)=>manageParticipant(env,room,identity,actor);

function json(data, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}

async function signToken(env, payload) {
  const unsigned = [{ alg: 'HS256', typ: 'JWT' }, payload].map(value => base64url(encoder.encode(JSON.stringify(value)))).join('.');
  const key = await crypto.subtle.importKey(
    'raw', encoder.encode(env.LIVEKIT_API_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'],
  );
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(unsigned));
  return `${unsigned}.${base64url(new Uint8Array(signature))}`;
}

async function endOwnerRoom(env,q,room,uid){
  const since=Math.floor(Date.now()/1000);
  await env.PI_GIFTS_DB.batch([
    q('UPDATE broadcast_invite SET dismissed=1 WHERE room=? AND dismissed=0',room),
    q(`UPDATE pk_challenge SET state=CASE WHEN state='pending' THEN 'cancelled' ELSE 'finished' END,expires=MIN(expires,?)
      WHERE (fromRoom=? OR toRoom=?) AND state IN ('pending','active')`,since,room,room),
  ]);
  const token=await signToken(env,{iss:env.LIVEKIT_API_KEY,sub:uid,nbf:since-5,exp:since+30,video:{roomCreate:true}});
  const origin=new URL(env.LIVEKIT_URL.replace('wss:','https:')).origin;
  await Promise.all(['clipi:web:'+room,'clipi-'+room].map(async liveRoom=>{
    const response=await fetch(origin+'/twirp/livekit.RoomService/DeleteRoom',{
      method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
      body:JSON.stringify({room:liveRoom}),signal:AbortSignal.timeout(8000),
    });
    if(!response.ok&&response.status!==404)throw Error('Unable to end room media');
  }));
}

export default {
  async fetch(request, env, context) {
    const requestedPath=new URL(request.url).pathname;
    if(requestedPath.startsWith('/android-arena/socket/'))return androidArenaSocketRoute(request,env);
    if(requestedPath.startsWith('/arena/socket/'))return arenaSocketRoute(request,env);
    const mobileMusicUpload=request.method==='PUT'&&requestedPath.startsWith('/mobile-community/')&&
      musicId.test(requestedPath.slice('/mobile-community'.length));
    const giftUpload=request.method==='PUT'&&['/custom-gifts','/mobile-community/custom-gifts'].includes(requestedPath);
    const adminMediaUpload=request.method==='PUT'&&['/owner-media','/mobile-community/owner-media'].includes(requestedPath);
    const mobileAdminMedia=adminMediaUpload&&requestedPath.startsWith('/mobile-community/');
    const mobileGiftUpload=giftUpload&&requestedPath.startsWith('/mobile-community/');
    const mobile=request.method==='POST'&&['/mobile-community/account-number','/mobile-community/token','/mobile-community/room-control'].includes(requestedPath);
    const path=mobile||mobileMusicUpload?requestedPath.slice('/mobile-community'.length):requestedPath;
    if(path==='/guest/locale'&&env.PI_GIFTS_NETWORK==='mainnet'){
      if(request.method!=='GET'||new URL(request.url).search)return json({error:'Invalid request'},400);
      return json({country:countryLocaleHint(request)});
    }
    if(path==='/guest/viewer-zero'&&env.PI_GIFTS_NETWORK==='mainnet'&&request.method==='GET'&&!new URL(request.url).search)return viewerZeroGuestHome(env);
    if(path==='/guest/shorts'||path.startsWith('/guest/shorts/'))return guestShorts(request,env,json);
    if((mobile||mobileMusicUpload)&&env.PI_GIFTS_NETWORK!=='mainnet')return json({error:'غير متاح'},404);
    if(env.PI_GIFTS_NETWORK==='mainnet'){
      if(path.startsWith('/play-api/'))return json({error:'Sign in to Clipi'},401);
      if(['GET','HEAD'].includes(request.method)&&env.CLIPI_APP){
        if(path==='/robots.txt'||path==='/sitemap.xml')return env.CLIPI_APP.fetch(request);
        const publicPage=/^\/play(?:\/(ludo|jackaroo|pool))?\/?$/.exec(path);
        if(publicPage){
          const asset='/public-play'+(publicPage[1]?'-'+publicPage[1]:'');
          const page=await env.CLIPI_APP.fetch(new Request(new URL(asset,request.url),{method:request.method}));
          if(!new URL(request.url).searchParams.has('table'))return page;
          const privateInvite=new Response(page.body,page);
          privateInvite.headers.set('X-Robots-Tag','noindex, follow');
          return privateInvite;
        }
        if(path==='/public-play.js')return new Response("const u=new URL(location.href);u.searchParams.set('entry','pi');location.replace(u.href);",{headers:{'Content-Type':'text/javascript','Cache-Control':'no-store'}});
      }
    }
    if(env.CLIPI_APP&&['GET','HEAD'].includes(request.method)&&/^\/clipi-music\/(?:olive|morning|amber)\.wav$/.test(path))
      return env.CLIPI_APP.fetch(request);
    if (env.CLIPI_APP && ['GET','HEAD'].includes(request.method) &&
      (['/clipi-short-look.js','/clipi-short-trim.js'].includes(path)||/^\/clipi-filters\/v1\/(?:face_landmarker\.task|vision_wasm_(?:nosimd_)?internal\.(?:js|wasm))$/.test(path)
        ||/^\/clipi-filters\/hair-v1\/hair(?:-fade|-curly|-gray)?\.webp$/.test(path))) {
      return env.CLIPI_APP.fetch(request);
    }
    if (env.CLIPI_APP && ['GET','HEAD'].includes(request.method) &&
      (/^\/pi-assets\/[\w.-]+-[A-Z2-7]{8}\.(?:jpg|png|gif|mp3|webp)$/.test(path)||/^\/pi-modules\/[\w.-]+-[A-Z2-7]{8}\.js$/.test(path))) {
      const asset = await env.CLIPI_APP.fetch(request);
      if (asset.status !== 200 && asset.status !== 206) return asset;
      const response = new Response(asset.body,asset);
      response.headers.set('Cache-Control','public, max-age=31536000, immutable');
      return response;
    }
    if(env.CLIPI_APP&&['GET','HEAD'].includes(request.method)&&path==='/gift-scenes/wedding-couple.webp')return env.CLIPI_APP.fetch(request);
    if(env.CLIPI_APP&&['GET','HEAD'].includes(request.method)&&
      (path==='/entrance-cinema/royal-fire-tiger.mp4'||path===dreamShipGiftPath||
        ['royal-throne','royal-fire-tiger','red-flame-corvette','king-entrance','fire-phoenix','golden-ship-overlay','blazing-lion-overlay',...recordedRoomGiftIds].some(id=>
          ['.mp4','.mp3','.webp','-still.webp','-glow.webp'].some(ext=>path===recordedEntrancePath(id+ext))))){
      const asset=path.endsWith('.mp4')?await serveEntranceFilm(request,env.CLIPI_APP):await env.CLIPI_APP.fetch(request);
      const response=new Response(asset.body,asset);
      response.headers.set('Cache-Control','no-cache');
      return response;
    }
    if(env.CLIPI_APP&&['GET','HEAD'].includes(request.method)&&entranceAssets.has(path))return env.CLIPI_APP.fetch(request);
    if(env.CLIPI_APP&&['GET','HEAD'].includes(request.method)){
      const roomCar=/^\/entrance-cinema\/car-room-(?:[129]|1[0-6])\.(mp4|webp|mp3)$/.exec(path);
      if(roomCar)return roomCar[1]==='mp4'?serveEntranceFilm(request,env.CLIPI_APP):env.CLIPI_APP.fetch(request);
      if(/^\/entrance-cinema\/room-drive-(?:[129]|1[0-6])\.mp4$/.test(path))return serveEntranceFilm(request,env.CLIPI_APP);
      if(/^\/entrance-cinema\/[a-z-]+\.webp$/.test(path))return env.CLIPI_APP.fetch(request);
      if(path==='/entrance-cinema/golden-ship-room.mp3')return env.CLIPI_APP.fetch(request);
      if(/^\/entrance-cinema\/(?:royal-(?:car|ship)|golden-ship-(?:room|fast)-(?:portrait|wide)|road-(?:[129]|1[0-6])|legend-fury|inferno-dragon)\.mp4$/.test(path))
        return serveEntranceFilm(request,env.CLIPI_APP);
    }
    if(env.CLIPI_APP&&['GET','HEAD'].includes(request.method)&&/^\/store-art\/[a-z0-9-]+\.webp$/.test(path))
      return env.CLIPI_APP.fetch(request);
    if(env.CLIPI_APP&&['GET','HEAD'].includes(request.method)&&(animatedShopFrameAsset(path)||
      /^\/royal-frames\/(emerald-crown|silver-sapphire|ember-dragon-frame|golden-phoenix|naval-crown)(-still)?\.webp$/.test(path)))
      return env.CLIPI_APP.fetch(request);
    if(env.CLIPI_APP&&['GET','HEAD'].includes(request.method)&&/^\/premium-art\/(ember-dragon|midnight-car)\.(mp4|jpg)$/.test(path))
      return env.CLIPI_APP.fetch(request);
    if(request.method==='GET'&&(path==='/device-install/android'||path==='/device-install/ios'))return deviceInstall(request,path.split('/').pop());
    if(path.startsWith('/interface-copy/')&&request.method==='GET')return interfaceCopy(path,env);
    if((path==='/external-checkout/'||path==='/external-checkout.html')&&request.method==='GET'&&env.CLIPI_APP){
      const canonical=new URL(request.url);
      canonical.pathname='/external-checkout';
      return Response.redirect(canonical.href,308);
    }
    if(path.startsWith('/external-checkout/'))return externalPayment(request,env);
    if(path==='/external-checkout'&&request.method==='GET'&&env.CLIPI_APP)return env.CLIPI_APP.fetch(request);
    if(request.method==='GET'&&path.startsWith('/room-covers/')){
      const match=/^\/room-covers\/([A-Za-z0-9_-]{1,128})\/([a-f0-9-]{36})\.jpg$/.exec(path);
      if(!match)return new Response(null,{status:404});
      return coverResponse(await roomStore(env.PI_GIFTS_DB),match[1],match[2]);
    }
    if(env.PI_GIFTS_NETWORK==='mainnet'&&['GET','HEAD'].includes(request.method)){
      const asset=ownerAssetPath.exec(path);
      if(asset)return ownerMediaRead(await roomStore(env.PI_GIFTS_DB),env.CLIP_MEDIA,request,asset[1],json);
    }
    if(path==='/owner-pi-packs'&&request.method==='GET'&&env.PI_GIFTS_NETWORK==='mainnet')
      return json({packs:await ownerPiPacks(await roomStore(env.PI_GIFTS_DB))});
    if(path==='/active-rooms'&&request.method==='GET'){
      const q=await roomStore(env.PI_GIFTS_DB);
      const rows=await q(`SELECT h.room,l.language,l.topic,c.revision AS cover,COALESCE(json_extract(admin.document,'$.pinned'),0) AS pinned FROM room_host h LEFT JOIN room_continuation chain ON chain.session=h.room LEFT JOIN room_cover c ON c.root=COALESCE(chain.root,h.room) LEFT JOIN room_listing l ON l.room=h.room LEFT JOIN owner_admin_current admin ON admin.section='rooms' AND admin.id=h.room JOIN room_member m ON m.room=h.room AND m.uid=h.uid WHERE m.seen>=? AND COALESCE(json_extract(admin.document,'$.closed'),0)=0 AND NOT EXISTS(SELECT 1 FROM case_action a WHERE a.target=h.uid AND a.action=\'suspend\' AND a.lifted_by IS NULL) ORDER BY pinned DESC,m.seen DESC LIMIT 200`,Math.floor(Date.now()/1000)-90).all();
      const rooms=rows.results.map(row=>row.room).filter(id=>id!==helpRoomId);
      const supportRoom=env.PI_GIFTS_NETWORK==='mainnet'?{
        id:helpRoomId,type:'audio',name:helpRoomName,status:'open',
        cover:(await q('SELECT revision FROM room_cover WHERE root=?',helpRoomId).first())?.revision??null
      }:null;
      return json({rooms,tags:Object.fromEntries(rows.results.filter(r=>r.language||r.cover||r.pinned).map(r=>[r.room,{language:r.language,topic:r.topic,cover:r.cover,pinned:Boolean(r.pinned)}])), ...(supportRoom?{supportRoom}:{})});
    }
    if(request.method==='GET'&&path.startsWith('/themes/')){
      if(/^\/themes\/(palace|aurora|dunes)\.jpg$/.test(path))return env.CLIPI_APP.fetch(request);
      const parts=/^\/themes\/([A-Za-z0-9_-]{1,128})\/([a-f0-9-]{36})$/.exec(path);
      if(!parts)return json({error:'Not found'},404);
      const q=await roomStore(env.PI_GIFTS_DB);
      const row=await q('SELECT image FROM room_theme WHERE room=? AND theme=?',parts[1],parts[2]).first();
      if(!row?.image)return json({error:'Not found'},404);
      return new Response(Uint8Array.from(atob(row.image.split(',')[1]),v=>v.charCodeAt(0)),{headers:{'Content-Type':'image/jpeg','Cache-Control':'private,max-age=3600'}});
    }
    const androidMusic=env.PI_GIFTS_NETWORK==='mainnet'?androidMusicId.exec(path):null;
    if(androidMusic&&['GET','HEAD'].includes(request.method))
      return serveAndroidMusic(request,await roomStore(env.PI_GIFTS_DB),env,androidMusic[1],json);
    const music=env.PI_GIFTS_NETWORK==='mainnet'?musicId.exec(path):null;
    if(music&&['GET','HEAD'].includes(request.method)&&env.CLIP_MEDIA){
      const db=await roomStore(env.PI_GIFTS_DB);
      if(!await db('SELECT 1 FROM clipi_music WHERE id=?',music[1]).first())return json({error:'Not found'},404);
      const headers=new Headers();
      if(request.headers.has('Range'))headers.set('Range',request.headers.get('Range'));
      return musicObject(env,music[1]).fetch('https://video.internal/music',{method:request.method,headers});
    }
    const protectedClip=['GET','HEAD'].includes(request.method)&&privateSeriesPath.exec(path);
    if(protectedClip){
      let privateUid=null;
      const bearer=(request.headers.get('Authorization')||'').match(/^Bearer ([^ ]{1,8192})$/)?.[1];
      if(bearer){
        try{const verify=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+firebaseWebApiKey,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:bearer}),signal:AbortSignal.timeout(8000)});const id=verify.ok?(await verify.json()).users?.[0]:null;
          if(id&&id.disabled!==true)privateUid=id.localId;
        }catch{}
      }
      return serveSeriesClip(request,env,(sql,...args)=>env.PI_GIFTS_DB.prepare(sql).bind(...args),protectedClip[1],protectedClip[2],json,privateUid);
    }
    const adaptive=/^\/shorts\/stream\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\.m3u8$/.exec(path);
    if(adaptive&&['GET','HEAD'].includes(request.method)){
      const q=(sql,...args)=>env.PI_GIFTS_DB.prepare(sql).bind(...args);
      try{if(await seriesClipInfo(q,env,adaptive[1]))return json({error:'Not found'},404);return await shortStreamPlayback(q,env.CLIPI_STREAM,adaptive[1])??json({error:'الفيديو غير متاح'},404);}
      catch{return json({error:'الفيديو غير متاح مؤقتًا'},503);}
    }
    const seriesStop=request.method==='POST'&&seriesStopPath.exec(path);
    if(seriesStop)return viewerZeroStop(env,request,seriesStop[1]);
    const seriesMedia=['GET','HEAD'].includes(request.method)&&seriesPlaybackPath.exec(path);
    if(seriesMedia)return viewerZeroPlayback(env,request,Number(seriesMedia[1]),seriesMedia[2]);
    const editPart=request.method==='PUT'&&editPartPath.exec(path);
    const editPreview=['GET','HEAD'].includes(request.method)&&editPreviewPath.exec(path);
    const editSource=['GET','HEAD'].includes(request.method)&&editSourcePath.exec(path);
    const piShortPart = request.method === 'PUT' && piShortPartPath.exec(path);
    const shortFile=/^\/shorts\/media\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/.exec(path);
    if (shortFile && ['GET','HEAD'].includes(request.method)) {
      // A published clip already has a catalog row. Cold playback does not need room migrations.
      const query = (sql,...args) => env.PI_GIFTS_DB.prepare(sql).bind(...args);
      try {
        if(await seriesClipInfo(query,env,shortFile[1]))return json({error:'Not found'},404);
        return await serveShort(request,env.SHORT_VIDEOS,query,shortFile[1],json,env.CLIP_MEDIA,env.PI_SHORTS_PRIVATE);
      } catch (error) {
        if (/no such table: (?:main\.)?(?:visible_short_clips|short_download_policy|viewer_zero_retired_public|short_visit)\b/i.test(error.message)){
          const q=await roomStore(env.PI_GIFTS_DB);
          if(await seriesClipInfo(q,env,shortFile[1]))return json({error:'Not found'},404);
          return serveShort(request,env.SHORT_VIDEOS,q,shortFile[1],json,env.CLIP_MEDIA,env.PI_SHORTS_PRIVATE);
        }
        if (/no such table: (?:main\.)?short_clip\b/i.test(error.message))
          return json({error:'الفيديو غير موجود'},404);
        throw error;
      }
    }
    if(path==='/registration/check'&&request.method==='POST'){
      const {birthDate}=await readRegistrationInput(request);
      const code=checkBirthDate(birthDate);
      return code?ageError(code,json):json({eligible:true});
    }
    const giftMedia=['GET','HEAD'].includes(request.method)?customGiftPath.exec(path):null;
    if(giftMedia&&env.PI_GIFTS_NETWORK==='mainnet')
      return serveCustomGift(await roomStore(env.PI_GIFTS_DB),env.CLIP_MEDIA,request,giftMedia[1],json,env.CLIPI_APP);
    const marketUpload=path==='/market-files'&&request.method==='POST';
    const marketDownload=request.method==='GET'?marketFilePath.exec(path):null;
    const marketMedia=marketUpload||marketDownload;
    const registration=path==='/registration/admit'&&request.method==='POST';
    if(editPart||editPreview||editSource||piShortPart||adminMediaUpload||giftUpload||marketMedia||registration||(path==='/account-number'&&request.method==='POST')||((shortFile||music||androidMusic)&&request.method==='PUT')){
      const token=(request.headers.get('Authorization')||'').match(/^Bearer ([^ ]{1,8192})$/)?.[1];
      if(!token)return json({error:'سجل الدخول'},401);
      let input=null;
      if(!editPart&&!editPreview&&!editSource&&!piShortPart&&!adminMediaUpload&&!giftUpload&&!marketMedia&&!registration&&!(shortFile||music||androidMusic)){
        try{
          input=JSON.parse(await boundedRequestText(request,1_048_576));
          if(!input||typeof input!=='object'||Array.isArray(input))return json({error:'طلب غير صالح'},400);
        }catch(error){
          return error instanceof RequestBodyTooLarge
            ?json({error:'الطلب أكبر من الحجم المسموح'},413):json({error:'طلب غير صالح'},400);
        }
      }
      const check=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+firebaseWebApiKey,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:token}),signal:AbortSignal.timeout(8000)});
      if(!check.ok)return json({error:'تعذّر التحقق من الحساب'},check.status===400?401:502);
      const identity=(await check.json()).users?.[0];
      const uid=identity?.localId;
      if(!uid)return json({error:'سجل الدخول'},401);
      if(identity.disabled)return json({error:'انتهت جلسة الدخول.'},401);
      if(registration)input=await readRegistrationInput(request);
      const piNumbers=env.PI_GIFTS_NETWORK==='mainnet'&&!mobile&&verifiedPlayer(identity,token);
      if(mobile&&(communityPath(path,input)!==requestedPath||!nativeCommunityIdentity(token,uid,env.FIREBASE_PROJECT_ID)))
        return json({error:'غير مصرح'},403);
      // Android 48 sends these video and social operations to the original account endpoint.
      // Preserve Firebase verification, age admission and suspension checks; never extend payment access.
      const legacyMobileCommunity=requestedPath==='/account-number'&&['shortList','shortRandom','shortLookup','shortState','shortProfileList','shortProfileSocial','shortProfilePeople','shortProfileFollow','shortFriend','roomTag'].includes(input?.op);
      if((mobileMusicUpload||mobileGiftUpload||mobileAdminMedia)&&!nativeCommunityIdentity(token,uid,env.FIREBASE_PROJECT_ID))
        return json({error:'غير مصرح'},403);
      // Installed Android clients send owner agency actions to the original account endpoint.
      const nativeOwnerAgency=env.PI_GIFTS_NETWORK==='mainnet'&&requestedPath==='/account-number'&&
        ['agencyList','agencyDetail','agencyCreate','agencyDelete','agencyEdit','agencyMemberAdd','agencyMemberRemove','agencyDecide'].includes(input?.op)&&
        nativeCommunityIdentity(token,uid,env.FIREBASE_PROJECT_ID);
      const androidNumberStore=env.PI_GIFTS_NETWORK==='mainnet'&&requestedPath==='/account-number'&&
        ['read','buy','equip','customNumberQuote','ownerChangePublicNumber'].includes(input?.op)&&nativeCommunityIdentity(token,uid,env.FIREBASE_PROJECT_ID);
      if(input?.op==='ownerChangePublicNumber'&&!androidNumberStore)return json({error:'غير مصرح'},403);
      if(env.PI_GIFTS_NETWORK==='mainnet'&&!mobileMusicUpload&&!mobileGiftUpload&&!mobileAdminMedia&&!nativeOwnerAgency&&!androidNumberStore&&!mobile&&!((registration||legacyMobileCommunity||((shortFile||androidMusic)&&request.method==='PUT')||editPart||editPreview||editSource)&&nativeCommunityIdentity(token,uid,env.FIREBASE_PROJECT_ID))&&!piNumbers)
        return json({error:'سجّل الدخول بحساب Pi'},403);
      const qAccount=await (registration?loginStore:roomStore)(env.PI_GIFTS_DB);
      if(nativeOwnerAgency&&!await isAppOwner(qAccount,uid,env.CLIPI_OWNER_UID))
        return json({error:'إدارة الوكالات متاحة لمالك التطبيق فقط'},403);
      if(await isSuspended(qAccount,uid,env.CLIPI_OWNER_UID)&&input?.op!=='premiumComplete')return suspensionResponse(json);
      if(!await admitted(qAccount,uid,identity.createdAt)){
        if(!registration)return ageError('AGE_REQUIRED',json);
        const denied=await admitBirthDate(qAccount,uid,input.birthDate,json);
        if(denied)return denied;
      }
      if(registration)return json({eligible:true});
      if(adminMediaUpload||ownerAdminOperations.includes(input?.op)){
        if(env.PI_GIFTS_NETWORK!=='mainnet')return json({error:'غير متاح'},404);
        if(adminMediaUpload)return ownerMediaUpload(qAccount,env.CLIP_MEDIA,request,uid,env.CLIPI_OWNER_UID,json);
        if(input.op==='ownerAdminOverview')return json(await ownerPublicContent(qAccount,mobile?'phone':'pi',uid));
        return ownerAdmin(qAccount,uid,env.CLIPI_OWNER_UID,input,json,{
          closeRoom:room=>endOwnerRoom(env,qAccount,room,uid),helpId:helpRoomId,
        });
      }
      if(ownerCosmeticOps.includes(input?.op)){
        if(env.PI_GIFTS_NETWORK!=='mainnet')return json({error:'غير متاح'},404);
        return ownerCosmetics(qAccount,uid,input,mobile,json,env.CLIPI_OWNER_UID);
      }
      if(marketMedia){
        if(!piNumbers)return json({error:'سجّل الدخول بحساب Pi'},403);
        return marketFileRequest(request,marketDownload,env.PI_GIFTS_DB,qAccount,uid,identity,env,json);
      }
      if(typeof input?.op==='string'&&input.op.startsWith('market')){
        if(!piNumbers)return json({error:'سجّل الدخول بحساب Pi'},403);
        return marketplace(qAccount,uid,identity,input,json,env.CLIPI_OWNER_UID,{db:env.PI_GIFTS_DB,env});
      }
      if(mobile&&input.op==='supervisorAccess'){
        const result=await supervisorAccount(qAccount,uid,env.CLIPI_OWNER_UID,input,json);
        const standard=await standardNumber(qAccount,uid);
        const selected=await qAccount('SELECT number FROM selected_number WHERE uid=?',uid).first();
        return json({...await result.json(),number:selected?.number||standard?.number,rechargeAgent:await hasRechargeAgentAccess(qAccount,uid)});
      }
      if(input?.op==='profilePhotoRead'||input?.op==='profilePhotoSave'){
        if(!piNumbers)return json({error:'غير مصرح'},403);
        return profilePhoto(qAccount,env.PI_GIFTS_DB,uid,input,json);
      }
      if(input?.op==='phoneProfilePhotoSave'){
        if(!mobile)return json({error:'غير مصرح'},403);
        return profilePhoto(qAccount,env.PI_GIFTS_DB,uid,input,json);
      }
      if(input?.op==='ownerRemoveProfilePhoto')
        return mobile||env.PI_GIFTS_NETWORK==='mainnet'?removeProfilePhoto(qAccount,uid,input,json,env):json({error:'غير مصرح'},403);
      if(['piOwnerGrantDiamonds','piOwnerDeleteAccount'].includes(input?.op)){
        if(!piNumbers)return json({error:'غير مصرح'},403);
        const rooms=input.op==='piOwnerDeleteAccount'&&typeof input.uid==='string'&&input.uid.startsWith('pi:')&&await isAppOwner(qAccount,uid,env.CLIPI_OWNER_UID)
          ?(await qAccount('SELECT room FROM room_member WHERE uid=? AND seen>=unixepoch()-90',input.uid).all()).results:[];
        const result=await piOwnerAction(qAccount,uid,input,env,json);
        if(rooms.length&&await qAccount('SELECT 1 FROM pi_account_deletion WHERE uid=?',input.uid).first())
          await Promise.allSettled(rooms.map(({room})=>removeParticipant(env,'clipi:web:'+room,input.uid,uid)));
        return result;
      }
      if(input?.op==='piOwnerChangePublicNumber'){
        if(!piNumbers||!await isAppOwner(qAccount,uid,env.CLIPI_OWNER_UID))
          return json({error:'غير مصرح'},403);
        if(typeof input.uid!=='string'||!input.uid.startsWith('pi:')||
           await qAccount('SELECT 1 FROM pi_account_deletion WHERE uid=?',input.uid).first())
          return json({error:'حساب Pi غير متاح'},404);
        return changePiPublicNumber(qAccount,input,json);
      }
      if(['supervisorAccountState','supervisorAccountAction'].includes(input?.op)){
        if(mobile?!nativeCommunityIdentity(token,uid,env.FIREBASE_PROJECT_ID):env.PI_GIFTS_NETWORK!=='mainnet')return json({error:'غير مصرح'},403);
        const result=await supervisorAccount(qAccount,uid,env.CLIPI_OWNER_UID,input,json,piNumbers);
        if(result.ok&&piNumbers&&input.op==='supervisorAccountState'&&await isAppOwner(qAccount,uid,env.CLIPI_OWNER_UID)){
          const data=await result.json();
          const target=data.person?.uid;
          const removed=target?.startsWith('pi:')?await qAccount('SELECT completed FROM pi_account_deletion WHERE uid=?',target).first():null;
          const canManagePi=Boolean(target?.startsWith('pi:')&&!removed);
          return json({...data,canManagePi,canDeletePi:canManagePi&&data.canAct,
            ...(removed?{deletionPending:!removed.completed,deleted:Boolean(removed.completed),canAct:false,canRemoveProfilePhoto:false}:{}),
          });
        }
        if(result.ok&&input.action==='accountFreeze'){
          const {eventId}=await result.clone().json();
          const current=await qAccount('SELECT target FROM account_freeze WHERE target=? AND event_id=? AND (expires IS NULL OR expires>unixepoch())',input.uid,eventId).first();
          if(current&&!await isAppOwner(qAccount,current.target,env.CLIPI_OWNER_UID)){
            const sessions=await qAccount('SELECT room FROM room_member WHERE uid=? AND seen>=unixepoch()-90',current.target).all();
            const terminate=Promise.allSettled([
              revokeAccountSessions(env,current.target),
              ...sessions.results.map(({room})=>removeParticipant(env,'clipi:web:'+room,current.target,uid)),
            ]);
            const closed=await terminate;
            return json({ok:true,eventId,sessionsSynced:closed.every(item=>item.status==='fulfilled')});
          }
        }
        return result;
      }
      if(typeof input?.op==='string'&&input.op.startsWith('supervisor'))return supervisorAccount(qAccount,uid,env.CLIPI_OWNER_UID,input,json,piNumbers);
      if(input?.op==='shortComment'&&await hasLimit(qAccount,uid,'limitComment',env.CLIPI_OWNER_UID))return json({error:limitedComment},403);
      if(input?.op==='moderationStatus')return json({ok:true});
      if(giftUpload){
        if(env.PI_GIFTS_NETWORK!=='mainnet')return json({error:'غير مصرح'},403);
        return publishCustomGift(qAccount,env.CLIP_MEDIA,request,uid,env.CLIPI_OWNER_UID,json,mobileGiftUpload);
      }
      if(['ownerGiftCatalog','ownerGiftVisibility'].includes(input?.op)){
        if(env.PI_GIFTS_NETWORK!=='mainnet')return json({error:'غير متاح'},404);
        return manageCustomGift(qAccount,uid,env.CLIPI_OWNER_UID,input,json);
      }
      if(['ownerReleaseList','ownerReleaseStart'].includes(input?.op)){
        if(env.PI_GIFTS_NETWORK!=='mainnet')return json({error:'غير متاح'},404);
        return ownerRelease(qAccount,uid,env.CLIPI_OWNER_UID,input,env,json);
      }
      if(input?.op==='ownerLayoutEditor'||input?.op==='ownerLayoutSave'){
        if(env.PI_GIFTS_NETWORK!=='mainnet')return json({error:'غير متاح'},404);
        return editLayout(qAccount,uid,env.CLIPI_OWNER_UID,input,json);
      }
      const layoutPlatform=mobile?'phone':'pi';
      if(input?.op==='profileLayout')return json({layouts:await readLayout(qAccount,layoutPlatform,'profile')});
      if(input?.op==='customGiftList')return json({
        gifts:[...await ownerManagedGifts(qAccount,mobile),...await customGiftCatalog(qAccount,mobile)],layouts:await readLayout(qAccount,layoutPlatform,'gifts'),
      });
      if(androidMusic){
        if(!nativeCommunityIdentity(token,uid,env.FIREBASE_PROJECT_ID))return json({error:'غير مصرح'},403);
        return putAndroidMusic(request,qAccount,uid,env,androidMusic[1],json);
      }
      if(music)return putMusic(request,qAccount,uid,env,music[1],json);
      if(env.PI_GIFTS_NETWORK==='mainnet'&&['dmInbox','dmThread','dmSend','dmPhoto','dmBlock','dmBlockSync'].includes(input?.op))
        return directMessages(qAccount,uid,input,json,{env,mobile});
      if(notificationOps.includes(input?.op))
        return mobile||piNumbers?notificationAccount(qAccount,uid,mobile?'phone':'pi',input,json,{
          locale:input.locale==='en'?'en':'ar',db:env.PI_GIFTS_DB,
        }):json({error:'غير مصرح'},403);
      if(['pushRegister','pushUnregister'].includes(input?.op))
        return mobile?registerSocialPush(qAccount,uid,input,json):json({error:'الإشعارات متاحة في تطبيق الهاتف'},403);
      if(piPhoneOps.includes(input?.op)){
        if(env.PI_GIFTS_NETWORK!=='mainnet'||!(mobile||piNumbers))return json({error:'غير مصرح'},403);
        if(['phonePiCode','piPhonePair'].includes(input.op)&&env.WALLET_WRITE_RATE&&!(await env.WALLET_WRITE_RATE.limit({key:'pi-phone-notification:'+uid})).success)
          return json({error:'محاولات كثيرة، حاول لاحقاً'},429);
        return piPhoneAccount(qAccount,uid,mobile?'phone':'pi',input,json);
      }
      if(['piNotificationStatus','piNotificationEnable','piNotificationDisable'].includes(input?.op))
        return piNumbers?piNotificationSettings(qAccount,uid,input,env,json):json({error:'سجّل الدخول بحساب Pi'},403);
      if(input?.op==='musicList'&&env.PI_GIFTS_NETWORK==='mainnet')return musicList(qAccount,uid,env,json);
      if(typeof input?.op==='string'&&input.op.startsWith('viewerZero'))return piNumbers?viewerZeroAccount(env,uid,input,request):json({error:'غير متاح'},404);
      const editorEdition=piNumbers?'pi':nativeCommunityIdentity(token,uid,env.FIREBASE_PROJECT_ID)?'android':null;
      if(editPart)return editorEdition?receivePiShortPart(env,uid,request,editPart,editorEdition):json({error:'غير متاح'},404);
      if(editSource)return editorEdition?serveEditSource(env,uid,editorEdition,editSource[1],request):json({error:'غير متاح'},404);
      if(editPreview)return editorEdition?serveEditPreview(env,uid,editorEdition,editPreview[1],request):json({error:'غير متاح'},404);
      if(typeof input?.op==='string'&&input.op.startsWith('shortEdit'))
        return (mobile||piNumbers)&&editorEdition?shortEditAccount(qAccount,env,uid,input,editorEdition):json({error:'غير متاح'},404);
      if(piShortPart)return piNumbers ? receivePiShortPart(env,uid,request,piShortPart) : json({error:'غير متاح'},404);
      if(typeof input?.op==='string'&&input.op.startsWith('shortPi'))
        return piNumbers ? piShortAccount(qAccount,env,uid,input) : json({error:'غير متاح'},404);
      if(shortFile)return receiveShort(request,env.SHORT_VIDEOS,qAccount,uid,shortFile[1],json,env.CLIP_MEDIA);
      if(phoneTrialDiceOperations.includes(input?.op)){
        if(!mobile||!nativeCommunityIdentity(token,uid,env.FIREBASE_PROJECT_ID))return json({error:'غير مصرح'},403);
        if(input.op==='phoneTrialDicePlay'&&env.WALLET_WRITE_RATE&&!(await env.WALLET_WRITE_RATE.limit({key:'dice:'+uid})).success)
          return json({error:'محاولات الرهان كثيرة. حاول بعد دقيقة.'},429);
        return phoneTrialDiceAccount(qAccount,uid,env.CLIPI_OWNER_UID,input,json);
      }
      if(phoneWheelOperations.includes(input?.op)){
        if(!mobile)return json({error:'خيار غير متاح'},403);
        if(input.op==='phoneWheelBet'&&env.WALLET_WRITE_RATE&&!(await env.WALLET_WRITE_RATE.limit({key:'wheel:'+uid})).success)
          return json({error:'محاولات الرهان كثيرة. حاول بعد دقيقة.'},429);
        return phoneWheelAccount(qAccount,uid,input,json);
      }
      if(phoneTrialGrantOperations.includes(input?.op)){
        if(!mobile)return json({error:'غير مصرح'},403);
        return phoneTrialGrant(qAccount,uid,env.CLIPI_OWNER_UID,input,json);
      }
      if (['ownerDiamondLookup','ownerDiamondRecharge','ownerDiamondHistory','ownerDiamondDeductionLookup','ownerDiamondDeduct','ownerDiamondDeductionHistory'].includes(input?.op)) {
        if (!mobile || !nativeCommunityIdentity(token,uid,env.FIREBASE_PROJECT_ID)) return json({error:'غير مصرح'},403);
        return ownerDiamondRecharge(qAccount,uid,env.CLIPI_OWNER_UID,input,json);
      }
      if (['rechargeAgentAllocate','rechargeAgentAllocations','rechargeAgentTransfer','rechargeAgentTransfers','rechargeAgentRecipient'].includes(input?.op)) {
        if (!mobile || !nativeCommunityIdentity(token,uid,env.FIREBASE_PROJECT_ID)) return json({error:'غير مصرح'},403);
        return rechargeAgentStock(qAccount,uid,env.CLIPI_OWNER_UID,input,json);
      }
      if (['rechargeAgentAccessLookup','rechargeAgentAccessSet'].includes(input?.op)) {
        if (!mobile || !nativeCommunityIdentity(token,uid,env.FIREBASE_PROJECT_ID)) return json({error:'غير مصرح'},403);
        return rechargeAgentAccess(qAccount,uid,env.CLIPI_OWNER_UID,input,json);
      }
      if (['rechargeAgentList','rechargeAgentAdd'].includes(input?.op)) {
        if (!mobile || !nativeCommunityIdentity(token,uid,env.FIREBASE_PROJECT_ID)) return json({error:'غير مصرح'},403);
        return rechargeAgentAccount(qAccount,uid,env.CLIPI_OWNER_UID,input,json);
      }
      if(input?.op==='arenaFpsOnline')return clipiFpsAccount({q:qAccount,env,uid,input,verified:piNumbers,mobile});
      if(['arenaPublicProfile','arenaPublicEquip','arenaPublicLeaderboard','arenaPublicQueue','arenaPublicTicket'].includes(input?.op))return standaloneArenaAccount({q:qAccount,env,uid,input,verified:piNumbers,mobile,arenaEnabled,arenaLeaderboard,arenaProfileOperation,arenaSelection,geometryVersion:ARENA_GEOMETRY_VERSION});
      if(androidArenaAccountOps.includes(input?.op)){
        if(env.PI_GIFTS_NETWORK!=='mainnet'||!mobile||!nativeCommunityIdentity(token,uid,env.FIREBASE_PROJECT_ID)||!validAndroidArcadeSession(token,identity,uid)||!await walletAppCheck(request,env))return json({error:'ARENA_UNAVAILABLE'},403);
        return androidArenaAccount({q:qAccount,env,uid,input,verified:true,mobile:true,arenaEnabled:androidArenaEnabled,arenaLeaderboard:androidArenaLeaderboard,arenaProfileOperation:androidArenaProfile,arenaSelection:androidArenaSelection,arenaInvitationInbox:androidArenaInvitationInbox,dismissArenaInvitation:androidArenaDismissInvite,geometryVersion:ARENA_GEOMETRY_VERSION});
      }
      if(['arcadeProgress','arcadeStageClear'].includes(input?.op))return arcadeProgressAccount(qAccount,uid,input,json,piNumbers||(env.PI_GIFTS_TESTNET==='1'&&verifiedPlayer(identity,token)),mobile);
      if(typeof input?.op==='string'&&input.op.startsWith('premium'))return premiumAccount(qAccount,uid,input,env,json,piNumbers,mobile);
      if(input?.op==='shortOfficialState'||input?.op==='shortOfficialFollow'){
        const owner=(await qAccount('SELECT uid FROM public_numbers WHERE number=? AND cost=0','9056366').first())?.uid;
        if(!owner)return json({available:false});
        if(await sameAccountOwner(qAccount,uid,owner))return json({available:false,ownProfile:true});
        const op=input.op==='shortOfficialFollow'?'shortProfileFollow':'shortProfileSocial';
        const result=await shortAccount(qAccount,uid,{op,owner,following:true,profile:input.profile},json,true);
        if(!result.ok)return result;
        return json({available:true,following:(await result.json()).following});
      }
      if(input?.op==='shortFriend'||input?.op==='shortProfileSocial'||input?.op==='shortProfileFollow'){
        const q=qAccount;
        if(typeof input.owner==='string'&&input.owner.startsWith('pi:')&&
           await q('SELECT 1 FROM pi_account_deletion WHERE uid=?',input.owner).first())
          return json({error:'الحساب غير موجود'},404);
        const result=await shortAccount(q,uid,input,json,env.PI_GIFTS_NETWORK==='mainnet',mobile,piNumbers);
        if(!result.ok)return result;
        const owner=input.owner??uid;
        const [premium,portrait,verifiedAccount,looks]=await Promise.all([
          premiumAppearance(q,owner,env.CLIPI_OWNER_UID,piNumbers),
          q(`SELECT COALESCE(NULLIF((SELECT avatar FROM short_profile WHERE uid=? AND avatar<>'👤'),''),
            NULLIF((SELECT avatar FROM gift_avatar WHERE uid=?),'')) AS avatar,
            EXISTS(SELECT 1 FROM pi_profile_photo WHERE uid=?) AS avatarManaged`,owner,owner,owner).first(),
          isOwnerVerifiedAccount(q,owner),
          ownerCosmeticLooks(q,[owner],mobile?'phone':'pi',env.CLIPI_OWNER_UID)
        ]);
        return json({...await result.json(),premium:{...premium,...looks.get(owner)},verifiedAccount,avatar:portrait?.avatar??'',...(portrait?.avatarManaged?{avatarManaged:true}:{})});
      }
      if(['eventCreate','eventCancel','eventList','eventRemind','eventSeen'].includes(input?.op))return liveProgram(qAccount,uid,input,json);
      if(input?.op==='roomNumber'||input?.op==='findRoomNumber'){
        if(input.op==='findRoomNumber'&&(typeof input.number!=='string'||!/^\d{7,15}$/.test(input.number)))return json({error:'معرّف غير صالح'},400);
        const q=qAccount;
        const numberBase=1000000;
        const room=input.op==='roomNumber'?input.room:
          (await q('SELECT room FROM room_public_number WHERE number=?',Number(input.number)-numberBase).first())?.room;
        if(typeof room!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(room))return json({error:'الغرفة غير متاحة'},404);
        if(room!==helpRoomId){
          const target='https://firestore.googleapis.com/v1/projects/'+encodeURIComponent(env.FIREBASE_PROJECT_ID)+'/databases/(default)/documents/rooms/'+room;
          const doc=await fetch(target,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(8000)});
          if(!doc.ok||(await doc.json()).fields?.status?.stringValue!=='open')return json({error:'الغرفة غير متاحة'},404);
        }
        if(input.op==='findRoomNumber')return json({room});
        let entry=await q('SELECT number FROM room_public_number WHERE room=?',room).first();
        if(!entry){
          await q('INSERT INTO room_public_number(room) VALUES(?) ON CONFLICT(room) DO NOTHING',room).run();
          entry=await q('SELECT number FROM room_public_number WHERE room=?',room).first();
        }
        return json({number:String(numberBase+entry.number)});
      }
      if(input?.op==='roomCover'&&input.room===helpRoomId){
        if(env.PI_GIFTS_NETWORK!=='mainnet')return json({error:'الغرفة غير متاحة'},404);
        return saveHelpCover(qAccount,helpRoomId,uid,env.CLIPI_OWNER_UID,input.image,json);
      }
      if(input?.op==='roomTag'||input?.op==='roomCover'){
        if(typeof input.room!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(input.room))return json({error:'طلب غير صالح'},400);
        const target='https://firestore.googleapis.com/v1/projects/'+encodeURIComponent(env.FIREBASE_PROJECT_ID)+'/databases/(default)/documents/rooms/'+input.room;
        const doc=await fetch(target,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(8000)});
        if(!doc.ok)return json({error:'الغرفة غير متاحة'},doc.status===404?404:403);
        const fields=(await doc.json()).fields;
        if(fields?.ownerUid?.stringValue!==uid||fields.status?.stringValue!=='open')return json({error:'غير مصرح'},403);
        const q=qAccount;
        if(input.op==='roomCover')return saveCover(q,input.room,uid,fields,input.image,json);
        return tagRoom(q,uid,input.room,input,json);
      }
      if(['roomInviteInbox','dismissRoomInvite'].includes(input?.op))
        return invitationInbox(qAccount,uid,input,json,piNumbers&&arenaEnabled(env));
      if(input?.op==='hostLevels'){
        const owner=input.owner??uid;
        if(typeof owner!=='string'||!owner||owner.length>128)return json({error:'الحساب غير صالح'},400);
        const q=qAccount;
        return json(await q(`SELECT
          (SELECT COALESCE(SUM(cost),0) FROM room_real_support WHERE recipient=?) AS received,
          (SELECT COALESCE(SUM(cost),0) FROM room_real_support WHERE sender=?) AS sent`,owner,owner).first());
      }
      if(input?.op==='myRoomContinuations'){
        const q=qAccount;
        return json({links:(await q('SELECT previous,session FROM room_continuation WHERE owner=?',uid).all()).results});
      }
      if(typeof input?.op==='string'&&input.op.startsWith('table'))return profileTables(qAccount,uid,input,json,mobile);
      if(typeof input?.op==='string'&&input.op.startsWith('trial'))return trialAccount(qAccount,uid,env.CLIPI_OWNER_UID,input,json,Date.now(),mobile);
      if(input?.op==='piFamily'){
        if(mobile||env.PI_GIFTS_NETWORK!=='mainnet'||!['family','familyCreate','familyJoin','familyDecision','familyLeave','familyNotice'].includes(input.action))
          return json({error:'خيار غير متاح'},403);
        return phoneProfileCommunity(qAccount,uid,input,json,Date.now(),true);
      }
      if(['phoneProfileCommunity','piProfileCommunity'].includes(input?.op)){
        const piCommunity=input.op==='piProfileCommunity';
        if(piCommunity?(mobile||env.PI_GIFTS_NETWORK!=='mainnet'):!mobile)return json({error:'خيار غير متاح'},403);
        if(input.action==='momentPost'&&await hasLimit(qAccount,uid,'limitComment',env.CLIPI_OWNER_UID))
          return json({error:'النشر غير متاح لهذا الحساب'},403);
        if(input.action==='momentReport'){
          if(!Number.isSafeInteger(input.id)||input.id<1)return json({error:'اللحظة غير متاحة'},404);
          const moment=await qAccount(`SELECT m.id,m.uid,m.body FROM phone_moment m WHERE m.id=? AND m.uid<>?
            AND NOT EXISTS(SELECT 1 FROM direct_block b WHERE b.blocked=1
              AND ((b.uid=? AND b.peer=m.uid) OR (b.peer=? AND b.uid=m.uid)))`,input.id,uid,uid,uid).first();
          if(!moment)return json({error:'اللحظة غير متاحة'},404);
          return supportCase(qAccount,uid,env.CLIPI_OWNER_UID,{op:'caseCreate',kind:'help',id:input.nonce,
            subject:'لحظة '+moment.id+' · '+moment.uid,detail:moment.body.slice(0,400)},json);
        }
        return phoneProfileCommunity(qAccount,uid,input,json,Date.now(),piCommunity);
      }
      if([agencyBroadcastOperation,'hostCenterReport'].includes(input?.op)){
        if(!mobile&&env.PI_GIFTS_NETWORK!=='mainnet')return json({error:'خيار غير متاح'},403);
        return agencyBroadcastReport(qAccount,uid,input,json,Date.now(),!mobile);
      }
      if(agencyJoinOperations.includes(input?.op)){
        if(!mobile&&env.PI_GIFTS_NETWORK!=='mainnet')return json({error:'خيار غير متاح'},403);
        return agencyMembership(qAccount,uid,input,json,!mobile);
      }
      if(typeof input?.op==='string'&&input.op.startsWith('agency'))return agencyAccount(qAccount,uid,env.CLIPI_OWNER_UID,input,json);
      if(input?.op==='shortDelete')return deleteShort(qAccount,uid,input.clip,json,env.SHORT_VIDEOS,env.CLIP_MEDIA,{
        mobile,allowAppOwner:mobile||env.PI_GIFTS_NETWORK==='mainnet',configuredOwnerUid:env.CLIPI_OWNER_UID,piBucket:env.PI_SHORTS_PRIVATE,
      });
      if(input?.op==='shortAndroidStatus')return mobile?shortAndroidStatus(qAccount,uid,input.clip,json,Boolean(env.CLIPI_STREAM)):json({error:'غير متاح'},404);
      if(typeof input?.op==='string'&&input.op.startsWith('short')){
        // New Pi videos must use authenticated raw-upload reservations. The
        // legacy direct-media route may still finish previously prepared IDs;
        // photo albums and Android preparation are not part of this quota.
        if(piNumbers&&input.op==='shortPrepare'&&input.photos==null)
          return json({error:'حدّث كليبي لرفع الفيديو بالطريقة الآمنة الجديدة.',code:'PI_SHORT_UPLOAD_REQUIRED'},409);
        const adaptive=Boolean(piNumbers&&env.CLIPI_STREAM&&input.adaptive===true);
        if(input.op==='shortSeriesOpen')return openSeriesClip(qAccount,env,uid,input);
        if(input.op==='shortState'||input.op==='shortWatch'){
          const info=await seriesClipInfo(qAccount,env,input.clip);
          if(info){
            if(!await seriesCardVisible(qAccount,info,uid))return json({error:'Not found'},404);
            if(input.op==='shortState')return json(seriesCard(env,{id:info.id,owner:info.owner,title:info.title,views:info.views},uid,info.slot));
            if(uid!==env.VIEWER_ZERO_FOUNDER_UID)return json({error:'Not found'},404);
            if(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(input.visit||'')||typeof input.finished!=='boolean')return json({error:'Invalid request'},400);
            await qAccount(`INSERT INTO short_visit VALUES(?,?,?,?) ON CONFLICT(clip,uid,visit)
              DO UPDATE SET finished=MAX(short_visit.finished,excluded.finished)`,info.id,uid,input.visit,Number(input.finished)).run();
            return json({recorded:true,views:(await qAccount('SELECT COUNT(*) views FROM short_visit WHERE clip=?',info.id).first()).views});
          }
        }
        const shortsResponse=await shortAccount(qAccount,uid,input,json,Boolean(env.CLIP_MEDIA || env.SHORT_VIDEOS),mobile,piNumbers,adaptive,{
          actorName:identity.displayName,resolveNames:uids=>publicReactionNames(env,uids)
        });
        return seriesCatalogResponse(qAccount,env,uid,input,shortsResponse);
      }
      if(input?.op==='externalStoreAccount'&&input.store==='PLAY_STORE'&&!mobile)
        return json({error:'الشراء عبر Google Play متاح في تطبيق أندرويد'},403);
      if(['externalCreate','externalOrders','externalStoreAccount'].includes(input?.op))return accountCheckout(env,uid,input,new URL(request.url).origin);
      if(['caseCreate','caseList','caseQueue','caseReviewed','caseReply','caseDecision','caseLift'].includes(input?.op)){
        const readLegacy=async(room,id,reportedUid)=>{
          if(!/^[a-zA-Z0-9_-]{1,128}$/.test(room)||typeof id!=='string'||!/^[a-zA-Z0-9_-]{1,128}$/.test(id))return null;
          const doc=await fetch('https://firestore.googleapis.com/v1/projects/'+encodeURIComponent(env.FIREBASE_PROJECT_ID)+'/databases/(default)/documents/rooms/'+room+'/messages/'+id,
            {headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(8000)});
          if(!doc.ok)return null;
          const fields=(await doc.json()).fields;
          return fields?.userUid?.stringValue===reportedUid?{target:reportedUid,excerpt:fields.text?.stringValue||''}:null;
        };
        const result=await supportCase(qAccount,uid,env.CLIPI_OWNER_UID,input,json,readLegacy);
        if(result.ok&&input.op==='caseDecision'&&input.action==='suspend'){
          const sanction=await qAccount("SELECT target FROM case_action WHERE case_id=? AND action='suspend' AND lifted_by IS NULL AND sessions_synced=0",input.id).first();
          if(!sanction||await isAppOwner(qAccount,sanction.target,env.CLIPI_OWNER_UID))return result;
          const sessions=await qAccount(`SELECT m.room,m.uid FROM room_member m JOIN case_action a ON a.target=m.uid
            WHERE a.case_id=? AND a.action='suspend' AND a.lifted_by IS NULL AND m.seen>=unixepoch()-90`,input.id).all();
          const closed=await Promise.allSettled([revokeAccountSessions(env,sanction.target),
            ...sessions.results.map(m=>removeParticipant(env,'clipi:web:'+m.room,m.uid,uid))]);
          if(closed.some(item=>item.status==='rejected'))return json({error:'تم إيقاف الحساب. أعد محاولة إنهاء الجلسات.'},503);
          await qAccount("UPDATE case_action SET sessions_synced=1 WHERE case_id=? AND action='suspend' AND lifted_by IS NULL",input.id).run();
        }
        return result;
      }
      if(input?.op==='walletPocket'){
        if(!mobile||!nativeCommunityIdentity(token,uid,env.FIREBASE_PROJECT_ID))
          return json({error:'غير مصرح'},403);
        const {diamonds,receivedDiamonds,purchases,history}=await readWallet(qAccount,uid,env.CLIPI_OWNER_UID,true);
        const trial=input.trialDiamonds===true?await qAccount(`SELECT ${phoneTrialBalance} AS trialDiamonds,
          (SELECT COALESCE(SUM(cost),0) FROM phone_trial_gift WHERE recipient=?) AS trialReceived`,uid,uid,uid,uid).first():null;
        return json({diamonds,receivedDiamonds,purchases,...trial,history:history.map(({receipt,gift,cost,host,sender,room})=>
          ({receipt,gift,cost,host,sender,room}))});
      }
      if(['walletManageDevice','walletOverview','walletRead','walletSavePin','walletExchangePoints'].includes(input?.op)){
        const readOnly=input.op==='walletManageDevice'&&['securityStatus','securityRead'].includes(input.device?.op);
        if(!mobile||!nativeCommunityIdentity(token,uid,env.FIREBASE_PROJECT_ID))
          return json({error:'غير مصرح'},403);
        if(!env.WALLET_RECOVERY)return json({error:'خدمة حماية المحفظة غير متاحة حالياً.'},503);
        if(JSON.stringify(input).length>3000||
           (input.op==='walletManageDevice'&&(!input.device||typeof input.device!=='object'||Array.isArray(input.device))))
          return json({error:'طلب محفظة غير صالح.'},400);
        const claims=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(
          token.split('.')[1].replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))));
        if(!Number.isSafeInteger(claims.auth_time)||
           (identity.validSince&&claims.auth_time<Number(identity.validSince)))
          return json({error:'انتهت جلسة الدخول.'},401);
        if(!readOnly&&input.op!=='walletRead'&&input.op!=='walletOverview'&&env.WALLET_WRITE_RATE){
          const {success}=await env.WALLET_WRITE_RATE.limit({key:uid});
          if(!success)return Response.json({error:'محاولات المحفظة كثيرة. حاول بعد دقيقة.'},
            {status:429,headers:{'Retry-After':'60','Cache-Control':'no-store'}});
        }
        const pinOnly=input.op==='walletManageDevice'&&['securitySetPin','securityUnlockPin'].includes(input.device?.op);
        const attested=!readOnly&&await walletAppCheck(request,env);
        if(!readOnly&&!pinOnly&&!attested)
          return json({error:'تعذّر التحقق من نسخة كليبي.'},403);
        const role=claims.clipiOwner===true?'owner':claims.clipiAgent===true?'agent':'host';
        const stub=env.WALLET_RECOVERY.get(env.WALLET_RECOVERY.idFromName(uid));
        const isOverview=input.op==='walletOverview';
        const exchanging=input.op==='walletExchangePoints';
        const walletInput=(isOverview||exchanging)?{op:'walletRead',deviceGrant:input.deviceGrant}:input;
        const result=await stub.fetch('https://wallet.internal/',{method:'POST',
          body:JSON.stringify({uid,role,authTime:claims.auth_time,emailVerified:identity.emailVerified===true,attested,input:walletInput})});
        if(exchanging&&result.ok)return exchangePhoneGiftPoints(qAccount,uid,input.nonce,json,input.points);
        if(isOverview&&result.ok)return json(await readWallet(qAccount,uid,env.CLIPI_OWNER_UID,true));
        const resultBody=await result.json();
        if(result.ok&&input.device?.op==='securityRead'){
          const owner=await isAppOwner(qAccount,uid,env.CLIPI_OWNER_UID);
          resultBody.giftEarnings=await readPhoneGiftEarnings(qAccount,uid,owner);
        }
        return json(resultBody,result.status);
      }
      if(['hostEarnings','saveReceivingMethod','linkReceivingContact','requestWithdrawalReview'].includes(input?.op)){
        if(mobile&&(!nativeCommunityIdentity(token,uid,env.FIREBASE_PROJECT_ID)||!await walletAppCheck(request,env)))
          return json({error:'تعذّر التحقق من نسخة كليبي.'},403);
        return hostEarnings(qAccount,uid,input,json,env,identity,mobile);
      }
      if(input?.op==='piPurchaseHistory'&&env.PI_GIFTS_NETWORK==='mainnet'){
        const page=input.page??0;
        if(!Number.isSafeInteger(page)||page<0||page>1000000)return json({error:'طلب غير صالح'},400);
        return json(await readPiPurchaseHistory(qAccount,uid,page));
      }
      if(['dailyLoginReward','claimDailyLoginReward'].includes(input?.op)){
        if(mobile||env.PI_GIFTS_NETWORK!=='mainnet')return json({error:'خيار غير متاح'},403);
        const claiming=input.op==='claimDailyLoginReward';
        if(claiming&&(typeof input.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(input.date)))
          return json({error:'طلب غير صالح'},400);
        const reward=await dailyLoginReward(qAccount,uid,claiming?input.date:null);
        if(claiming&&input.date!==reward.date)return json({error:'تغيّر يوم المكافأة. حاول مجددًا.'},409);
        return json(reward);
      }
      if(['wallet','linkHostWallet','unlinkHostWallet','saveHostWalletDraft'].includes(input?.op)){
        const q=qAccount;
        if(input.op==='unlinkHostWallet'){
          if(mobile||!uid.startsWith('pi:'))return json({error:'Pi account required'},403);
          return unlinkHostWallet(env.PI_GIFTS_DB,uid,input.walletAddress,json);
        }
        if(input.op==='saveHostWalletDraft'){
          if(mobile||!uid.startsWith('pi:'))return json({error:'Pi account required'},403);
          const address=input.walletAddress;
          if(typeof address!=='string'||!/^G[A-Z2-7]{55}$/.test(address))return json({error:'Invalid wallet address'},400);
          await q('INSERT INTO host_pi_wallet_draft(uid,address) VALUES(?,?) ON CONFLICT(uid) DO UPDATE SET address=excluded.address',uid,address).run();
          return json({pending:true});
        }
        if(input.op==='linkHostWallet'){
          if(mobile||!uid.startsWith('pi:'))return json({error:'Pi account required'},403);
          return linkHostWallet(q,uid,uid,input.accessToken,json,env,input.walletAddress,input.replaceWallet===true);
        }
        const wallet=await readWallet(q,uid,env.CLIPI_OWNER_UID,mobile);
        const moralBalance=!mobile&&env.PI_GIFTS_NETWORK==='mainnet'?
          await (wallet.ownerBox?moralSupportBalance(q,uid,env.CLIPI_OWNER_UID):interactiveBalance(q,uid)):null;
        const draft=await q('SELECT address FROM host_pi_wallet_draft WHERE uid=?',uid).first();
        return json({...wallet,...(moralBalance===null?{}:{moralBalance}),walletDraftAddress:draft?.address??null});
      }
      if(!input||!['read','buy','equip','customNumberQuote','ownerChangePublicNumber'].includes(input.op))return json({error:'طلب غير صالح'},400);
      const q=qAccount;
      const phoneNumbers=mobile||androidNumberStore;
      const androidOwner=androidNumberStore&&await isAppOwner(q,uid,env.CLIPI_OWNER_UID);
      const result=await account(q,uid,input,100+(env.CLIPI_OWNER_UID===uid?100000000:0),json,phoneNumbers,
        env.PI_GIFTS_NETWORK==='mainnet'&&!phoneNumbers,androidOwner);
      if(androidNumberStore&&result.ok)
        return json({...await result.json(),canReviewPlayMarkets:androidOwner,canChangeOwnerNumber:androidOwner});
      return result;
    }
    if (env.CLIPI_APP && request.method === 'GET') {
      const legacyTestRooms=env.PI_GIFTS_TESTNET==='1'&&env.PI_GIFTS_NETWORK!=='mainnet';
      if (path==='/delete-account'||(legacyTestRooms?['/clipi','/clipi/']:['/','/room','/room/']).includes(path))
        return env.CLIPI_APP.fetch(new URL('/index.html', request.url));
      if (/^\/game-art\/(welcome|ludo|jackaroo|pool)\.jpg$/.test(path)) return env.CLIPI_APP.fetch(request);
      if (['/privacy','/terms','/android-delete-account'].includes(path)) return env.CLIPI_APP.fetch(new URL(path+'.html',request.url));
      if (['/clipi-app.js','/clipi-app.css','/clipi-policy-links.js','/photo-encoder-v1.js','/clipi-music-mix.js'].includes(path))return env.CLIPI_APP.fetch(request);
    }
    if (path==='/auth/pi'||path==='/auth/pi/original')return piLogin(request,env,json);
    if (path==='/auth/pi/link-preview'||path==='/auth/pi/link-confirm')return json({error:'Pi and Android sign in separately'},410);
    if (path.startsWith('/pi-gifts/')) return piGifts(request, env, json);
    if (path === '/validation-key.txt' && ['GET', 'HEAD'].includes(request.method)) {
      const key = env.PI_DOMAIN_VALIDATION_KEY?.trim();
      if (!key) return json({ error: 'Not found' }, 404);
      return new Response(request.method === 'HEAD' ? null : key, {
        headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
      });
    }
    if (request.method === 'GET' && (path === '/room' || path === '/room/' || (path === '/' && env.CLIPI_WEB_ENTRY === 'room'))) {
      const page = env.PI_ROOM_LOGIN === '1' ? roomPage.replace('<main>', '<body data-pi-login="1"><main>').replace('<script type="module">', piSdk + '<script type="module">') : roomPage;
      return new Response(page.replace('<p>الدفع التجريبي قيد الإعداد.</p>',
        '<p><a style="color:#ffe39a" href="https://clipi-mainnet.liddawiw.workers.dev/">افتح كليبي على الشبكة الرئيسية لإرسال هدايا بالماس المشترى</a></p>'), {
        headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' },
      });
    }
    if (path === '/' && request.method === 'GET') return json({ service: 'clipi-livekit' });
    if (!['/room-control','/token', '/remove-guest', '/close-room'].includes(path) || request.method !== 'POST') return json({ error: 'Not found' }, 404);
    if (!env.FIREBASE_PROJECT_ID || !env.LIVEKIT_API_KEY || !env.LIVEKIT_API_SECRET ||
        !/^wss:\/\/[^/]+\/?$/.test(env.LIVEKIT_URL ?? '')) {
      return json({ error: 'Service configuration incomplete' }, 503);
    }

    const authorization = request.headers.get('Authorization');
    const match = /^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/.exec(authorization ?? '');
    if (!match || authorization.length > 8192) return json({ error: 'Unauthorized' }, 401);

    let roomId, uid, visit, input;
    try {
      const maxBytes=path==='/room-control'?625000:4096;
      input=JSON.parse(await boundedRequestText(request,maxBytes));
      ({ roomId, uid, visit } = input);
    } catch(error) {
      return error instanceof RequestBodyTooLarge
        ?json({ error: 'Request too large' }, 413):json({ error: 'Invalid request' }, 400);
    }
    if(mobile&&communityPath(path,input)!==requestedPath)return json({error:'غير مصرح'},403);
    if (typeof roomId !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(roomId)) {
      return json({ error: 'Invalid room' }, 400);
    }

    try {
      const project = env.FIREBASE_PROJECT_ID;
      const official=roomId===helpRoomId;
      let fields, verifiedUid,verifiedCreatedAt;
      if(official){
        if(env.PI_GIFTS_NETWORK!=='mainnet')return json({error:'Room unavailable'},404);
        if(!['/token','/room-control'].includes(path))return json({error:'غرفة المساعدة دائمة'},403);
        if(!input.session)return json({error:'جلسة غير صالحة'},403);
        const lookup=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+firebaseWebApiKey,{
          method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:match[1]}),signal:AbortSignal.timeout(8000)
        });
        if(!lookup.ok)return json({error:'تعذّر التحقق من الحساب'},[400,401,403].includes(lookup.status)?401:502);
        const verified=(await lookup.json()).users?.[0];
        verifiedUid=verified?.localId;verifiedCreatedAt=verified?.createdAt;
        if(!verifiedUid)return json({error:'Unauthorized'},401);
        fields={type:{stringValue:'audio'},status:{stringValue:'open'},ownerUid:{stringValue:''},name:{stringValue:helpRoomName}};
      }else{
        const roomResponse = await fetch(
          `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(project)}/databases/(default)/documents/rooms/${roomId}`,
          { headers: { Authorization: authorization }, signal: AbortSignal.timeout(8000) },
        );
        if ([401, 403].includes(roomResponse.status)) return json({ error: 'Unauthorized' }, 401);
        if (roomResponse.status === 404) return json({ error: 'Room unavailable' }, 404);
        if (!roomResponse.ok) return json({ error: 'Room lookup failed' }, 502);
        fields=(await roomResponse.json()).fields;
      }
      // Both paths validate this Firebase ID token before trusting any of its claims.
      const part = match[1].split('.')[1].replaceAll('-', '+').replaceAll('_', '/');
      const claims = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(part), c => c.charCodeAt(0))));
      if ((official && verifiedUid!==claims.sub) || claims.aud !== project || claims.iss !== `https://securetoken.google.com/${project}` ||
          typeof claims.sub !== 'string' || !claims.sub || claims.sub.length > 128) {
        return json({ error: 'Unauthorized' }, 401);
      }
      if(mobile&&!nativeCommunityIdentity(match[1],claims.sub,project))return json({error:'غير مصرح'},403);
      if(env.PI_GIFTS_NETWORK==='mainnet'&&!mobile&&!verifiedPlayer({localId:claims.sub},match[1]))
        return json({error:'سجّل الدخول بحساب Pi'},403);
      if(env.PI_GIFTS_NETWORK==='mainnet'){
        const q=await roomStore(env.PI_GIFTS_DB);
        if(!await admitted(q,claims.sub,verifiedCreatedAt)){
          const check=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+firebaseWebApiKey,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:match[1]}),signal:AbortSignal.timeout(8000)});
          if(!check.ok)return json({error:'تعذّر التحقق من الحساب'},check.status===400?401:502);
          const identity=(await check.json()).users?.[0];
          if(identity?.localId!==claims.sub)return json({error:'سجل الدخول'},401);
          if(!await admitted(q,claims.sub,identity.createdAt))return ageError('AGE_REQUIRED',json);
        }
        const blocked=await suspendedAccounts(q,env.CLIPI_OWNER_UID,claims.sub,fields?.ownerUid?.stringValue||'');
        if(blocked.includes(claims.sub))return suspensionResponse(json);
        if(blocked.length)return json({error:'انتهى البث'},404);
      }
      const type = fields?.type?.stringValue;
      const status = fields?.status?.stringValue;
      if(path==='/room-control'&&env.PI_GIFTS_NETWORK==='mainnet'&&['resumeBroadcast','currentBroadcast'].includes(input.op)){
        if(!['audio','video'].includes(type)||status!=='closed')return json({error:'الغرفة ليست مغلقة'},409);
        const q=await roomStore(env.PI_GIFTS_DB);
        const owner=fields.ownerUid?.stringValue;
        if(input.op==='resumeBroadcast'){
          if(!owner||owner!==claims.sub)return json({error:'لصاحب الغرفة فقط'},403);
          if(await hasLimit(q,claims.sub,'limitLive',env.CLIPI_OWNER_UID))return json({error:limitedLive},403);
          return json({session:await reserveBroadcast(q,roomId,owner)});
        }
        const root=await rootFor(q,roomId);
        const next=await q('SELECT c.session FROM room_continuation c JOIN room_host h ON h.room=c.session AND h.uid=c.owner WHERE c.owner=? AND c.root=? ORDER BY c.rowid DESC LIMIT 1',owner,root).first();
        return json({session:next?.session||null});
      }
      if (!['audio', 'video'].includes(type) || status !== (path === '/close-room' ? 'closed' : 'open')) {
        return json({ error: 'Room unavailable' }, 404);
      }

      if(env.PI_GIFTS_NETWORK==='mainnet'&&(path==='/token'||path==='/room-control')&&
        await isOwnerClosedRoom(await roomStore(env.PI_GIFTS_DB),roomId))
        return json({error:'الغرفة مغلقة'},410);
      const host = fields.ownerUid?.stringValue === claims.sub;
      const guests = fields.stageGuests?.mapValue?.fields ?? {};
      const enhanced = env.PI_GIFTS_NETWORK==='mainnet' && Boolean(input.session);
      const liveRoom = enhanced ? 'clipi:web:'+roomId : 'clipi-'+roomId;
      const now = Math.floor(Date.now()/1000);
      async function mediaToken(publisher,micAllowed=true,cameraAllowed=true){
        const video={roomJoin:true,room:liveRoom,canSubscribe:true,canPublish:publisher,canPublishData:false};
        if(publisher){
          video.canPublishSources=type==='audio'?['microphone']:[...(micAllowed?['microphone']:[]),...(cameraAllowed?['camera']:[])];
          if(!video.canPublishSources.length)video.canPublish=false;
          if(enhanced&&host&&micAllowed)video.canPublishSources.push('screen_share_audio');
        }
        const token=await signToken(env,{iss:env.LIVEKIT_API_KEY,sub:claims.sub,nbf:now-5,exp:now+120,video});
        return {serverUrl:env.LIVEKIT_URL,token,canPublish:publisher};
      }
      // Read-only secondary media session for a verified active PK audience member.
      if(path==='/room-control'&&input.op==='pkMedia'&&env.PI_GIFTS_NETWORK==='mainnet'){
        if(type!=='video'||typeof input.session!=='string')return json({error:'Forbidden'},403);
        const q=await roomStore(env.PI_GIFTS_DB);
        const member=await q('SELECT uid FROM room_member WHERE room=? AND uid=? AND visit=? AND banned=0 AND seen>=?',roomId,claims.sub,input.session,now-90).first();
        if(!member)return json({error:'Forbidden'},403);
        const pk=await q("SELECT * FROM pk_challenge WHERE id=? AND state='active' AND expires>? AND (fromRoom=? OR toRoom=?)",String(input.id||''),now,roomId,roomId).first();
        if(!pk)return json({error:'PK unavailable'},409);
        const other=pk.fromRoom===roomId?pk.toRoom:pk.fromRoom;
        const otherUid=pk.fromRoom===roomId?pk.toUid:pk.fromUid;
        const online=await q('SELECT uid FROM room_member WHERE room=? AND uid=? AND banned=0 AND seen>=?',other,otherUid,now-90).first();
        const policy=await q('SELECT length(pin)>0 AS protected FROM room_policy WHERE room=?',other).first();
        if(!online||policy?.protected||await isSuspended(q,otherUid,env.CLIPI_OWNER_UID))return json({error:'PK stream unavailable'},409);
        if(await q('SELECT 1 FROM room_member WHERE room=? AND uid=? AND banned=1',other,claims.sub).first())return json({error:'أنت محظور من هذه الغرفة'},403);
        const identity='pk-view-'+crypto.randomUUID();
        const token=await signToken(env,{iss:env.LIVEKIT_API_KEY,sub:identity,nbf:now-5,exp:now+120,video:{roomJoin:true,room:'clipi:web:'+other,canSubscribe:true,canPublish:false,canPublishData:false}});
        return json({serverUrl:env.LIVEKIT_URL,token,uid:otherUid});
      }
      const androidArenaAttested=path==='/room-control'&&androidArenaRoomOps.includes(input.op)?mobile&&await walletAppCheck(request,env):false;
      if(path==='/room-control'&&androidArenaRoomOps.includes(input.op)){
        if(!androidArenaAttested)return json({error:'ARENA_UNAVAILABLE'},403);
        const lookup=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+firebaseWebApiKey,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:match[1]}),signal:AbortSignal.timeout(8000)});
        if(!lookup.ok||!validAndroidArcadeSession(match[1],(await lookup.json()).users?.[0],claims.sub))return json({error:'ARENA_UNAVAILABLE'},403);
      }
      let admission;
      if (env.PI_GIFTS_NETWORK==='mainnet' && (path==='/token'||path==='/room-control')){
        const disconnect=identity=>removeParticipant(env,liveRoom,identity,claims.sub);
        const updateParticipant=(identity,sources)=>manageParticipant(env,liveRoom,identity,claims.sub,{
          canSubscribe:true,canPublish:sources.length>0,canPublishData:false,canPublishSources:sources
        });
        const sampleParticipant=enhanced?async()=>{
          const token=await signToken(env,{iss:env.LIVEKIT_API_KEY,sub:claims.sub,nbf:now-5,exp:now+30,video:{roomAdmin:true,room:liveRoom}});
          const origin=new URL(env.LIVEKIT_URL.replace('wss:','https:')).origin;
          const response=await fetch(origin+'/twirp/livekit.RoomService/GetParticipant',{
            method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
            body:JSON.stringify({room:liveRoom,identity:claims.sub}),signal:AbortSignal.timeout(4000)
          });
          return response.ok?response.json():null;
        }:null;
        const notifyGift=enhanced?async event=>{
          const token=await signToken(env,{iss:env.LIVEKIT_API_KEY,sub:claims.sub,nbf:now-5,exp:now+30,video:{roomAdmin:true,room:liveRoom}});
          const origin=new URL(env.LIVEKIT_URL.replace('wss:','https:')).origin;
          const data=btoa(String.fromCharCode(...encoder.encode(JSON.stringify(event))));
          await fetch(origin+'/twirp/livekit.RoomService/SendData',{
            method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
            body:JSON.stringify({room:liveRoom,data,kind:0,topic:'clipi.gift'}),signal:AbortSignal.timeout(2000)
          });
        }:null;
        admission=await roomControls({env,input,mobile,androidArenaAttested,sampleParticipant,notifyGift,waitUntil:context?.waitUntil?.bind(context),accountChecked:true,room:roomId,user:claims.sub,host,ownerUid:fields.ownerUid?.stringValue,type,path,json,disconnect,updateParticipant,mediaToken,roomTitle:fields.name?.stringValue||''});
        if(admission instanceof Response)return admission;
      }
      if (path !== '/token') {
        if (!host) return json({ error: 'Forbidden' }, 403);
        const closing = path === '/close-room';
        if(closing&&env.PI_GIFTS_NETWORK==='mainnet'){
          const q=await roomStore(env.PI_GIFTS_DB);
          await env.PI_GIFTS_DB.batch([
            q('UPDATE broadcast_invite SET dismissed=1 WHERE room=? AND dismissed=0',roomId),
            q(`UPDATE pk_challenge SET state=CASE WHEN state='pending' THEN 'cancelled' ELSE 'finished' END,expires=MIN(expires,?)
               WHERE (fromRoom=? OR toRoom=?) AND state IN ('pending','active')`,now,roomId,roomId),
          ]);
        }
        if (!closing && (typeof uid !== 'string' || !uid || uid.length > 128 || uid === claims.sub || Object.hasOwn(guests, uid))) {
          return json({ error: 'Invalid guest' }, 400);
        }
        if(!closing){
          if(!env.PI_GIFTS_DB)return json({error:'Media service temporarily unavailable'},503);
          if(await roomRemovalProtected(await roomStore(env.PI_GIFTS_DB),uid,env.CLIPI_OWNER_UID))
            return json({error:protectedRoomParticipant},403);
        }
        const admin = await signToken(env, {
          iss: env.LIVEKIT_API_KEY, sub: claims.sub, nbf: now - 5, exp: now + 30,
          video: closing ? { roomCreate: true } : { roomAdmin: true, room: liveRoom },
        });
        const origin = new URL(env.LIVEKIT_URL.replace('wss:', 'https:')).origin;
        const method = closing ? 'DeleteRoom' : 'RemoveParticipant';
        const result = await fetch(origin + '/twirp/livekit.RoomService/' + method, {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + admin, 'Content-Type': 'application/json' },
          body: JSON.stringify(closing ? { room: liveRoom } : { room: liveRoom, identity: uid }),
          signal: AbortSignal.timeout(8000),
        });
        return result.ok || result.status === 404 ? json({ removed: true }) : json({ error: 'Removal failed' }, 502);
      }
      const grant = guests[claims.sub]?.stringValue;
      const webVisit = visit !== undefined;
      const approved = webVisit
        ? typeof visit === 'string' && /^[a-f0-9-]{36}$/.test(visit) && grant === await approvalKey(visit)
        : typeof grant === 'string' && !grant.startsWith('w:');
      const publisher = admission?.publisher ?? (host || approved);
      if(host&&publisher&&roomId!==helpRoomId&&env.PI_GIFTS_NETWORK==='mainnet'&&context?.waitUntil){
        const announce=async()=>{
          const q=await roomStore(env.PI_GIFTS_DB);
          const policy=await q('SELECT pin,locked FROM room_policy WHERE room=?',roomId).first();
          if(!policy?.pin&&!policy?.locked)await enqueueLivePush(q,roomId,claims.sub,type);
        };
        context.waitUntil(announce().catch(()=>console.warn('Clipi live push enqueue failed')));
      }
      return json(await mediaToken(publisher,admission?.micAllowed!==false,admission?.cameraAllowed!==false));
    } catch {
      return json({ error: 'Media service temporarily unavailable' }, 502);
    }
  },
};

const piSdk = '<script src="https://sdk.minepi.com/pi-sdk.js"></script>';

const roomPage = "<!doctype html><html lang=\"ar\" dir=\"rtl\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><meta name=\"referrer\" content=\"no-referrer\"><title>غرفة كليبي</title>\n<style>*{box-sizing:border-box}body{margin:0;background:#071934;color:#fff;font:18px system-ui}main{max-width:680px;margin:auto;padding:24px}video{width:100%;max-height:38vh;background:#102b52;border-radius:18px}button,input{padding:12px;margin:6px 0;border:0;border-radius:10px;font:inherit}button{background:#a8e6ff;color:#092947}button:disabled{opacity:.5}button{touch-action:manipulation}#status{min-height:2em}#controls{display:flex;flex-wrap:wrap;gap:8px}\n#gift-toggle{background:#e0b0ff;color:#2c124a}#gift-panel{padding:16px;margin-block:14px;background:#102b52;border-radius:16px}\n#gift-panel h2{margin:0;font-size:1.15em}#gift-panel p{margin-block:8px}\n[hidden]{display:none!important}\n</style>\n<main><h1>غرفة كليبي</h1><p id=\"status\" role=\"status\">جارٍ تحميل أدوات الاتصال…</p><button id=\"join\" disabled>دخول الغرفة</button> <button id=\"google\" hidden>الدخول بحساب Google</button><div id=\"controls\"><button id=\"invite\" hidden>نسخ رابط الدعوة</button><button id=\"mic\" disabled>تشغيل الميكروفون</button><button id=\"cam\" disabled>تشغيل الكاميرا</button><button id=\"sound\" disabled>سماع الصوت</button><button id=\"gift-toggle\" type=\"button\" hidden aria-expanded=\"false\" aria-controls=\"gift-panel\">🎁 الهدايا</button><button id=\"leave\" disabled>مغادرة</button></div><section aria-live=\"polite\"><strong id=\"role\"></strong><div id=\"requests\"></div></section><p id=\"audioState\" role=\"status\"></p><section id=\"gift-panel\" hidden aria-labelledby=\"gift-title\">\n  <h2 id=\"gift-title\">هدايا المضيف</h2>\n  <p>🌹 وردة</p>\n  <p>الدفع التجريبي قيد الإعداد.</p>\n</section><div id=\"media\"></div></main>\n<script type=\"module\">\nconst el=id=>document.getElementById(id), status=t=>el('status').textContent=t;\nconst giftToggle=el('gift-toggle'), giftPanel=el('gift-panel');\nfunction showGiftPanel(open){\n  giftPanel.hidden=!open;\n  giftToggle.setAttribute('aria-expanded',String(open));\n}\n\nconst sendRose = el('send-rose');\nconst giftStatus = el('gift-status');\nconst paymentStatus = el('gift-payment-status');\nlet piToken, giftTimer, giftBusy = false, piReady = false;\nfunction waitForPi(promise) {\n  let timer;\n  return Promise.race([\n    promise,\n    new Promise((_, reject) => {\n      timer = setTimeout(() => reject(Error('Pi ما ردّ على تسجيل الدخول. افتح رابط التطبيق الموثّق من Develop داخل Pi Browser وحاول مرة ثانية.')), 15000);\n    }),\n  ]).finally(() => clearTimeout(timer));\n}\nconst seenGifts = new Set();\nasync function giftRequest(action, payload) {\n  const headers = { Authorization: 'Bearer ' + await user.getIdToken() };\n  if (payload) headers['Content-Type'] = 'application/json';\n  const response = await fetch('/pi-gifts/' + action + (payload ? '' : '?room=' + encodeURIComponent(ref.id)), {\n    method: payload ? 'POST' : 'GET', headers, body: payload ? JSON.stringify(payload) : undefined,\n  });\n  if (!response.ok) throw Error('تعذّر تأكيد حالة الهدية');\n  return response.json();\n}\nasync function refreshGifts() {\n  const currentRoom = room;\n  const { gifts } = await giftRequest('events');\n  if (room !== currentRoom || !room) return;\n  for (const gift of gifts) {\n    if (!seenGifts.has(gift.id)) {\n      const entry = document.createElement('div');\n      entry.textContent = 'وصلت هدية وردة 🌹';\n      giftStatus.append(entry);\n    }\n    seenGifts.add(gift.id);\n  }\n}\nfunction startGiftUpdates() {\n  clearInterval(giftTimer);\n  if (!sendRose) return;\n  refreshGifts().catch(() => {});\n  giftTimer = setInterval(() => refreshGifts().catch(() => {}), 2500);\n}\nif (sendRose) {\n  sendRose.onclick = async () => {\n    if (giftBusy || !room || host) return;\n    const roomId = ref.id;\n    giftBusy = sendRose.disabled = true;\n    const done = (message) => {\n      giftBusy = sendRose.disabled = false;\n      paymentStatus.textContent = message;\n    };\n    const complete = (paymentId, txid, targetRoom) =>\n      giftRequest('complete', { paymentId, txid, roomId: targetRoom, accessToken: piToken });\n    try {\n      if (!window.Pi) throw Error('افتح الغرفة داخل Pi Browser');\n      paymentStatus.textContent = 'جارٍ الاتصال بـ Pi لفتح الدفع…';\n      if (!piReady) {\n        Pi.init({ version: '2.0', sandbox: false });\n        piReady = true;\n      }\n      const incomplete = [];\n      const session = await waitForPi(Pi.authenticate(['payments'], payment => incomplete.push(payment)));\n      piToken = session.accessToken;\n      for (const payment of incomplete) {\n        if (payment.transaction?.txid && payment.metadata?.gift === 'rose') {\n          await complete(payment.identifier, payment.transaction.txid, payment.metadata.roomId);\n        }\n      }\n      if (incomplete.length) {\n        done('تمت مراجعة الدفع السابق. اضغط إرسال إذا أردت هدية جديدة.');\n        return;\n      }\n      if (!room || ref.id !== roomId) throw Error('أعد الدخول إلى الغرفة');\n      paymentStatus.textContent = 'راجع نافذة Pi لتأكيد الهدية التجريبية.';\n      Pi.createPayment({ amount: Number(sendRose.dataset.amount), memo: 'Clipi rose', metadata: { roomId, gift: 'rose' } }, {\n        onReadyForServerApproval: (paymentId) =>\n          giftRequest('approve', { paymentId, roomId, accessToken: piToken }).catch(error => done(error.message)),\n        onReadyForServerCompletion: (paymentId, txid) =>\n          complete(paymentId, txid, roomId).then(() => done('تأكد إرسال الوردة 🌹')).catch(() => done('أعد فتح الدفع لاستكمال التحقق من العملية السابقة.')),\n        onCancel: () => done('أُلغي الدفع'),\n        onError: () => done('تعذّر إكمال الدفع عبر Pi'),\n      });\n    } catch (error) {\n      done(error.message);\n    }\n  };\n}\n\ngiftToggle.onclick=()=>showGiftPanel(giftPanel.hidden);\ntry {\nconst [app,au,db,lk]=await Promise.all([import('https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js'),import('https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js'),import('https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js'),import('https://cdn.jsdelivr.net/npm/livekit-client@2.15.4/dist/livekit-client.esm.mjs')]);\nconst firebase=app.initializeApp({apiKey:'AIzaSyAjP8dTGO_XdWrtmNRZQS4fifNalGzI2wI',authDomain:'clipi-f67c0.firebaseapp.com',projectId:'clipi-f67c0'}), auth=au.getAuth(firebase), fs=db.getFirestore(firebase);\nasync function approvalKey(secret) {\n  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret));\n  return 'w:' + Array.from(new Uint8Array(digest).slice(0,16), n => n.toString(16).padStart(2,'0')).join('');\n}\nlet visit,expectedGrant,requested=false;let room,ref,user,host=false,publishing=false,stops=[],busy=false;const incoming=new URLSearchParams(location.hash.slice(1)).get('room');\nasync function token(path){const res=await fetch('/'+path,{method:'POST',headers:{Authorization:'Bearer '+await user.getIdToken(),'Content-Type':'application/json'},signal:AbortSignal.timeout(12000),body:JSON.stringify({roomId:ref.id,visit})});if(!res.ok)throw Error('خادم الغرفة أعاد '+res.status);return res.json()}\nfunction audioState(){\n  if(!room)return;\n  const pubs=Array.from(room.remoteParticipants.values()).map(p=>p.getTrackPublication(lk.Track.Source.Microphone)).filter(Boolean);\n  const remote=!pubs.length?'بانتظار ميكروفون الطرف الثاني':pubs.every(p=>p.isMuted)?'ميكروفون الطرف الثاني مكتوم':pubs.some(p=>p.track&&!p.isMuted)?'وصل مسار صوت الطرف الثاني':'جارٍ استقبال الصوت';\n  el('audioState').textContent=(room.localParticipant.isMicrophoneEnabled?'ميكروفونك مفتوح':'ميكروفونك مغلق')+' · '+remote;\n}\nfunction attach(track,local=false){const item=track.attach();if(local)item.muted=true;item.playsInline=true;item.autoplay=true;if(!local&&track.kind==='audio'){item.controls=true;item.muted=false;item.setAttribute('aria-label','صوت الطرف الثاني')}el('media').append(item)}\nfunction teardown(){clearInterval(giftTimer);seenGifts.clear();giftStatus?.replaceChildren();showGiftPanel(false);giftToggle.hidden=true;stops.splice(0).forEach(stop=>stop());room?.disconnect();room=null;el('audioState').textContent='';el('role').textContent='';el('media').replaceChildren();el('requests').replaceChildren();for(const id of ['mic','cam','sound','leave'])el(id).disabled=true;el('invite').hidden=true;el('join').disabled=false}\nasync function connect(data){\n  if (!data) {\n    status('جارٍ تجهيز اتصال الغرفة…');\n    data = await token('token');\n  }\n  status('جارٍ الاتصال بالبث…');\n  room=new lk.Room();for(const event of [lk.RoomEvent.TrackSubscribed,lk.RoomEvent.TrackUnsubscribed,lk.RoomEvent.TrackMuted,lk.RoomEvent.TrackUnmuted,lk.RoomEvent.ParticipantDisconnected,lk.RoomEvent.LocalTrackPublished,lk.RoomEvent.LocalTrackUnpublished])room.on(event,audioState);room.on(lk.RoomEvent.TrackSubscribed,t=>attach(t));room.on(lk.RoomEvent.TrackUnsubscribed,t=>t.detach().forEach(n=>n.remove()));room.on(lk.RoomEvent.LocalTrackPublished,p=>{if(p.track?.kind==='video')attach(p.track,true)});room.on(lk.RoomEvent.LocalTrackUnpublished,p=>p.track?.detach().forEach(n=>n.remove()));await room.connect(data.serverUrl,data.token,{maxRetries:1});audioState();giftToggle.hidden=host;startGiftUpdates();el('sound').disabled=false;el('leave').disabled=false;el('mic').disabled=el('cam').disabled=!publishing;status(publishing?'متصل. شغّل الميكروفون والكاميرا.':'متصل كمشاهد. اضغط طلب جيست للمشاركة.')}\nfunction fail(e){status('تعذّر إكمال الخطوة: '+(e.code||e.message))}\nlet piName='';\nasync function piRoomUser(){\n  if(!window.Pi) throw Error('افتح كليبي داخل Pi Browser');\n  if(!piReady){Pi.init({version:'2.0',sandbox:false});piReady=true}\n  const session=await waitForPi(Pi.authenticate(['username'],()=>{}));\n  const response=await fetch('/auth/pi',{method:'POST',headers:{Authorization:'Bearer '+session.accessToken}});\n  const data=await response.json();\n  if(!response.ok)throw Error(data.error||'تعذر تسجيل الدخول');\n  const credential=await au.signInWithCustomToken(auth,data.token);\n  piName=data.username;\n  return credential.user;\n}\nasync function join(){if(busy)return;busy=true;el('join').disabled=true;status('جارٍ تسجيل الدخول…');try{await auth.authStateReady();user=document.body.dataset.piLogin?await piRoomUser():auth.currentUser||(await au.signInAnonymously(auth)).user;\nref=incoming?db.doc(fs,'rooms',incoming):db.doc(db.collection(fs,'rooms'));host=!incoming;publishing=host;\nif(host){status('جارٍ إنشاء الغرفة…');await db.setDoc(ref,{name:'غرفة تجربة كليبي',ownerName:piName||'المضيف',ownerUid:user.uid,type:'video',status:'open',createdAt:db.serverTimestamp()});}\nelse{const snap=await db.getDoc(ref);if(snap.data()?.status!=='open')throw Error('الغرفة مغلقة');host=snap.data().ownerUid===user.uid;publishing=host}\nel('role').textContent=host?'أنت المضيف · طلبات الانضمام':'أنت الضيف';\nif(host)history.replaceState(null,'','#room='+ref.id);\nvisit=crypto.randomUUID();requested=false;\n[expectedGrant] = await Promise.all([approvalKey(visit), connect()]);\nif(!host){\n  const button=document.createElement('button');button.textContent='طلب جيست';el('requests').replaceChildren(button);\n  button.onclick=async()=>{button.disabled=true;button.textContent='جارٍ إرسال الطلب…';try{\n    const rq=db.doc(ref,'stageRequests',user.uid);\n    if((await db.getDoc(rq)).exists())await db.deleteDoc(rq);\n    requested=true;await db.setDoc(rq,{name:expectedGrant,createdAt:db.serverTimestamp()});\n    button.textContent='تم إرسال الطلب إلى المضيف'\n  }catch(e){requested=false;button.disabled=false;button.textContent='طلب جيست';fail(e)}};\n}\nif(host){el('invite').hidden=false;stops.push(db.onSnapshot(db.collection(ref,'stageRequests'),snap=>{el('requests').textContent=snap.empty?'لا توجد طلبات انضمام حاليًا':'';for(const request of snap.docs){const b=document.createElement('button');b.textContent='قبول الضيف '+request.id.slice(-5);b.onclick=async()=>{b.disabled=true;b.textContent='جارٍ إرسال الموافقة…';try{await db.runTransaction(fs,async tx=>{const current=await tx.get(request.ref);if(!current.exists()||current.data().name!==request.data().name)throw Error('تغيّر الطلب');const data=(await tx.get(ref)).data();if(Object.keys(data.stageGuests||{}).some(uid=>uid!==request.id))throw Error(\"مقعد الضيف مشغول\");tx.update(ref,{stageGuests:{[request.id]:current.data().name}});tx.delete(request.ref)})}catch(e){b.disabled=false;b.textContent='قبول الضيف '+request.id.slice(-5);fail(e)}};el('requests').append(b)}},fail))}\nelse {\nstops.push(db.onSnapshot(ref,async snap=>{try{if(snap.data()?.status!=='open'){teardown();status('أغلق المضيف الغرفة');return}const granted=requested&&snap.data()?.stageGuests?.[user.uid]===expectedGrant;if(granted)el('requests').textContent='وافق المضيف على انضمامك';if(granted!==publishing){\n  publishing=granted;\n  status(granted?'وصلت الموافقة. جارٍ تجهيز الميكروفون والكاميرا…':'جارٍ الرجوع لوضع المشاهدة…');\n  el('mic').disabled=el('cam').disabled=true;\n  try {\n    const data = await token('token');\n    if (!room || publishing!==granted) return;\n    await room.disconnect();\n    await connect(data);\n  } catch (error) {\n    teardown();\n    fail(error);\n  }\n}}catch(e){fail(e)}},fail))}\n}catch(e){teardown();if(!document.body.dataset.piLogin&&e.code?.startsWith('auth/'))el('google').hidden=false;fail(e)}finally{busy=false}}\nconst pendingKey='clipi-google-room:'+location.hash;\nfunction resumeLogin(user){if(user&&!user.isAnonymous&&sessionStorage.getItem(pendingKey)&&!busy&&!room){sessionStorage.removeItem(pendingKey);el('google').hidden=true;join()}}\nau.onAuthStateChanged(auth,resumeLogin);\nwindow.addEventListener('pageshow',()=>resumeLogin(auth.currentUser));\nel('google').onclick=async()=>{sessionStorage.setItem(pendingKey,'1');status('اختر حساب Google ثم ارجع إلى تبويب غرفة كليبي.');try{const result=await au.signInWithPopup(auth,new au.GoogleAuthProvider());resumeLogin(result.user)}catch(e){if(!busy&&!room){sessionStorage.removeItem(pendingKey);fail(e)}}};\nel('invite').onclick=async()=>{const u=new URL(location.href);u.hash='room='+ref.id;try{await navigator.clipboard.writeText(u.href);status('تم نسخ رابط الضيف')}catch{prompt('رابط الضيف',u.href)}};\nfor(const [id,kind,label] of [['mic','Microphone','الميكروفون'],['cam','Camera','الكاميرا']])el(id).onclick=async()=>{const b=el(id);b.disabled=true;try{const p=room.localParticipant;const on=!p['is'+kind+'Enabled'];b.textContent=on?'جارٍ تشغيل '+label+'…':'جارٍ إيقاف '+label+'…';if(on)status('إذا ظهر طلب إذن، اسمح باستخدام '+label+'.');await p['set'+kind+'Enabled'](on);status(on?'تم تشغيل '+label+'.':'تم إيقاف '+label+'.');audioState()}catch(e){fail(e)}finally{b.textContent=(room?.localParticipant['is'+kind+'Enabled']?'إيقاف ':'تشغيل ')+label;b.disabled=!room||!publishing}};\nel('sound').onclick=async()=>{\n  const players=Array.from(el('media').querySelectorAll('audio'));\n  try{\n    const attempts=players.map(player=>{player.muted=false;return player.play()});\n    const results=await Promise.allSettled([...attempts,room.startAudio()]);\n    audioState();\n    if(!players.length){status('شغّل الميكروفون على الجهاز الذي يتحدث.');return}\n    if(players.every(player=>player.paused)){const error=results.find(r=>r.status==='rejected')?.reason;status('تعذّر تشغيل السماعة. اضغط ▶ على مشغّل صوت الطرف الثاني. '+(error?.name||''));return}\n    status('مشغّل صوت الطرف الثاني يعمل.');\n  }catch(e){fail(e)}\n};\nel('leave').onclick=async()=>{try{if(host){await db.updateDoc(ref,{status:'closed'});await token('close-room')}status('غادرت الغرفة')}catch(e){fail(e)}finally{teardown()}};\nel('join').textContent=document.body.dataset.piLogin?'الدخول بحساب Pi':incoming?'دخول كضيف':'إنشاء غرفة';el('join').onclick=join;el('join').disabled=false;status(incoming?'ادخل ثم انتظر موافقة المضيف.':'أنشئ الغرفة ثم شارك رابط الدعوة مع الجهاز الثاني.');\n}catch(e){status('تعذّر تحميل أدوات الغرفة. حدّث الصفحة وتأكد من الاتصال.')}\n</script></html>";

