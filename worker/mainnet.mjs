import {queueOwnerNotices} from './owner-admin.mjs';
import {deliverSocialPush} from './social-push.mjs';
import {syncShortStream} from './short-stream.mjs';
import {releaseExpiredAndroidNumbers} from './android-number-lease.mjs';
import worker from './worker.mjs';
import {secureResponse} from './http-safety.mjs';
import {roomStore} from './room-controls.mjs';
import {settlePhoneWheel} from './phone-wheel.mjs';

export {ClipiVideo} from './worker.mjs';
export {ClipiWalletRecovery} from './wallet-service.mjs';

export default {
  async scheduled(controller,env){
    const q=await roomStore(env.PI_GIFTS_DB);
    await Promise.all([settlePhoneWheel(q,controller.scheduledTime),releaseExpiredAndroidNumbers(q),syncShortStream(q,env.CLIPI_STREAM),queueOwnerNotices(q).then(()=>deliverSocialPush(q,env))]);
  },
  async fetch(request, env, context) {
    let response;
    try {
      response = await worker.fetch(request, env, context);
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
    return secureResponse(request, response);
  }
};
