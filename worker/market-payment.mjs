const kind='market_digital_file';
const paymentIdOk=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(id);
const txidOk=id=>typeof id==='string'&&/^[a-f0-9]{64}$/i.test(id);
const uuid=id=>typeof id==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id);
const cancelled=p=>p.status?.cancelled===true||p.status?.user_cancelled===true;
const unsigned=p=>p.transaction===null&&p.status?.transaction_verified===false&&p.status?.developer_completed===false;
const lookup=`SELECT o.id,o.price,o.status,c.payment,c.paid FROM market_order o
  JOIN market_file f ON f.product=o.product LEFT JOIN market_file_checkout c ON c.order_id=o.id
  WHERE o.id=? AND o.buyer=?`;

export async function marketPayment(q,uid,input,env,json){
  if(!env?.PI_NETWORK_API_KEY||!env.CLIP_MEDIA||env.PI_GIFTS_NETWORK!=='mainnet')
    return json({error:'الدفع غير متاح حالياً.'},503);
  const mismatch=()=>json({error:'الدفعة لا تطابق الطلب'},403);
  const pending=()=>json({error:'الدفعة بانتظار التأكيد'},409);
  if(input.op==='marketPayQuote'){
    if(!uuid(input.id))return mismatch();
    const order=await q(lookup,input.id,uid).first();
    if(order?.paid)return json({completed:true});
    if(order?.status!=='accepted')return mismatch();
    return json({id:order.id,price:order.price,payment:order.payment});
  }
  const {paymentId,accessToken}=input;
  if(!paymentIdOk(paymentId)||typeof accessToken!=='string'||!accessToken||accessToken.length>8192)
    return json({error:'طلب غير صالح'},400);
  const path='/payments/'+paymentId;
  async function pi(endpoint,body,session){
    const response=await fetch('https://api.minepi.com/v2'+endpoint,{method:body?'POST':'GET',headers:{
      Authorization:session?'Bearer '+session:'Key '+env.PI_NETWORK_API_KEY,'Content-Type':'application/json'},
      signal:AbortSignal.timeout(10000),body:body?JSON.stringify(body):undefined});
    if(!response.ok)throw Error('Pi upstream');
    return response.json();
  }
  try{
    const [me,initial]=await Promise.all([pi('/me',null,accessToken),pi(path)]);
    let p=initial;
    const orderId=p.metadata?.order;
    if(!me.uid||uid!=='pi:'+me.uid||p.user_uid!==me.uid||p.identifier!==paymentId||
      p.direction!=='user_to_app'||p.network!=='Pi Network'||p.metadata?.kind!==kind||!uuid(orderId)||!p.status)
      return mismatch();
    const order=await q(lookup,orderId,uid).first();
    if(!order||order.price/1e6!==p.amount||(order.payment&&order.payment!==paymentId))return mismatch();
    if(order.paid)return json({completed:true});
    if(cancelled(p)){
      if(!unsigned(p))return pending();
      await q('DELETE FROM market_file_checkout WHERE order_id=? AND payment=? AND paid IS NULL',orderId,paymentId).run();
      return json({cancelled:true});
    }
    if(order.status!=='accepted')return mismatch();
    if(input.op==='marketPayCancel')return pending();
    if(input.op==='marketPayApprove'){
      const locked=await q(`INSERT OR IGNORE INTO market_file_checkout(order_id,payment)
        SELECT id,? FROM market_order WHERE id=? AND buyer=? AND status='accepted'`,paymentId,orderId,uid).run();
      if(!locked.meta.changes&&(!(await q('SELECT 1 FROM market_file_checkout WHERE order_id=? AND payment=?',orderId,paymentId).first())))
        return pending();
      if(!p.status.developer_approved)await pi(path+'/approve',{});
      return json({approved:true});
    }
    if(order.payment!==paymentId)return pending();
    if(input.op==='marketPayRestore'&&input.closeUnpaid===true&&unsigned(p)){
      try{p=await pi(path+'/cancel',{});}catch{p=await pi(path);}
      if(p.identifier!==paymentId)return mismatch();
      if(cancelled(p)&&unsigned(p)){
        await q('DELETE FROM market_file_checkout WHERE order_id=? AND payment=? AND paid IS NULL',orderId,paymentId).run();
        return json({cancelled:true});
      }
    }
    const txid=input.op==='marketPayRestore'?p.transaction?.txid:input.txid;
    if(!txidOk(txid)||cancelled(p)||!p.status?.developer_approved)return pending();
    if(!p.status.developer_completed){
      try{p=await pi(path+'/complete',{txid});}catch{p=await pi(path);}
    }
    if(p.identifier!==paymentId||p.transaction?.txid!==txid||!p.status?.developer_completed||
      !p.status?.transaction_verified||cancelled(p))return pending();
    const completed=await q(`UPDATE market_file_checkout SET paid=COALESCE(paid,unixepoch()),txid=?
      WHERE order_id=? AND payment=? AND (txid IS NULL OR txid=?)`,txid,orderId,paymentId,txid).run();
    return completed.meta.changes?json({completed:true}):pending();
  }catch{
    return json({error:'تعذر تأكيد الدفعة. تحقق من المحفظة قبل إعادة المحاولة.'},502);
  }
}
