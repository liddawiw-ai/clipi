import {premiumRequest,recoverPiPayment} from './premium-payment';
import {uiError,ui as appText,interfaceLocale} from './interface-language.mjs';
import {BalanceCard} from './ClipiSurfaces';
import './wallet.css';
import {WalletLinkGuide} from './WalletLinkGuide';
import {premiumItems,limitedOffer} from './premium-catalog.mjs';
import React,{useState,useEffect,useRef} from 'react';
import {auth,piSdk} from './services';
import {rewardDiamonds,packs,packPrice,diamondsPerPi} from '../worker/diamond-wallet.mjs';
async function walletRequest(op,page){
  const token=await auth().currentUser.getIdToken();
  const response=await fetch('/account-number',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({op,page})});
  if(!response.ok)throw Error(appText(op==='wallet'?'تعذر تحديث المحفظة':'تعذّر تحميل سجل الشراء'));
  return response.json();
}
export function walletRead(){return walletRequest('wallet')}
const purchaseStatus={completed:'مكتملة',pending:'بانتظار التأكيد',cancelled:'ملغاة'};
function PiPurchaseHistory({uid,wallet}){
  const [page,setPage]=useState(0),[result,setResult]=useState(null),[error,setError]=useState('');
  useEffect(()=>{
    if(!wallet)return;
    let active=true;
    walletRequest('piPurchaseHistory',page).then(history=>{
      if(active&&auth().currentUser?.uid===uid){setResult(history);setError('')}
    }).catch(error=>{if(active&&auth().currentUser?.uid===uid)setError(uiError(error))});
    return ()=>{active=false};
  },[page,uid,wallet]);
  const locale=interfaceLocale();
  function turn(next){setResult(null);setError('');setPage(next)}
  return <section className="clipi-wallet-section" aria-labelledby="clipi-purchases">
    <h3 id="clipi-purchases">{appText('سجل مشتريات Pi')}</h3>
    {error?<p role="status">{error}</p>:!result?<p role="status">{appText('جارٍ تحميل سجل الشراء')}</p>:
      result.rows.length===0?<p>{appText('لا توجد عمليات شراء بعملة Pi')}</p>:<ul className="clipi-wallet-list">
      {result.rows.map(row=><li className="clipi-wallet-entry" key={row.kind+':'+row.payment}>
        <div className="clipi-wallet-entry-top">
          <div className="clipi-wallet-entry-name">
            <span className={`clipi-wallet-entry-icon is-${row.kind}`} aria-hidden="true">{row.kind==='diamonds'?'💎':'✦'}</span>
            <strong>{appText(row.kind==='diamonds'?'شحن الماس':row.sku==='vip'?'العضوية الملكية':row.sku===limitedOffer.id?limitedOffer.label:premiumItems[row.sku]?.label??'الامتيازات')}</strong>
          </div>
          {row.amount!=null&&<bdi className="clipi-wallet-amount">{row.amount.toLocaleString(locale,{maximumFractionDigits:7})} Pi</bdi>}
        </div>
        <div className="clipi-wallet-entry-meta">
          <span className={`clipi-wallet-status is-${row.status}`}>{appText(purchaseStatus[row.status])}</span>
          {row.diamonds!=null&&<bdi>{row.diamonds.toLocaleString(locale)} 💎</bdi>}
          {row.created!=null&&<time dateTime={new Date(row.created*1000).toISOString()}>{new Date(row.created*1000).toLocaleDateString(locale)}</time>}
        </div>
        <details className="clipi-wallet-details">
          <summary>{appText('معرّف دفعة PI')}</summary>
          <bdi data-clipi-selectable="true" dir="ltr">{row.payment}</bdi>
        </details>
      </li>)}
    </ul>}
    {(page>0||result?.hasMore)&&<div className="clipi-wallet-pagination">
      {page>0&&<button type="button" onClick={()=>turn(page-1)}>{appText('السابق')}</button>}
      {result?.hasMore&&<button type="button" onClick={()=>turn(page+1)}>{appText('التالي')}</button>}
    </div>}
  </section>;
}

