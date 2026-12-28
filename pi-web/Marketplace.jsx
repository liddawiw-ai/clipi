import React,{useEffect,useRef,useState} from 'react';
import {ui,uiError,isRTL} from './interface-language.mjs';
import {choosePhoto} from './photo';
import {fileExtension,fileFormats,marketMaxFileBytes} from './market-file-formats.mjs';
import {downloadMarketFile,payMarketOrder,uploadMarketFile} from './market-files';
import {FeedIcon} from './FeedControls';
import './marketplace.css';

const market=(request,op,fields={},signal)=>request('/account-number',{op,...fields},signal);
const priceText=price=>(price/1e6).toString();
const priceLabel=price=>priceText(price)+' Pi';
const emptyDraft={title:'',description:'',city:'',price:'',photo:'',country:'',delivery:'',digital:false,purpose:''};
const formatLabel=name=>fileExtension(name).toUpperCase();
const deliveryLabels={
  pickup:'استلام شخصي',
  local:'شحن داخل البلد',
  international:'شحن دولي',
  local_or_pickup:'شحن محلي أو استلام شخصي',
};
const states={requested:'بانتظار رد البائع',accepted:'وافق البائع',sent:'تم الشحن',received:'تم الاستلام',cancelled:'ملغى',rejected:'رفض البائع'};

function parsePi(value){
  const normalized=value.trim().replace(/[٠-٩۰-۹]/g,n=>String(n.charCodeAt(0)%16)).replace(/[٫,]/g,'.');
  return /^\d{1,5}(\.\d{1,6})?$/.test(normalized)?Math.round(Number(normalized)*1e6):null;
}

function BuyDialog({product,request,onClose,onSent}){
  const dialog=useRef(null);
  const [buyerName,setBuyerName]=useState(''),[number,setNumber]=useState('');
  const [offerMode,setOfferMode]=useState(false),[offer,setOffer]=useState('');
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const offerPrice=parsePi(offer);
  const validOffer=offerPrice>0&&offerPrice<product.price;
  useEffect(()=>{
    const controller=new AbortController();
    const sheet=dialog.current;
    sheet.showModal();
    market(request,'marketBuyer',{},controller.signal).then(identity=>{
      if(controller.signal.aborted)return;
      setBuyerName(identity.name);
      setNumber(identity.number);
    }).catch(error=>{if(!controller.signal.aborted)setError(uiError(error))});
    return ()=>{controller.abort();sheet.close()};
  },[request]);

  async function submit(event){
    event.preventDefault();
    if(!number||busy)return;
    if(!buyerName.trim()){
      setError(ui('أدخل اسم المشتري'));
      return;
    }
    if(offerMode&&!validOffer){
      setError(ui('أدخل عرضًا أقل من السعر المعلن وأكبر من صفر'));
      return;
    }
    setBusy(true);
    setError('');
    try{
      await market(request,'marketOrder',{id:product.id,price:product.price,buyerName,offerPrice:offerMode?offerPrice:undefined});
      onSent(offerMode);
    }catch(error){setError(uiError(error))}
    finally{setBusy(false)}
  }
  return <dialog className="clipi-market-dialog" ref={dialog} aria-labelledby="clipi-buy-title"
    onCancel={event=>{event.preventDefault();if(!busy)onClose()}}>
    <form className="clipi-market-card" onSubmit={submit}>
      <h2 id="clipi-buy-title">{ui('شراء')} · <bdi>{product.title}</bdi></h2>
      <p>{ui('السعر المعلن')} · <bdi>{priceLabel(product.price)}</bdi></p>
      <label>{ui('اسم المشتري')}<input required maxLength={60} disabled={!number||busy} value={buyerName}
        onChange={event=>setBuyerName(event.target.value)}/></label>
      <label>{ui('آي دي كليبي')}<input readOnly dir="ltr" value={number} placeholder={ui('جاري التحميل…')}/></label>
      <fieldset>
        <legend>{ui('اختيار السعر')}</legend>
        <label><input type="radio" name="market-price" disabled={busy} checked={!offerMode}
          onChange={()=>{setOfferMode(false);setError('')}}/>{ui('أوافق على السعر المعلن')}</label>
        <label><input type="radio" name="market-price" disabled={busy} checked={offerMode}
          onChange={()=>{setOfferMode(true);setError('')}}/>{ui('أقترح سعرًا أقل')}</label>
      </fieldset>
      {offerMode&&<>
        <label>{ui('السعر الذي تقترحه بعملة Pi')}<input required inputMode="decimal" maxLength={12} disabled={busy}
          value={offer} onChange={event=>setOffer(event.target.value)}/></label>
        {validOffer&&<p>{ui('أقل من السعر المعلن بـ')} <bdi>{priceLabel(product.price-offerPrice)}</bdi></p>}
      </>}
      <p className="clipi-market-note">{ui('إرسال الطلب لا يخصم أي مبلغ.')}</p>
      {error&&<p role="alert">{error}</p>}
      <div className="clipi-market-actions">
        <button className="clipi-market-primary" disabled={busy||!number}>{ui(offerMode?'إرسال عرض السعر':'تأكيد طلب الشراء')}</button>
        <button type="button" disabled={busy} onClick={onClose}>{ui('إلغاء')}</button>
      </div>
    </form>
  </dialog>;
}

