import React,{useEffect,useState} from 'react';
import {ui,uiError,isRTL} from './interface-language.mjs';
import {choosePhoto} from './photo';
import './marketplace.css';

const market=(request,op,fields={},signal)=>request('/account-number',{op,...fields},signal);
const priceText=price=>(price/1e6).toString();
const priceLabel=price=>priceText(price)+' Pi';
const emptyDraft={title:'',description:'',city:'',price:'',photo:''};
const states={requested:'بانتظار رد البائع',accepted:'وافق البائع',sent:'تم الشحن',received:'تم الاستلام',cancelled:'ملغى'};

function OrderCard({order,uid,onAction,onMessage,busy}){
  const selling=order.seller===uid;
  const {status,id}=order;
  return <article className="clipi-market-card">
    <h3>{order.title}</h3>
    <p><bdi>{priceLabel(order.price)}</bdi> · {ui(states[status])}</p>
    <p>{ui(selling?'المشتري':'البائع')} · <bdi>{selling?order.buyer_name:order.seller_name}</bdi></p>
    <div className="clipi-market-actions">
      <button onClick={()=>onMessage({uid:selling?order.buyer:order.seller,name:selling?order.buyer_name:order.seller_name})}>{ui('مراسلة')}</button>
      {selling&&status==='requested'&&<button disabled={busy} onClick={()=>onAction(id,'accept')}>{ui('قبول الطلب')}</button>}
      {selling&&status==='accepted'&&<button disabled={busy} onClick={()=>onAction(id,'ship')}>{ui('تأكيد الشحن')}</button>}
      {!selling&&status==='sent'&&<button disabled={busy} onClick={()=>onAction(id,'receive')}>{ui('تأكيد الاستلام')}</button>}
      {['requested','accepted'].includes(status)&&<button disabled={busy} onClick={()=>onAction(id,'cancel')}>{ui('إلغاء الطلب')}</button>}
    </div>
  </article>;
}

