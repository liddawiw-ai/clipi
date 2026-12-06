import worker from './worker.mjs';
import {secureResponse} from './http-safety.mjs';
import {roomStore} from './room-controls.mjs';
import {settlePhoneWheel} from './phone-wheel.mjs';

export {ClipiVideo} from './worker.mjs';
export {ClipiWalletRecovery} from './wallet-service.mjs';

export default {
  async scheduled(controller,env){
    await settlePhoneWheel(await roomStore(env.PI_GIFTS_DB),controller.scheduledTime);
  },
  async fetch(request, env, context) {
    let response;
    try {
      response = await worker.fetch(request, env, context);
    } catch {
      const requestId = crypto.randomUUID();
      console.error('Clipi Mainnet request failed', requestId);
      response = Response.json({error: 'الخدمة غير متاحة مؤقتًا.', requestId}, {status: 503,
        headers: {'Cache-Control': 'no-store'}});
    }
    return secureResponse(request, response);
  }
};
