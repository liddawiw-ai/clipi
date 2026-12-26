const challengePattern=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
let pending=null,listener=null;
export function subscribeFounderPrompt(fn){
 listener=fn;fn(pending?.view??null);
 return()=>{if(listener===fn){listener=null;settle(null)}};
}
function settle(code){
 const old=pending;if(!old)return;
 pending=null;clearTimeout(old.timer);old.signal?.removeEventListener('abort',old.cancel);
 listener?.(null);old.resolve(code);
}
export async function requestFounderCode(data,signal,summary){
 if(!listener||pending||signal?.aborted||!challengePattern.test(data.challenge)||!Number.isSafeInteger(data.expires))return null;
 // Server expiration authoritative; device clock cannot grant or extend authority.
 return new Promise(resolve=>{
  const cancel=()=>settle(null),view={id:data.challenge,summary,submit:code=>{if(/^\d{6}$/.test(code))settle(code)},cancel};
  pending={view,resolve,cancel,signal,timer:setTimeout(cancel,120000)};
  signal?.addEventListener('abort',cancel,{once:true});listener(view);
 });
}
const protectedOps=new Set(['piOwnerGrantDiamonds','piOwnerDeleteAccount','piOwnerChangePublicNumber','ownerChangePublicNumber','ownerDiamondRecharge','ownerDiamondDeduct','phoneTrialGrant','rechargeAgentAllocate','ownerReleaseStart']);
export async function withFounderStepUp(send,body,assertCurrent,signal,prompt=requestFounderCode){
 // Keep ordinary media requests (including large uploads) on their original path.
 if(!protectedOps.has(body?.op)&&!(body?.op==='ownerAdminUserChange'&&['credit','debit'].includes(body.action)))return send(body);
 // Freeze the serialized intent so changed form state cannot alter the confirmed request.
 const payload=body===undefined?undefined:JSON.parse(JSON.stringify(body));
 assertCurrent();let response=await send(payload);
 if(response.status!==428)return response;
 const challenge=await response.clone().json().catch(()=>null);
 if(challenge?.code!=='FOUNDER_STEPUP_REQUIRED')return response;
 assertCurrent();
 const actions={piOwnerGrantDiamonds:'منح الألماس التجريبي',piOwnerDeleteAccount:'حذف الحساب',piOwnerChangePublicNumber:'تغيير المعرّف',ownerChangePublicNumber:'تغيير المعرّف',ownerDiamondRecharge:'شحن الألماس',ownerDiamondDeduct:'خصم الألماس الحقيقي',phoneTrialGrant:'منح الألماس التجريبي',rechargeAgentAllocate:'شحن الألماس',ownerReleaseStart:'نشر الإصدار',ownerAdminUserChange:payload.action==='credit'?'شحن الألماس':'خصم الألماس الحقيقي'};
 const summary={action:actions[payload.op],number:typeof payload.number==='string'&&/^\d{1,15}$/.test(payload.number)?payload.number:null,
  amount:Number.isSafeInteger(payload.diamonds??payload.amount)?payload.diamonds??payload.amount:null,
  target:payload.op==='ownerReleaseStart'&&typeof payload.target==='string'&&/^[a-zA-Z0-9_-]{1,20}$/.test(payload.target)?payload.target:null};
 const code=await prompt(challenge,signal,summary);
 if(!code)throw Error('أُلغي تحقق المؤسس.');
 assertCurrent();
 if(signal?.aborted)throw Error('أُلغي تحقق المؤسس.');
 // One retry only, with the exact original body including the existing idempotency nonce.
 return send({...payload,stepUp:{challenge:challenge.challenge,code}});
}