function PaidGiftHistory({gifts,uid}){
  const locale=interfaceLocale();
  return <section className="clipi-wallet-section" aria-labelledby="clipi-paid-gifts">
    <h3 id="clipi-paid-gifts">{appText('آخر الهدايا المدفوعة')}</h3>
    {gifts.length===0?<p>{appText('لا توجد هدايا مدفوعة بعد')}</p>:<ul className="clipi-wallet-list">
      {gifts.map((gift,index)=>{
        const received=gift.host===uid;
        return <li className="clipi-wallet-entry" key={gift.receipt?gift.sender+gift.receipt:index}>
          <div className="clipi-wallet-entry-top">
            <div className="clipi-wallet-entry-name">
              <span className="clipi-wallet-entry-icon" aria-hidden="true">🎁</span>
              <strong>{appText(gift.gift)}</strong>
            </div>
            <bdi className="clipi-wallet-amount">{gift.cost.toLocaleString(locale)} 💎</bdi>
          </div>
          <div className="clipi-wallet-entry-meta">
            <span className={`clipi-wallet-status ${received?'is-completed':''}`}>{appText(received?'واردة':'مرسلة')}</span>
            {received&&(gift.units?
              <span>{appText('رصيد سابق')} <bdi>{(gift.units/20).toLocaleString(locale)} Pi</bdi></span>:
              <span>{appText('ماسات للمكافأة')} <bdi>{rewardDiamonds(gift.cost).toLocaleString(locale)}</bdi></span>)}
          </div>
          {(gift.room||gift.receipt)&&<details className="clipi-wallet-details">
            <summary>{appText('تفاصيل الهدية')}</summary>
            {gift.room&&<div>{appText('غرفة')} <bdi data-clipi-selectable="true" dir="ltr">{gift.room}</bdi></div>}
            {gift.receipt&&<div>{appText('معرّف الهدية')} <bdi data-clipi-selectable="true" dir="ltr">{gift.receipt}</bdi></div>}
          </details>}
        </li>;
      })}
    </ul>}
  </section>;
}