function OrderCard({order,uid,onAction,onMessage,onPay,onDownload,owner,busy}){
  const selling=order.seller===uid;
  const {status,id}=order;
  const offered=order.listed_price>order.price;
  const state=order.digital&&status==='accepted'?'بانتظار الدفع':order.digital&&order.paid?'تم تأكيد الدفع':states[status];
  return <article className="clipi-market-card">
    <h3>{order.title}</h3>
    <p>{offered&&ui('عرض السعر')+' · '}<bdi>{priceLabel(order.price)}</bdi> · {ui(state)}</p>
    {offered&&<p>{ui('السعر المعلن')} · <bdi>{priceLabel(order.listed_price)}</bdi></p>}
    <p>{ui(selling?'المشتري':'البائع')} · <bdi data-clipi-selectable="true">{selling?order.buyer_name:order.seller_name}</bdi></p>
    {selling&&order.digital&&order.paid&&!owner&&<p>{ui(order.settled?'تم تحويل المبلغ للبائع':'مستحقات البائع بانتظار التحويل')}</p>}
    {order.buyer_number&&<p>{ui('آي دي المشتري')} · <bdi data-clipi-selectable="true">{order.buyer_number}</bdi></p>}
    <div className="clipi-market-actions">
      <button onClick={()=>onMessage({uid:selling?order.buyer:order.seller,name:selling?order.buyer_name:order.seller_name})}>{ui('مراسلة')}</button>
      {selling&&status==='requested'&&<button disabled={busy} onClick={()=>onAction(id,'accept')}>{ui(offered?'قبول العرض':'قبول الطلب')}</button>}
      {selling&&status==='requested'&&<button disabled={busy} onClick={()=>onAction(id,'reject')}>{ui(offered?'رفض العرض':'رفض الطلب')}</button>}
      {!selling&&order.digital&&status==='accepted'&&<button className="clipi-market-primary" disabled={busy}
        onClick={()=>onPay(order)}>{ui(order.payment?'التحقق من الدفعة السابقة':'الدفع بمحفظة Pi')} · <bdi>{priceLabel(order.price)}</bdi></button>}
      {!selling&&order.digital&&order.paid&&<button className="clipi-market-primary" disabled={busy}
        onClick={()=>onDownload(order.product)}>{ui('تنزيل الملف')}</button>}
      {!order.digital&&selling&&status==='accepted'&&<button disabled={busy} onClick={()=>onAction(id,'ship')}>{ui('تأكيد الشحن')}</button>}
      {!selling&&status==='sent'&&<button disabled={busy} onClick={()=>onAction(id,'receive')}>{ui('تأكيد الاستلام')}</button>}
      {!order.payment&&['requested','accepted'].includes(status)&&<button disabled={busy} onClick={()=>onAction(id,'cancel')}>{ui('إلغاء الطلب')}</button>}
    </div>
  </article>;
}

