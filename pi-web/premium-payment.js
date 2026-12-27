import {auth,piSdk} from './services';
import {ui} from './interface-language.mjs';

export async function premiumRequest(body,uid){
  const user=auth().currentUser;
  if(!user||user.uid!==uid)throw Error(ui('تغيّر الحساب المفتوح. أعد التحقق.'));
  const token=await user.getIdToken();
  const response=await fetch('/account-number',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)});
  const data=await response.json();
  if(!response.ok)throw Error(ui(data.error||'تعذّر إتمام العملية. حاول مجددًا.'));
  return data;
}
export async function recoverPiPayment(p,accessToken,uid){
  const kind=p.metadata?.kind, paymentId=p.identifier, txid=p.transaction?.txid;
  if(kind==='viewer_zero_part')return premiumRequest({op:'viewerZeroRestore',paymentId,accessToken},uid);
  if(kind==='market_digital_file')return premiumRequest({op:'marketPayRestore',paymentId,accessToken},uid);
  if(kind==='premium_service')return premiumRequest({op:'premiumRestore',paymentId,accessToken},uid);
  const native=kind==='native_diamonds';
  const response=await fetch(native?'/external-checkout/complete':'/pi-gifts/complete',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify(native?{id:p.metadata.order,paymentId,txid,token:accessToken}:{kind,paymentId,txid,accessToken,roomId:p.metadata?.roomId})});
  if(!response.ok)throw Error(ui('تعذر تأكيد الدفعة. تحقق من المحفظة قبل إعادة المحاولة.'));
  return response.json();
}

export async function purchasePremium({uid,sku,price,memo,pendingId,notify}){
  const sdk=piSdk(), waiting=[];
  const session=await sdk.authenticate(['username','payments'],p=>waiting.push(p));
  if(auth().currentUser?.uid!==uid||(uid.startsWith('pi:')&&uid!=='pi:'+session.user.uid))
    throw Error(ui('حساب Pi المفتوح مختلف عن حساب التطبيق.'));
  const accessToken=session.accessToken;
  const send=(op,paymentId,txid)=>premiumRequest({op,paymentId,txid,accessToken},uid);
  async function restoreSelected(paymentId){
    const result=await premiumRequest({op:'premiumRestore',paymentId,accessToken,closeUnpaid:true},uid);
    if(result.cancelled)return 'أُلغي الدفع.';
    if(!result.completed)throw Error(ui('الدفعة بانتظار التأكيد'));
    return 'تم تأكيد الدفع وتفعيل الميزة';
  }
  if(pendingId)return restoreSelected(pendingId);
  if(waiting.length){
    for(const p of waiting)await recoverPiPayment(p,accessToken,uid);
    return 'تمت مراجعة الدفعة السابقة';
  }
  const order=await premiumRequest({op:'premiumQuote',sku,price},uid);
  if(order.payment)return restoreSelected(order.payment);
  if(order.price!==price)throw Error(ui('تغيّر السعر. حدّث العرض.'));
  return new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>fail(Error(ui('تعذر تأكيد الدفعة. تحقق من المحفظة قبل إعادة المحاولة.'))),120000);
    function finish(result){clearTimeout(timeout);resolve(result)}
    function fail(error){clearTimeout(timeout);reject(error)}
    const callbacks={
      async onReadyForServerApproval(id){
        try{
          const result=await send('premiumApprove',id);
          if(result.cancelled)return finish('أُلغي الدفع.');
          notify('بانتظار تأكيدك في المحفظة…');
        }catch(error){fail(error)}
      },
      async onReadyForServerCompletion(id,txid){
        try{
          const result=await send('premiumComplete',id,txid);
          if(result.cancelled)return finish('أُلغي الدفع.');
          if(!result.completed)throw Error(ui('الدفعة بانتظار التأكيد'));
          finish('تم تأكيد الدفع وتفعيل الميزة');
        }catch(error){fail(error)}
      },
      onCancel:paymentId=>{
        finish('أُلغي الدفع.');
        if(paymentId)void send('premiumRecordCancellation',paymentId).catch(()=>{});
      },
      onError:()=>fail(Error(ui('تعذر تأكيد الدفعة. تحقق من المحفظة قبل إعادة المحاولة.')))
    };
    Promise.resolve(sdk.createPayment({amount:price/1000000,memo,metadata:{kind:'premium_service',order:order.id,sku}},callbacks)).catch(fail);
  });
}
