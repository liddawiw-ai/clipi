import {WorkerEntrypoint} from 'cloudflare:workers';
import {piEncoderHost} from './pi-short-container.mjs';
export {ClipiAndroidArena} from './clipi-android-arena.mjs';
export {ClipiArena} from './clipi-arena.mjs';
import {cleanPiShorts,startPiShortEncoder,piProcessingPath,piShortProcessor} from './pi-short-transcoding.mjs';
import {queueOwnerNotices} from './owner-admin.mjs';
import {deliverSocialPush} from './social-push.mjs';
import {deliverPiPhoneNotifications} from './pi-phone-notifications.mjs';
import {syncShortStream} from './short-stream.mjs';
import {releaseExpiredAndroidNumbers} from './android-number-lease.mjs';
import worker from './worker.mjs';
import {secureResponse} from './http-safety.mjs';
import {roomStore} from './room-controls.mjs';
import {settlePhoneWheel} from './phone-wheel.mjs';

export {ClipiPiShortEncoder} from './pi-short-container.mjs';
export {ClipiVideo} from './worker.mjs';
export {ClipiWalletRecovery} from './wallet-service.mjs';

// Private service entrypoint; not exposed through default public fetch.
export class PiShortProcessorGateway extends WorkerEntrypoint {
  async fetch(request) {
    const url=new URL(request.url);
    if(url.protocol!=='http:'||url.host!==piEncoderHost||url.username||url.password||url.search||
      !url.pathname.startsWith(piProcessingPath))
      return Response.json({error:'غير متاح'},{status:404,headers:{'Cache-Control':'no-store'}});
    return piShortProcessor(request,this.env,url.pathname.slice(piProcessingPath.length));
  }
}

export default {
  async scheduled(controller,env){
    const q=await roomStore(env.PI_GIFTS_DB);
    const notifications=queueOwnerNotices(q)
      .catch(()=>console.warn('Clipi owner notification queue failed'))
      .then(()=>Promise.all([deliverSocialPush(q,env),deliverPiPhoneNotifications(q,env).catch(()=>console.warn('Clipi Pi phone notification relay failed'))]));
    await Promise.all([settlePhoneWheel(q,controller.scheduledTime),releaseExpiredAndroidNumbers(q),syncShortStream(q,env.CLIPI_STREAM),cleanPiShorts(env).catch(error=>{
      console.error('Clipi Pi video cleanup failed', error?.name);
    }),startPiShortEncoder(env).catch(error=>{
      console.error('Clipi Pi video encoder scheduling failed', error?.name);
    }),notifications]);
  },
  async fetch(request, env, context) {
    let response;
    try {
      const path = new URL(request.url).pathname;
      if (path.startsWith(piProcessingPath)) {
        response = await piShortProcessor(request, env, path.slice(piProcessingPath.length));
      } else response = await worker.fetch(request, env, context);
    } catch (error) {
      const path=new URL(request.url).pathname;
      const requestId = crypto.randomUUID();
      const signature=typeof error?.message==='string'
        ?error.message.replace(/https?:\/\/[^\s]+/g,'[url]').replace(/[\w.-]{30,}/g,'[value]').slice(0,200)
        :'Unknown error';
      if(path.endsWith('/account-number')||path.startsWith('/shorts/media/'))
        console.error('Clipi content request failed',requestId,path.endsWith('/account-number')?'account-number':'short-media',signature);
      else console.error('Clipi Mainnet request failed',requestId);
      response = Response.json({error: 'الخدمة غير متاحة مؤقتًا.', requestId}, {status: 503,
        headers: {'Cache-Control': 'no-store'}});
    }
    // Upgrade responses must preserve the actual paired WebSocket.
    return response.status===101?response:secureResponse(request, response);
  }
};