async function payment(action,data){
  const response=await fetch('/pi-gifts/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  if(!response.ok)throw Error(appText('تعذر تأكيد الدفعة. تحقق من المحفظة قبل إعادة المحاولة.'));
}
export function DiamondWallet({uid,onHelp,onEarnings,openPacks=false}){
  const [data,setData]=useState(null),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
  const [receipt,setReceipt]=useState(''),[restoreMessage,setRestoreMessage]=useState('');
  const [linkMessage,setLinkMessage]=useState('');
  const [editingWallet,setEditingWallet]=useState(false);
  const [unlinkAddress,setUnlinkAddress]=useState(null);
  const [walletDraft,setWalletDraft]=useState(''),[walletChoices,setWalletChoices]=useState([]);
  const [managedPacks,setManagedPacks]=useState([]);
  useEffect(()=>{
    const request=new AbortController();
    async function load(){
      try{
        const response=await fetch('/owner-pi-packs',{signal:request.signal});
        const data=await response.json();
        if(!request.signal.aborted&&response.ok&&Array.isArray(data.packs))setManagedPacks(data.packs);
      }catch{}
    }
    void load();
    const timer=setInterval(load,9000);
    return ()=>{clearInterval(timer);request.abort();};
  },[]);
  const lock=useRef(false);
  const revision=useRef(0);
  useEffect(()=>{
    if(openPacks)document.getElementById('clipi-packs')?.scrollIntoView({block:'start'});
  },[openPacks]);
  useEffect(()=>{setWalletDraft('');setWalletChoices([]);setLinkMessage('');setEditingWallet(false);setUnlinkAddress(null);setData(null)},[uid]);
  useEffect(()=>{if(data?.walletDraftAddress)setWalletDraft(previous=>previous||data.walletDraftAddress)},[data?.walletDraftAddress]);
  const paymentPiUid=uid.startsWith('pi:')?uid:null;
  async function refresh(){
    const ticket=++revision.current;
    const snapshot=await walletRead();
    if(ticket===revision.current&&auth().currentUser?.uid===uid)setData(snapshot);
  }
  useEffect(()=>{
    let active=true,timer;
    async function sync(){
      if(!active||document.hidden)return;
      try{await refresh()}catch(error){if(active)setMessage(uiError(error))}
    }
    void sync();
    timer=setInterval(sync,15000);
    document.addEventListener('visibilitychange',sync);
    return ()=>{active=false;revision.current++;clearInterval(timer);document.removeEventListener('visibilitychange',sync)};
  },[uid]);
  async function linkWallet(){
    if((editingWallet||walletDraft)&&!/^G[A-Z2-7]{55}$/.test(walletDraft)){setLinkMessage(appText('أدخل عنوان محفظة صالحًا'));return}
    if(lock.current)return;
    lock.current=true;setBusy(true);setLinkMessage('');
    try{
      const user=auth().currentUser;
      if(user?.uid!==uid)throw Error(appText('تغيّر الحساب المفتوح. أعد التحقق.'));
      const sdk=piSdk();
      const session=await sdk.authenticate(['username','wallet_address'],()=>{});
      if(auth().currentUser?.uid!==uid||'pi:'+session.user.uid!==paymentPiUid)
        throw Error(appText('حساب Pi المفتوح مختلف عن حساب التطبيق.'));
      const token=await user.getIdToken();
      const verify=walletAddress=>fetch('/account-number',{method:'POST',
        headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
        body:JSON.stringify({op:'linkHostWallet',accessToken:session.accessToken,walletAddress,replaceWallet:editingWallet})});
      const selected=walletDraft||undefined;
      let response=await verify(selected);
      if(response.status===422&&typeof sdk.Wallet?.getUserMigratedWalletAddresses==='function'){
        let choices=[];
        try{
          const migrated=await sdk.Wallet.getUserMigratedWalletAddresses();
          choices=[...new Set((migrated?.wallets||[]).map(w=>w.publicKey).filter(a=>typeof a==='string'&&/^G[A-Z2-7]{55}$/.test(a)))];
        }catch{}
        if(auth().currentUser?.uid===uid){
          setWalletChoices(choices);
          if(!selected&&choices.length===1){
            setWalletDraft(choices[0]);
            response=await verify(choices[0]);
          }
        }
      }
      const result=await response.json();
      if(!response.ok)throw Error(uiError(result.error,'تعذّر ربط المحفظة. حاول مجددًا.'));
      if(auth().currentUser?.uid===uid){
        revision.current++;
        setData(previous=>({...previous,walletAddress:result.walletAddress}));
        setEditingWallet(false);setWalletDraft('');setWalletChoices([]);
        setLinkMessage(appText('تم ربط محفظتك.'));
      }
    }catch(error){setLinkMessage(uiError(error,'تعذّر ربط المحفظة. حاول مجددًا.'))}
    finally{lock.current=false;setBusy(false)}
  }
  async function unlinkWallet(){
    if(lock.current||!unlinkAddress)return;
    lock.current=true;setBusy(true);setLinkMessage('');
    try{
      const user=auth().currentUser;
      if(user?.uid!==uid)throw Error(appText('تغيّر الحساب المفتوح. أعد التحقق.'));
      const token=await user.getIdToken();
      const response=await fetch('/account-number',{method:'POST',
        headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
        body:JSON.stringify({op:'unlinkHostWallet',walletAddress:unlinkAddress})});
      if(auth().currentUser?.uid!==uid)return;
      if(response.status===409){
        setUnlinkAddress(null);
        await refresh();
      }
      if(!response.ok)throw Error(uiError((await response.json()).error,'تعذّر إلغاء ربط المحفظة. حاول مجددًا.'));
      revision.current++;
      setData(previous=>({...previous,walletAddress:null,walletDraftAddress:null}));
      setEditingWallet(false);setWalletDraft('');setWalletChoices([]);setUnlinkAddress(null);
      setLinkMessage(appText('تم إلغاء ربط المحفظة.'));
    }catch(error){if(auth().currentUser?.uid===uid)setLinkMessage(uiError(error,'تعذّر إلغاء ربط المحفظة. حاول مجددًا.'))}
    finally{lock.current=false;setBusy(false)}
  }
  async function restore(){
    if(lock.current)return;
    lock.current=true;setBusy(true);setRestoreMessage('');
    try{
      const ids=new Map((data?.pending||[]).map(p=>[p.payment,'diamond_pack']));
      const session=await piSdk().authenticate(['username','payments'],p=>{
        const kind=p.metadata?.kind;
        if(kind==='diamond_pack'||kind==='premium_service')ids.set(p.identifier,kind);
      });
      if(auth().currentUser?.uid!==uid||'pi:'+session.user.uid!==paymentPiUid)
        throw Error(appText('ادخل بحساب PI نفسه'));
      const {accessToken}=session;
      const requested=receipt.trim();
      if(requested){
        const kind=ids.get(requested);
        ids.clear();
        ids.set(requested,kind);
      }else{
        const premium=await premiumRequest({op:'premiumState'},uid).catch(()=>null);
        for(const pending of premium?.pending||[])ids.set(pending.payment,'premium_service');
      }
      const restoreDiamonds=paymentId=>payment('restore',{paymentId,kind:'diamond_pack',accessToken});
      const restorePremium=paymentId=>premiumRequest({op:'premiumRestore',paymentId,accessToken},uid);
      let restored=false;
      for(const [paymentId,kind] of ids){
        if(auth().currentUser?.uid!==uid)return;
        try{
          if(kind==='premium_service'){
            const result=await restorePremium(paymentId);
            restored=restored||result.completed===true;
          }else if(kind==='diamond_pack'){
            await restoreDiamonds(paymentId);
            restored=true;
          }else{
            const result=await restorePremium(paymentId).catch(async()=>{
              await restoreDiamonds(paymentId);
              return {completed:true};
            });
            restored=restored||result.completed===true;
          }
        }catch{}
      }
      await refresh();
      setRestoreMessage(appText(restored?'تم التحقق من الشراء وتحديث المحفظة':'لم نجد دفعة مؤكدة لاستعادتها. تحقق من معرّف الدفعة في محفظة Pi.'));
    }catch(e){setRestoreMessage(uiError(e))}finally{lock.current=false;setBusy(false)}
  }
  async function buy(diamonds,pack){
    if(lock.current)return;
    lock.current=true;setBusy(true);setMessage('');
    const finish=text=>{lock.current=false;setBusy(false);setMessage(text)};
    try{
      const sdk=piSdk(),pending=[];
      const session=await sdk.authenticate(['username','payments'],p=>{if(p.transaction?.txid)pending.push(p)});
      if('pi:'+session.user.uid!==paymentPiUid)throw Error(appText('ادخل بحساب PI نفسه'));
      const accessToken=session.accessToken;
      for(const old of pending)await recoverPiPayment(old,accessToken,uid);
      if(pending.length){await refresh();finish(appText('تمت مراجعة الدفعة السابقة'));return}
      await sdk.createPayment({amount:pack?pack.piMicros/1000000:packPrice(diamonds),memo:'Clipi · '+diamonds+' diamonds',
        metadata:{kind:'diamond_pack',uid,diamonds,...(pack?{packId:pack.id,packRevision:pack.revision}:{rate:diamondsPerPi})}},{
        onReadyForServerApproval:id=>payment('approve',{paymentId:id,kind:'diamond_pack',accessToken}).catch(e=>setMessage(uiError(e))),
        onReadyForServerCompletion:async(id,txid)=>{try{await payment('complete',{paymentId:id,txid,kind:'diamond_pack',accessToken});await refresh();finish(appText('تم شحن الماس'))}catch(e){finish(e.message)}},
        onCancel:async paymentId=>{
          finish(appText('أُلغي الدفع'));
          try{await payment('recordCancellation',{paymentId,kind:'diamond_pack',accessToken});await refresh()}catch{}
        },onError:()=>finish(appText('تعذر إتمام الشراء'))
      });
    }catch(e){finish(e.message)}
  }
  return <section className="clipi-wallet-cards" dir="auto">
    <BalanceCard icon="💎" tone="sky" label={appText('الماس المشترى')} value={data?.diamonds??'…'} action={appText('شحن')} onPress={()=>document.getElementById('clipi-packs')?.scrollIntoView({block:'start'})}/>
    {Number.isSafeInteger(data?.moralBalance)&&<>
      <BalanceCard icon="♡" tone="rose" label={appText('رصيد تفاعلي')} value={data.moralBalance.toLocaleString()+' 💎'}/>
      <p>{appText('لهدايا الغرف فقط. لا يولّد مكافآت ولا يُسحب أو يُحوّل إلى Pi.')}</p>
    </>}
    <BalanceCard icon="♡" tone="rose" label={appText('الماس المستهدف')} value={(data?.receivedDiamonds??'…')+' 💎'}/>
    <p>{appText('كل ماسة مشتراة يرسلها لك مستخدم في هدية تُضاف إلى هذا الإجمالي.')}</p>
    <BalanceCard icon="✦" tone="sand" label={appText('مكافآت المضيف')} value={(data?data.rewardPi:'…')+' PI'}/>
    <button type="button" onClick={onEarnings}>{appText('محفظة المضيف')}</button>
    {paymentPiUid&&<>
      {data?.walletAddress&&<p>{appText('محفظة Pi المرتبطة')} · <bdi dir="ltr">{data.walletAddress.slice(0,6)}…{data.walletAddress.slice(-6)}</bdi></p>}
      <WalletLinkGuide key={uid}><button type="button" disabled={busy||!data||!!unlinkAddress} onClick={linkWallet}>{appText(editingWallet?'تحقق من العنوان الجديد':data?.walletAddress?'تحديث ربط المحفظة':'اربط محفظتي')}</button></WalletLinkGuide>
      <a href="pi://wallet.pinet.com" target="_top">{appText('فتح محفظة Pi')}</a>
      <p>{appText('إذا لم تفتح المحفظة، اختر Wallet من الصفحة الرئيسية في Pi Browser.')}</p>
      {data?.walletAddress&&!editingWallet&&!unlinkAddress&&<>
        <button type="button" disabled={busy} onClick={()=>{setWalletDraft('');setWalletChoices([]);setLinkMessage('');setEditingWallet(true)}}>{appText('تغيير عنوان المحفظة')}</button>
        <button type="button" disabled={busy} onClick={()=>{setLinkMessage('');setUnlinkAddress(data.walletAddress)}}>{appText('إلغاء ربط المحفظة')}</button>
      </>}
      {unlinkAddress&&<div role="group" aria-label={appText('إلغاء ربط المحفظة')}>
        <p>{appText('هل تريد إلغاء ربط هذه المحفظة؟ سيبقى رصيدها فيها ويمكنك ربطها مجددًا.')} <bdi dir="ltr">{unlinkAddress.slice(0,6)}…{unlinkAddress.slice(-6)}</bdi></p>
        <button type="button" disabled={busy} onClick={unlinkWallet}>{appText('تأكيد إلغاء الربط')}</button>
        <button type="button" disabled={busy} onClick={()=>{setUnlinkAddress(null);setLinkMessage('')}}>{appText('إلغاء')}</button>
      </div>}
      {(!data?.walletAddress||editingWallet)&&<div>
        {editingWallet&&<><p>{appText('يبقى العنوان الحالي معتمدًا حتى التحقق من العنوان الجديد.')}</p><button type="button" disabled={busy} onClick={()=>{setEditingWallet(false);setWalletDraft('');setLinkMessage('')}}>{appText('إلغاء')}</button></>}
        {walletChoices.map(a=><button type="button" key={a} onClick={()=>setWalletDraft(a)}><bdi>{a.slice(0,8)}…{a.slice(-8)}</bdi></button>)}
        <input dir="ltr" autoComplete="off" spellCheck={false} maxLength={56} aria-label={appText('عنوان محفظة Pi')} placeholder="G…" value={walletDraft} onChange={e=>setWalletDraft(e.target.value.trim().toUpperCase())}/>
        <p>{appText('العنوان اليدوي غير موثق ولا يُستخدم للسحب حتى التحقق من Pi.')}</p>
        <button type="button" disabled={busy||!/^G[A-Z2-7]{55}$/.test(walletDraft)} onClick={async()=>{
          if(lock.current)return;
          lock.current=true;setBusy(true);
          try{
            const user=auth().currentUser;if(user?.uid!==uid)throw Error('Account changed');
            const token=await user.getIdToken();
            const response=await fetch('/account-number',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({op:'saveHostWalletDraft',walletAddress:walletDraft})});
            if(!response.ok)throw Error(appText('تعذر حفظ العنوان'));
            if(auth().currentUser?.uid===uid){setLinkMessage(appText('تم حفظ العنوان للمراجعة فقط'));await refresh()}
          }catch(e){setLinkMessage(uiError(e))}finally{lock.current=false;setBusy(false)}
        }}>{appText('حفظ العنوان للمراجعة')}</button>
      </div>}
      <p role="status">{data?.walletAddress?appText('تم ربط محفظتك.'):data?.walletDraftAddress?appText('تم حفظ العنوان للمراجعة فقط'):appText('المحفظة غير مرتبطة')}</p>
      {linkMessage&&<p role="status">{linkMessage}</p>}
    </>}
    <p>{appText('التقدّم نحو المكافأة التالية')} · <bdi>{data?.progress??'…'} / 10,000 💎</bdi></p>
    <p>{appText('كل 10,000 ماسة هدايا تُسجّل للمضيف مكافأة قدرها 5 PI داخل كليبي.')}</p>
    {data?.ownerBox&&<section aria-label={appText('صندوق ماس المالك')}>
      <h3>{appText('صندوق ماس المالك')}</h3>
      <BalanceCard icon="💎" tone="sky" label={appText('الماس المشحون للمستخدمين')} value={data.ownerBox.sold}/>
      <BalanceCard icon="◇" tone="sand" label={appText('الماس المستخدم في الهدايا')} value={data.ownerBox.gifted}/>
    </section>}
    {!!data?.earningsUnits&&<p>{appText('رصيد سابق محفوظ')} · {data.earningsUnits/20} PI</p>}
    <button onClick={()=>refresh().catch(e=>setMessage(uiError(e)))}>{appText('تحديث الرصيد')}</button>
    {paymentPiUid&&<div><input aria-label={appText('معرّف دفعة PI')} placeholder={appText('معرّف دفعة PI (اختياري)')} value={receipt} onChange={e=>setReceipt(e.target.value)}/><button disabled={busy} onClick={restore}>{appText('استعادة شراء سابق')}</button>{restoreMessage&&<p role="status">{restoreMessage}</p>}</div>}
    <PiPurchaseHistory key={uid} uid={uid} wallet={data}/>
    {data?.purchases?.some(p=>p.payment.includes(':')&&!p.payment.startsWith('native:pi:'))&&<section>
      <h3>{appText('سجل شحن الماس')}</h3>
      {data.purchases.filter(p=>p.payment.includes(':')&&!p.payment.startsWith('native:pi:')).map(p=>
        <p key={p.payment}>{p.diamonds} 💎 · {p.payment}{p.reversed?' · '+appText('ماس مسترد')+' '+p.reversed:''}</p>)}
    </section>}
    <button onClick={onHelp}>{appText('مشكلة في عملية شراء')}</button>
    <section className="clipi-wallet-section" aria-labelledby="clipi-packs">
      <h3 id="clipi-packs">{appText('شراء الماس')}</h3>
      {paymentPiUid?<div className="clipi-wallet-packs">
        {managedPacks.map(pack=><button type="button" key={pack.id} disabled={busy} onClick={()=>buy(pack.diamonds+pack.bonus,pack)}>
          <strong>{interfaceLocale()==='ar'?pack.nameAr:pack.nameEn}</strong>
          <bdi className="clipi-wallet-pack-count">{pack.diamonds.toLocaleString(interfaceLocale())} 💎
            {pack.bonus>0?' + '+pack.bonus.toLocaleString(interfaceLocale()):''}</bdi>
          <bdi className="clipi-wallet-pack-price">{(pack.piMicros/1000000).toLocaleString(interfaceLocale(),{maximumFractionDigits:6})} Pi</bdi>
        </button>)}
        {packs.map(n=><button type="button" key={n} disabled={busy} onClick={()=>buy(n)}>
          <bdi className="clipi-wallet-pack-count">{n.toLocaleString(interfaceLocale())} 💎</bdi>
          <bdi className="clipi-wallet-pack-price">{packPrice(n).toLocaleString(interfaceLocale())} Pi</bdi>
        </button>)}
      </div>:<p>{appText('ادخل بحساب PI لشراء الماس')}</p>}
      {message&&<p role="status">{appText(message)}</p>}
    </section>
    {data&&<PaidGiftHistory gifts={data.history} uid={uid}/>}

  </section>
}