export default function Marketplace({uid,seller,productId,request,rooms,onMessage,onLive}){
  const [tab,setTab]=useState(seller?seller===uid?'mine':'seller':'all');
  const [selected,setSelected]=useState(productId||null);
  const [buying,setBuying]=useState(false);
  const [draft,setDraft]=useState(null),[busy,setBusy]=useState(false);
  const [file,setFile]=useState(null),[owner,setOwner]=useState(false);
  const [settling,setSettling]=useState(null),[receipt,setReceipt]=useState('');
  const [error,setError]=useState(''),[notice,setNotice]=useState('');
  const [offset,setOffset]=useState(0),[revision,refresh]=useState(0);
  const [data,setData]=useState(null);
  const [searchInput,setSearchInput]=useState(''),[search,setSearch]=useState('');
  const [category,setCategory]=useState('');
  const catalogue=useRef(null);
  const browsing=tab==='all'&&!draft&&!selected;
  const sellerFilter=tab==='mine'?uid:tab==='seller'?seller:undefined;
  useEffect(()=>{
    const controller=new AbortController();
    setData(null);
    setError('');
    const query=selected?market(request,'marketProduct',{id:selected},controller.signal):
      tab==='orders'?market(request,'marketOrders',{offset},controller.signal):
      tab==='sales'?market(request,'marketSales',{offset},controller.signal):
      market(request,'marketList',{seller:sellerFilter,offset,search,category},controller.signal);
    query.then(result=>{
      if(!controller.signal.aborted){setData(result);if(typeof result.owner==='boolean')setOwner(result.owner);}
    }).catch(error=>{
      if(!controller.signal.aborted)setError(uiError(error));
    });
    return ()=>controller.abort();
  },[request,selected,tab,sellerFilter,offset,revision,search,category]);

  function changeTab(next){
    setBuying(false);
    setTab(next);
    setSelected(null);
    setDraft(null);
    setFile(null);
    setSettling(null);
    setReceipt('');
    setOffset(0);
    setSearchInput('');setSearch('');setCategory('');
    setError('');
    setNotice('');
  }
  async function run(task,after,message){
    setBusy(true);
    setError('');
    setNotice('');
    try{
      const result=await task();
      after?.(result);
      if(message)setNotice(ui(typeof message==='function'?message(result):message));
      refresh(n=>n+1);
    }catch(error){setError(uiError(error))}
    finally{setBusy(false)}
  }
  const act=(op,fields,after,message)=>run(()=>market(request,op,fields),after,message);
  const download=(product,name)=>void run(()=>downloadMarketFile(uid,product,name));
  const openDraft=product=>{
    setFile(null);setError('');
    setDraft(product?{...product,price:priceText(product.price),digital:Boolean(product.file_name),purpose:product.file_purpose||''}:emptyDraft);
  };
  async function pickPhoto(){
    setBusy(true);
    setError('');
    try{
      const photo=await choosePhoto(draft.digital?750:400);
      if(photo?.length>150000)throw Error(ui('اختر صورة أصغر للمنتج'));
      if(photo)setDraft(current=>({...current,photo}));
    }catch(error){setError(uiError(error))}
    finally{setBusy(false)}
  }
  function pickFile(event){
    const picked=event.target.files?.[0];
    setFile(null);
    setError('');
    if(!picked)return;
    if(!Object.hasOwn(fileFormats,fileExtension(picked.name))||!picked.size){
      setError(ui('صيغة الملف غير مدعومة أو الملف تالف'));
      return;
    }
    if(picked.size>marketMaxFileBytes){
      setError(ui('حجم الملف يجب ألا يتجاوز 10 ميغابايت'));
      return;
    }
    setFile(picked);
    setDraft(current=>({...current,title:current.title||picked.name.replace(/\.[^.]+$/,'').slice(0,70)}));
  }
  function save(event){
    event.preventDefault();
    const price=parsePi(draft.price);
    if(!price||!draft.photo){
      setError(ui('تحقق من تفاصيل المنتج والصورة والسعر'));
      return;
    }
    if(draft.digital&&!draft.id&&!file){
      setError(ui('اختر الملف الأصلي'));
      return;
    }
    const listing={...draft,price};
    const saveListing=draft.digital&&!draft.id?()=>uploadMarketFile(uid,file,listing):()=>market(request,'marketSave',listing);
    void run(saveListing,result=>{
      setDraft(null);
      setFile(null);
      setSelected(result.id);
    },'تم حفظ المنتج');
  }
  const product=data?.product;
  const own=product?.seller===uid;
  const actions=product&&rooms.filter(room=>room.status==='open'&&room.ownerUid===product.seller);
  const tabs=[['all','كل المنتجات'],['mine','منتجاتي'],['orders','طلباتي']];
  if(owner)tabs.push(['sales','مبيعات الملفات']);
  return <section className="clipi-market" dir={isRTL()?'rtl':'ltr'}>
    {browsing&&<form className="clipi-market-search" role="search" onSubmit={event=>{
      event.preventDefault();setOffset(0);setSearch(searchInput.trim());
    }}>
      <input type="search" dir="auto" value={searchInput} maxLength={80}
        aria-label={ui('ابحث في سوق كليبي')} placeholder={ui('ابحث عن منتج أو بائع')}
        onChange={event=>{const value=event.target.value;setSearchInput(value);
          if(!value.trim()&&search){setSearch('');setOffset(0);}
        }}/>
      <button type="submit" className="clipi-market-primary">{ui('بحث')}</button>
    </form>}
    {browsing&&!search&&<>
      <div className="clipi-market-hero">
        <div>
          <h2>{ui('اكتشف سوق كليبي')}</h2>
          <p>{ui('تسوّق منتجات محلية ودولية وملفات رقمية بعملة Pi.')}</p>
          <button type="button" onClick={()=>catalogue.current?.scrollIntoView({block:'start'})}>{ui('تصفّح المنتجات')}</button>
        </div>
        <span className="clipi-market-hero-mark" aria-hidden="true"><FeedIcon name="store" size={52}/></span>
      </div>
      <div className="clipi-market-shortcuts">
        <button type="button" disabled={busy} onClick={()=>{changeTab('mine');openDraft()}}>
          <span className="clipi-market-icon"><FeedIcon name="create" size={20}/></span>{ui('أضف سلعتك')}
        </button>
        <button type="button" disabled={busy} onClick={()=>changeTab('orders')}>
          <span className="clipi-market-icon"><FeedIcon name="messages" size={20}/></span>{ui('سجل الطلبات')}
        </button>
      </div>
    </>}
    <nav className="clipi-market-actions clipi-market-nav" aria-label={ui('سوق كليبي')}>
      {tab==='seller'&&<button aria-pressed="true">{ui('منتجات البائع')}</button>}
      {tabs.map(([key,label])=><button key={key} disabled={busy} aria-pressed={tab===key} onClick={()=>changeTab(key)}>{ui(label)}</button>)}
    </nav>
    {browsing&&<div className="clipi-market-catalogue" ref={catalogue}>
      <h2>{ui(search?'نتائج البحث':'تسوّق حسب النوع')}</h2>
      <p className="clipi-market-note">{ui('الأسعار معروضة بعملة Pi. إرسال الطلب لا يخصم أي مبلغ.')}</p>
      <div className="clipi-market-actions" aria-label={ui('نوع المنتج')}>
        {[['','الكل'],['digital','ملفات رقمية'],['physical','سلع للتوصيل']].map(([value,label])=>
          <button type="button" key={value} aria-pressed={category===value} onClick={()=>{setCategory(value);setOffset(0);}}>{ui(label)}</button>)}
      </div>
    </div>}
    {!draft&&!selected&&tab==='mine'&&<div className="clipi-market-actions">
      <button className="clipi-market-primary" disabled={busy} onClick={()=>openDraft()}>{ui('أضف سلعتك')}</button>
    </div>}
    {notice&&<p role="status">{notice}</p>}
    {error&&<p role="alert">{error}</p>}
    {draft?<form className="clipi-market-card" onSubmit={save}>
      <h2>{ui(draft.id?'تعديل المنتج':'أضف سلعتك')}</h2>
      {!draft.id&&<label>{ui('نوع المنتج')}<select value={draft.digital?'file':'item'} onChange={event=>{
        const digital=event.target.value==='file';
        setFile(null);setError('');
        setDraft({...draft,digital,price:digital&&!draft.price?'5':draft.price,photo:''});
      }}><option value="item">{ui('سلعة تحتاج توصيل')}</option><option value="file">{ui('ملف رقمي للتنزيل')}</option></select></label>}
      <label>{ui(draft.digital?'اسم الملف المعروض':'اسم السلعة')}<input required maxLength={70} value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})}/></label>
      <label>{ui('وصف المنتج')}<textarea required maxLength={600} value={draft.description} onChange={e=>setDraft({...draft,description:e.target.value})}/></label>
      <label>{ui('السعر بعملة Pi')}<input required inputMode="decimal" maxLength={12} value={draft.price} onChange={e=>setDraft({...draft,price:e.target.value})}/></label>
      {draft.digital?<>
        {!draft.id&&<label>{ui('الملف الأصلي')}<input type="file" required disabled={busy}
          accept={Object.keys(fileFormats).map(ext=>'.'+ext).join(',')} onChange={pickFile}/></label>}
        {(file||draft.file_name)&&<p><bdi>{file?.name||draft.file_name} · {formatLabel(file?.name||draft.file_name)}</bdi></p>}
        <label>{ui('استخدام الملف وطريقة تعديله')}<textarea required maxLength={400} value={draft.purpose}
          onChange={e=>setDraft({...draft,purpose:e.target.value})}
          placeholder={ui('مثال: قالب سيرة ذاتية يفتح ويتعدل في Word')}/></label>
        <p className="clipi-market-note">{ui('ارفع صورة من محتوى الملف للمعاينة. الملف الأصلي يُنزّل بعد تأكيد الدفع.')}</p>
        <p className="clipi-market-note">{ui('يستلم كليبي دفعة الملف، ويحوّل مالك التطبيق مستحقات البائع.')}</p>
      </>:<>
        <label>{ui('بلد السلعة')}<input required maxLength={60} value={draft.country??''} onChange={e=>setDraft({...draft,country:e.target.value})}/></label>
        <label>{ui('المدينة')}<input required maxLength={50} value={draft.city} onChange={e=>setDraft({...draft,city:e.target.value})}/></label>
        <label>{ui('طريقة التوصيل')}<select required value={draft.delivery??''} onChange={e=>setDraft({...draft,delivery:e.target.value})}>
          <option value="" disabled>{ui('اختر طريقة التوصيل')}</option>
          {Object.entries(deliveryLabels).map(([key,label])=><option key={key} value={key}>{ui(label)}</option>)}
        </select></label>
        <p className="clipi-market-note">{ui('الدفع عبر الوسيط غير متاح حاليًا.')}</p>
      </>}
      {draft.photo&&<img className="clipi-market-detail-image" src={draft.photo} alt={ui('صورة المنتج')}/>}
      <div className="clipi-market-actions">
        <button type="button" disabled={busy} onClick={pickPhoto}>{ui(draft.digital?'اختيار صورة المعاينة':'اختيار صورة المنتج')}</button>
        <button className="clipi-market-primary" disabled={busy}>{ui('حفظ المنتج')}</button>
        <button type="button" disabled={busy} onClick={()=>{setDraft(null);setError('')}}>{ui('إلغاء')}</button>
      </div>
    </form>:<>
      {selected&&<button disabled={busy} onClick={()=>{setSelected(null);setNotice('')}}>{ui('رجوع للمنتجات')}</button>}
      {!data&&!error&&<p role="status">{ui('جاري التحميل…')}</p>}
      {product&&<article className="clipi-market-card">
        <img className="clipi-market-detail-image" src={product.photo} alt={product.title}/>
        <h2><bdi>{product.title}</bdi></h2>
        <p><bdi>{priceLabel(product.price)}</bdi> · <bdi>{product.file_name?formatLabel(product.file_name):[product.city,product.country].filter(Boolean).join(' · ')}</bdi></p>
        {product.file_name?<>
          <p>{ui('الملف الأصلي')} · <bdi>{product.file_name}</bdi></p>
          <p className="clipi-market-description">{ui('استخدام الملف وطريقة تعديله')} · <bdi>{product.file_purpose}</bdi></p>
        </>:<p>{ui('طريقة التوصيل')} · {ui(deliveryLabels[product.delivery]||'اتفق مع البائع على التوصيل')}</p>}
        <p className="clipi-market-description"><bdi>{product.description}</bdi></p>
        <p>{ui('البائع')} · <bdi data-clipi-selectable="true">{product.seller_name}</bdi></p>
        <div className="clipi-market-actions">
          {product.downloadable&&<button className="clipi-market-primary" disabled={busy}
            onClick={()=>download(product.id,product.file_name)}>{ui('تنزيل الملف')}</button>}
          {own?<>
            <button disabled={busy} onClick={()=>openDraft(product)}>{ui('تعديل المنتج')}</button>
            <button disabled={busy} onClick={()=>act(product.featured?'marketUnfeature':'marketFeature',{id:product.id})}>{ui(product.featured?'إزالة المنتج من البث':'عرض المنتج في البث')}</button>
            <button disabled={busy} onClick={()=>{if(window.confirm(ui('إزالة المنتج من السوق؟')))void act('marketHide',{id:product.id},()=>setSelected(null))}}>{ui('إزالة المنتج')}</button>
          </>:<>
            {!product.downloadable&&<button className="clipi-market-primary" disabled={busy} onClick={()=>setBuying(true)}>{ui('شراء')}</button>}
            <button onClick={()=>onMessage({uid:product.seller,name:product.seller_name})}>{ui('مراسلة البائع')}</button>
          </>}
          {actions.map(room=><button key={room.id} onClick={()=>onLive(room.id)}>{ui(room.type==='audio'?'دخول الغرفة الصوتية':'مشاهدة البث المباشر')}</button>)}
        </div>
      </article>}
      {buying&&product&&<BuyDialog product={product} request={request} onClose={()=>setBuying(false)} onSent={offered=>{
        changeTab('orders');
        setNotice(ui(offered?'تم إرسال عرض السعر للبائع':product.file_name?'تابع إلى الدفع من طلباتي':'تم إرسال الطلب للبائع'));
      }}/>}
      {data?.products&&<>{data.products.length?<div className="clipi-market-grid">{data.products.map(item=><button disabled={busy} key={item.id} className="clipi-market-tile" onClick={()=>setSelected(item.id)}>
        <img src={item.photo} alt="" loading="lazy"/>
        <div className="clipi-market-tile-copy">
          <small><bdi>{item.file_name?formatLabel(item.file_name):[item.city,item.country].filter(Boolean).join(' · ')||ui('سلعة للتوصيل')}</bdi></small>
          <strong><bdi>{item.title}</bdi></strong>
          <span className="clipi-market-price"><bdi>{priceLabel(item.price)}</bdi></span>
        </div>
      </button>)}</div>:<p role="status">{ui(search?'ما لقينا منتجات مطابقة':'لا توجد منتجات معروضة')}</p>}
      <div className="clipi-market-actions">{offset>0&&<button onClick={()=>setOffset(n=>Math.max(0,n-9))}>{ui('السابق')}</button>}
      {data.more&&<button onClick={()=>setOffset(n=>n+9)}>{ui('عرض المزيد')}</button>}</div></>}
      {data?.orders&&(data.orders.length?data.orders.map(order=><OrderCard key={order.id} order={order} uid={uid} owner={owner} busy={busy} onMessage={onMessage}
        onPay={order=>run(()=>payMarketOrder(uid,order),null,result=>result)} onDownload={download}
        onAction={(id,action)=>act('marketOrderState',{id,action})}/>):<p>{ui('ما عندك طلبات بعد')}</p>)}
      {data?.orders&&<div className="clipi-market-actions">{offset>0&&<button disabled={busy} onClick={()=>setOffset(n=>n-50)}>{ui('السابق')}</button>}
        {data.more&&<button disabled={busy} onClick={()=>setOffset(n=>n+50)}>{ui('عرض المزيد')}</button>}</div>}
      {data?.sales&&<>
        {data.sales.length?data.sales.map(sale=><article className="clipi-market-card" key={sale.id}>
          <h3><bdi>{sale.title}</bdi></h3>
          <p><bdi><span data-clipi-selectable="true">{sale.seller_name}</span> · {priceLabel(sale.price)}</bdi> · {ui(sale.settled?'تم تحويل المبلغ للبائع':'مستحقات البائع بانتظار التحويل')}</p>
          {!sale.settled&&(settling===sale.id?<form className="clipi-market-actions" onSubmit={event=>{
            event.preventDefault();void act('marketRecordSettlement',{id:sale.id,receipt},()=>{setSettling(null);setReceipt('')},'تم تسجيل التسوية');
          }}>
            <label>{ui('معرّف معاملة التحويل إلى البائع')}<input dir="ltr" required maxLength={64} pattern="[a-fA-F0-9]{64}" value={receipt}
              onChange={event=>setReceipt(event.target.value)}/></label>
            <button disabled={busy}>{ui('تسجيل التحويل المكتمل')}</button>
          </form>:<div className="clipi-market-actions">
            <button disabled={busy} onClick={()=>onMessage({uid:sale.seller,name:sale.seller_name})}>{ui('مراسلة البائع')}</button>
            <button disabled={busy} onClick={()=>{setSettling(sale.id);setReceipt('')}}>{ui('تسجيل التحويل المكتمل')}</button>
          </div>)}
        </article>):<p>{ui('لا توجد مبيعات ملفات للتسوية')}</p>}
        <div className="clipi-market-actions">{offset>0&&<button onClick={()=>setOffset(n=>n-30)}>{ui('السابق')}</button>}
          {data.more&&<button onClick={()=>setOffset(n=>n+30)}>{ui('عرض المزيد')}</button>}</div>
      </>}
    </>}
  </section>;
}

