import {auth,piSdk} from './services';
import {premiumRequest,recoverPiPayment} from './premium-payment';
import {ui} from './interface-language.mjs';

async function fileRequest(uid,path,options){
  const current=auth().currentUser;
  if(current?.uid!==uid)throw Error(ui('تغيّر الحساب المفتوح. أعد التحقق.'));
  const token=await current.getIdToken();
  const response=await fetch(path,{...options,headers:{Authorization:'Bearer '+token}});
  if(!response.ok){
    const data=await response.json().catch(()=>({}));
    throw Error(ui(data.error||'تعذّر إتمام العملية. حاول مجددًا.'));
  }
  return response;
}

export async function uploadMarketFile(uid,file,listing){
  const body=new FormData();
  body.append('file',file);
  body.append('listing',JSON.stringify(listing));
  return (await fileRequest(uid,'/market-files',{method:'POST',body})).json();
}

export async function downloadMarketFile(uid,product,name){
  const response=await fileRequest(uid,'/market-files/'+encodeURIComponent(product),{});
  const disposition=response.headers.get('Content-Disposition');
  const safeName=disposition?.split("filename*=UTF-8''")[1];
  const url=URL.createObjectURL(await response.blob());
  const link=document.createElement('a');
  link.href=url;
  link.download=safeName?decodeURIComponent(safeName):name||'clipi-file';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}

export async function payMarketOrder(uid,order){
  const sdk=piSdk(),incomplete=[];
  const {user,accessToken}=await sdk.authenticate(['username','payments'],payment=>incomplete.push(payment));
  if(uid!=='pi:'+user.uid||auth().currentUser?.uid!==uid)throw Error(ui('حساب Pi المفتوح مختلف عن حساب التطبيق.'));
  const send=(op,fields)=>premiumRequest({op,accessToken,...fields},uid);
  const quote=await send('marketPayQuote',{id:order.id});
  if(quote.completed)return 'تم تأكيد الدفع والملف جاهز للتنزيل';
  if(quote.payment){
    const result=await send('marketPayRestore',{paymentId:quote.payment,closeUnpaid:true});
    return result.completed?'تم تأكيد الدفع والملف جاهز للتنزيل':'أُلغي الدفع.';
  }
  if(incomplete.length){
    for(const payment of incomplete)await recoverPiPayment(payment,accessToken,uid);
    return 'تمت مراجعة الدفعة السابقة';
  }
  if(quote.price!==order.price)throw Error(ui('تغيّر السعر. حدّث العرض.'));
  return new Promise((resolve,reject)=>{
    const paymentError=()=>Error(ui('تعذر تأكيد الدفعة. تحقق من المحفظة قبل إعادة المحاولة.'));
    const timeout=setTimeout(()=>fail(paymentError()),120000);
    function finish(message){clearTimeout(timeout);resolve(message);}
    function fail(error){clearTimeout(timeout);reject(error);}
    const callbacks={
      async onReadyForServerApproval(paymentId){
        try{
          const result=await send('marketPayApprove',{paymentId});
          if(result.cancelled)finish('أُلغي الدفع.');
          else if(!result.approved)fail(paymentError());
        }catch(error){fail(error);}
      },
      async onReadyForServerCompletion(paymentId,txid){
        try{
          const result=await send('marketPayComplete',{paymentId,txid});
          if(result.completed)finish('تم تأكيد الدفع والملف جاهز للتنزيل');
          else if(result.cancelled)finish('أُلغي الدفع.');
          else fail(paymentError());
        }catch(error){fail(error);}
      },
      onCancel(paymentId){
        finish('أُلغي الدفع.');
        if(paymentId)void send('marketPayCancel',{paymentId}).catch(()=>{});
      },
      onError:()=>fail(paymentError()),
    };
    Promise.resolve(sdk.createPayment({amount:quote.price/1e6,memo:'Clipi · Digital file',metadata:{kind:'market_digital_file',order:quote.id}},callbacks)).catch(fail);
  });
}