export default function Marketplace({uid,seller,productId,request,rooms,onMessage,onLive}){
  const [tab,setTab]=useState(seller?seller===uid?'mine':'seller':'all');
  const [selected,setSelected]=useState(productId||null);
  const [draft,setDraft]=useState(null),[busy,setBusy]=useState(false);
  const [error,setError]=useState(''),[notice,setNotice]=useState('');
  const [offset,setOffset]=useState(0),[revision,refresh]=useState(0);
  const [data,setData]=useState(null);
  const sellerFilter=tab==='mine'?uid:tab==='seller'?seller:undefined;
  useEffect(()=>{
    const controller=new AbortController();
    setData(null);
    setError('');
    const query=selected?market(request,'marketProduct',{id:selected},controller.signal):
      tab==='orders'?market(request,'marketOrders',{},controller.signal):
      market(request,'marketList',{seller:sellerFilter,offset},controller.signal);
    query.then(result=>{if(!controller.signal.aborted)setData(result)}).catch(error=>{
      if(!controller.signal.aborted)setError(uiError(error));
    });
    return ()=>controller.abort();
  },[request,selected,tab,sellerFilter,offset,revision]);

  function changeTab(next){
    setTab(next);
    setSelected(null);
    setDraft(null);
    setOffset(0);
    setError('');
    setNotice('');
  }
  async function act(op,fields,after,message){
    setBusy(true);
    setError('');
    setNotice('');
    try{
      const result=await market(request,op,fields);
      after?.(result);
      if(message)setNotice(ui(message));
      refresh(n=>n+1);
    }catch(error){setError(uiError(error))}
    finally{setBusy(false)}
  }
  async function pickPhoto(){
    setBusy(true);
    setError('');
    try{
      const photo=await choosePhoto(400);
      if(photo?.length>150000)throw Error(ui('اختر صورة أصغر للمنتج'));
      if(photo)setDraft(current=>({...current,photo}));
    }catch(error){setError(uiError(error))}
    finally{setBusy(false)}
  }
  function save(event){
    event.preventDefault();
    const price=draft.price.trim().replace(/[٠-٩۰-۹]/g,n=>String(n.charCodeAt(0)%16)).replace(/[٫,]/g,'.');
    if(!/^\d{1,5}(\.\d{1,6})?$/.test(price)||!draft.photo){
      setError(ui('تحقق من تفاصيل المنتج والصورة والسعر'));
      return;
    }
    void act('marketSave',{...draft,price:Math.round(Number(price)*1e6)},result=>{
      setDraft(null);
      setSelected(result.id);
    },'تم حفظ المنتج');
  }
  const product=data?.product;
  const own=product?.seller===uid;
  const actions=product&&rooms.filter(room=>room.status==='open'&&room.ownerUid===product.seller);
  const tabs=[['all','كل المنتجات'],['mine','منتجاتي'],['orders','طلباتي']];
  return <section className="clipi-market" dir={isRTL()?'rtl':'ltr'}>
    <nav className="clipi-market-actions" aria-label={ui('سوق كليبي')}>
      {tab==='seller'&&<button aria-pressed="true">{ui('منتجات البائع')}</button>}
      {tabs.map(([key,label])=><button key={key} disabled={busy} aria-pressed={tab===key} onClick={()=>changeTab(key)}>{ui(label)}</button>)}
    </nav>
    <p className="clipi-market-note">{ui('الأسعار معروضة بعملة Pi. إرسال الطلب لا يخصم أي مبلغ.')}</p>
    {notice&&<p role="status">{notice}</p>}
    {error&&<p role="alert">{error}</p>}
    {draft?<form className="clipi-market-card" onSubmit={save}>
      <label>{ui('اسم المنتج')}<input required maxLength={70} value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})}/></label>
      <label>{ui('وصف المنتج')}<textarea required maxLength={600} value={draft.description} onChange={e=>setDraft({...draft,description:e.target.value})}/></label>
      <label>{ui('المدينة')}<input required maxLength={50} value={draft.city} onChange={e=>setDraft({...draft,city:e.target.value})}/></label>
      <label>{ui('السعر بعملة Pi')}<input required inputMode="decimal" maxLength={12} value={draft.price} onChange={e=>setDraft({...draft,price:e.target.value})}/></label>
      {draft.photo&&<img className="clipi-market-detail-image" src={draft.photo} alt={ui('صورة المنتج')}/>}
      <div className="clipi-market-actions">
        <button type="button" disabled={busy} onClick={pickPhoto}>{ui('اختيار صورة المنتج')}</button>
        <button className="clipi-market-primary" disabled={busy}>{ui('حفظ المنتج')}</button>
        <button type="button" disabled={busy} onClick={()=>{setDraft(null);setError('')}}>{ui('إلغاء')}</button>
      </div>
    </form>:<>
      {selected&&<button disabled={busy} onClick={()=>{setSelected(null);setNotice('')}}>{ui('رجوع للمنتجات')}</button>}
      {!selected&&tab==='mine'&&<button className="clipi-market-primary" onClick={()=>setDraft(emptyDraft)}>{ui('إضافة منتج')}</button>}
      {!data&&!error&&<p role="status">{ui('جاري التحميل…')}</p>}
      {product&&<article className="clipi-market-card">
        <img className="clipi-market-detail-image" src={product.photo} alt={product.title}/>
        <h2><bdi>{product.title}</bdi></h2>
        <p><bdi>{priceLabel(product.price)}</bdi> · <bdi>{product.city}</bdi></p>
        <p className="clipi-market-description"><bdi>{product.description}</bdi></p>
        <p>{ui('البائع')} · <bdi>{product.seller_name}</bdi></p>
        <div className="clipi-market-actions">
          {own?<>
            <button disabled={busy} onClick={()=>setDraft({...product,price:priceText(product.price)})}>{ui('تعديل المنتج')}</button>
            <button disabled={busy} onClick={()=>act(product.featured?'marketUnfeature':'marketFeature',{id:product.id})}>{ui(product.featured?'إزالة المنتج من البث':'عرض المنتج في البث')}</button>
            <button disabled={busy} onClick={()=>{if(window.confirm(ui('إزالة المنتج من السوق؟')))void act('marketHide',{id:product.id},()=>setSelected(null))}}>{ui('إزالة المنتج')}</button>
          </>:<>
            <button className="clipi-market-primary" disabled={busy} onClick={()=>act('marketOrder',{id:product.id,price:product.price},()=>changeTab('orders'),'تم إرسال الطلب للبائع')}>{ui('إرسال طلب')}</button>
            <button onClick={()=>onMessage({uid:product.seller,name:product.seller_name})}>{ui('مراسلة البائع')}</button>
          </>}
          {actions.map(room=><button key={room.id} onClick={()=>onLive(room.id)}>{ui(room.type==='audio'?'دخول الغرفة الصوتية':'مشاهدة البث المباشر')}</button>)}
        </div>
      </article>}
      {data?.products&&<>{data.products.length?<div className="clipi-market-grid">{data.products.map(item=><button key={item.id} className="clipi-market-tile" onClick={()=>setSelected(item.id)}>
        <img src={item.photo} alt="" loading="lazy"/>
        <strong><bdi>{item.title}</bdi></strong><span><bdi>{priceLabel(item.price)}</bdi></span><small><bdi>{item.city}</bdi></small>
      </button>)}</div>:<p>{ui('لا توجد منتجات معروضة')}</p>}
      <div className="clipi-market-actions">{offset>0&&<button onClick={()=>setOffset(n=>n-9)}>{ui('السابق')}</button>}
      {data.more&&<button onClick={()=>setOffset(n=>n+9)}>{ui('عرض المزيد')}</button>}</div></>}
      {data?.orders&&(data.orders.length?data.orders.map(order=><OrderCard key={order.id} order={order} uid={uid} busy={busy} onMessage={onMessage}
        onAction={(id,action)=>act('marketOrderState',{id,action})}/>):<p>{ui('ما عندك طلبات بعد')}</p>)}
    </>}
  </section>;
}

export function MarketLiveProduct({seller,uid,request,onOpen}){
  const [product,setProduct]=useState(null);
  useEffect(()=>{
    const controller=new AbortController();
    const refresh=()=>{if(!document.hidden)void market(request,'marketFeatured',{seller},controller.signal)
      .then(result=>{if(!controller.signal.aborted)setProduct(result.product)}).catch(()=>{})};
    refresh();
    const timer=setInterval(refresh,12000);
    return ()=>{controller.abort();clearInterval(timer)};
  },[request,seller]);
  if(!product&&seller!==uid)return null;
  return <button className="clipi-market-live" onClick={()=>onOpen(seller,product?.id)}>
    {product?<><bdi>{product.title}</bdi> · <bdi>{priceLabel(product.price)}</bdi></>:ui('منتجاتي')}
  </button>;
}