export function MarketShortcut({onClick,overMedia=false,label}){
  return <button type="button" className={'clipi-market-shortcut'+(overMedia?' on-media':'')} onClick={onClick}>
    {label??ui('تسوّق')}
  </button>;
}

function MarketLiveProduct({seller,request,onOpen}){
  const [product,setProduct]=useState(null);
  useEffect(()=>{
    const controller=new AbortController();
    const refresh=()=>{if(!document.hidden)void market(request,'marketFeatured',{seller},controller.signal)
      .then(result=>{if(!controller.signal.aborted)setProduct(result.product)}).catch(()=>{})};
    refresh();
    const timer=setInterval(refresh,12000);
    return ()=>{controller.abort();clearInterval(timer)};
  },[request,seller]);
  if(!product)return null;
  return <button type="button" className="clipi-market-live" onClick={()=>onOpen(seller,product.id)}>
    <bdi>{product.title}</bdi> · <bdi>{priceLabel(product.price)}</bdi>
  </button>;
}

export function RoomMarketActions({seller,uid,request,onOpen}){
  return <div className="clipi-room-market-actions" dir={isRTL()?'rtl':'ltr'}>
    <button type="button" className="clipi-market-live" onClick={()=>onOpen()}>{ui('تسوّق')}</button>
    {seller===uid
      ?<button type="button" className="clipi-market-live" onClick={()=>onOpen(uid)}>{ui('منتجاتي')}</button>
      :seller?.startsWith('pi:')&&<MarketLiveProduct seller={seller} request={request} onOpen={onOpen}/>}
  </div>;
}
