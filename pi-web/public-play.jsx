import React,{useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import firebase from 'firebase/compat/app';
import 'firebase/compat/auth';
import {Table} from './ProfileGames';
import {configureInterface} from './interface-language.mjs';
import {gameInvitation} from './game-invitations.mjs';
import './public-play.css';

const names={ludo:['لودو','Ludo'],jackaroo:['جاكارو','Jackaroo'],pool:['بلياردو','Billiards']};
const kind=location.pathname.split('/')[2];
const language=(localStorage.getItem('clipi.language.v2')||navigator.language).startsWith('ar')?'ar':'en';
const label=(ar,en)=>language==='ar'?ar:en;
configureInterface(location.origin,language);
const webAuth=firebase.initializeApp({
  apiKey:'AIzaSyAjP8dTGO_XdWrtmNRZQS4fifNalGzI2wI',
  authDomain:'clipi-f67c0.firebaseapp.com',projectId:'clipi-f67c0',
  appId:CLIPI_WEB_APP_ID||undefined
},'clipi-public-web').auth();

webAuth.languageCode=language;
const verified=user=>Boolean(user&&(user.emailVerified||user.phoneNumber));

async function accountRequest(path,input,signal){
  const user=webAuth.currentUser;
  if(!verified(user)||user.isAnonymous)throw Error(label('سجّل الدخول','Sign in'));
  const token=await user.getIdToken();
  const response=await fetch(path,{method:'POST',signal,headers:{
    'Content-Type':'application/json',Authorization:'Bearer '+token
  },body:JSON.stringify(input)});
  const data=await response.json();
  if(!response.ok)throw Error(data.error||label('تعذّر الاتصال','Connection failed'));
  return data;
}
function VerifyEmail({user,onVerified}){
  const [message,setMessage]=useState(''),[busy,setBusy]=useState(false);
  async function act(send){
    setBusy(true);
    try{
      if(send){await user.sendEmailVerification();setMessage(label('أرسلنا رابط التحقق. تفقّد البريد الوارد والبريد غير المرغوب فيه.','Verification link sent. Check your inbox and spam folder.'));}
      else{
        await user.reload();
        if(user.emailVerified){await user.getIdToken(true);onVerified();}
        else setMessage(label('افتح رابط التحقق ثم اضغط «تحققت من بريدي».','Open your verification link, then select “I verified my email”.'));
      }
    }catch{setMessage(label('تعذّر إتمام الطلب. حاول مجددًا بعد قليل.','Could not complete the request. Please try again shortly.'));}
    finally{setBusy(false);}
  }
  return <section className="auth"><h1>{label('تأكيد البريد الإلكتروني','Verify your email')}</h1>
    <p>{user.email}</p><p>{label('افتح رسالة Firebase الخاصة بكليبي واضغط رابط التحقق، ثم ارجع إلى هذه الصفحة.','Open the Clipi verification email and follow its link, then return here.')}</p>
    <button disabled={busy} onClick={()=>act(false)}>{label('تحققت من بريدي','I verified my email')}</button>
    <button className="switch" disabled={busy} onClick={()=>act(true)}>{label('إرسال رابط التحقق','Send verification link')}</button><p role="status">{message}</p></section>;
}
function PhoneForm(){
  const box=useRef(null),captcha=useRef(null);
  const [challenge,setChallenge]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
  useEffect(()=>()=>captcha.current?.clear(),[]);
  async function submit(event){
    event.preventDefault();const fields=new FormData(event.currentTarget);setBusy(true);setError('');
    try{
      if(challenge)await challenge.confirm(String(fields.get('code')).trim());
      else{
        captcha.current?.clear();
        captcha.current=new firebase.auth.RecaptchaVerifier(box.current,{size:'normal'},webAuth.app);
        setChallenge(await webAuth.signInWithPhoneNumber(String(fields.get('phone')).trim(),captcha.current));
      }
    }catch{setError(challenge?label('تحقق من الرمز أو اطلب رسالة جديدة.','Check the code or request another message.'):label('تعذّر إرسال الرسالة. تحقق من الرقم ومفتاح الدولة.','Could not send the message. Check the number and country code.'));}
    finally{setBusy(false);}
  }
  return <form onSubmit={submit}>
    {challenge?<label>{label('رمز الرسالة','SMS code')}<input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required/></label>:<>
      <label>{label('رقم الهاتف مع مفتاح الدولة','Phone with country code')}<input type="tel" dir="ltr" name="phone" placeholder="+962…" required/></label>
      <label><input type="checkbox" required/> {label('أوافق على شروط الخدمة وإرسال رقمي إلى Google للتحقق برسالة نصية.','I agree to the terms and to sending my number to Google for SMS verification.')}</label></>}
    <div ref={box} hidden={!!challenge}/>{error&&<p role="alert">{error}</p>}
    <button disabled={busy}>{challenge?label('تأكيد الرمز','Confirm code'):label('إرسال رمز SMS','Send SMS code')}</button>
    {challenge&&<button type="button" className="switch" disabled={busy} onClick={()=>{setChallenge(null);setError('');}}>{label('تغيير الرقم أو إعادة الإرسال','Change number or resend')}</button>}</form>;
}
function AccountForm(){
  const [phone,setPhone]=useState(false);
  const [register,setRegister]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
  async function submit(event){
    event.preventDefault();
    const fields=new FormData(event.currentTarget);
    setError('');setBusy(true);
    try{
      const email=String(fields.get('email')).trim(),password=String(fields.get('password'));
      if(register){
        const credential=await webAuth.createUserWithEmailAndPassword(email,password);
        await credential.user.sendEmailVerification();
      }
      else await webAuth.signInWithEmailAndPassword(email,password);
    }catch(e){
      const messages={
        'auth/email-already-in-use':label('البريد مسجّل. اختر تسجيل الدخول.','This email is registered. Choose sign in.'),
        'auth/weak-password':label('اختر كلمة مرور أقوى.','Choose a stronger password.'),
        'auth/network-request-failed':label('تحقق من اتصالك وحاول مجددًا.','Check your connection and try again.'),
        'auth/too-many-requests':label('حاول مجددًا بعد قليل.','Please try again later.')
      };
      setError(messages[e.code]||(register?label('تعذّر إنشاء الحساب. تحقق من بياناتك.','Could not create the account. Check your details.'):label('تعذّر الدخول. تحقق من البريد وكلمة المرور.','Could not sign in. Check your email and password.')));
    }finally{setBusy(false);}
  }
  return <section className="auth"><h1>{register?label('إنشاء حساب جديد','Create an account'):label('تسجيل الدخول','Sign in')}</h1>
    {CLIPI_PHONE_ENABLED&&<button className="switch" disabled={busy} onClick={()=>{setPhone(!phone);setError('');}}>{phone?label('استخدام البريد','Use email'):label('استخدام رقم الهاتف','Use phone number')}</button>}
    {phone?<PhoneForm/>:<form key={String(register)} onSubmit={submit}>
      <label>{label('البريد الإلكتروني','Email')}<input name="email" type="email" dir="ltr" autoComplete="email" required/></label>
      <label>{label('كلمة المرور','Password')}<input name="password" type="password" autoComplete={register?'new-password':'current-password'} minLength={register?6:undefined} required/></label>
      {register&&<label><input type="checkbox" required/> {label('أوافق على','I agree to the')} <a href="/terms" target="_blank" rel="noreferrer">{label('شروط الخدمة','terms of service')}</a></label>}
      {error&&<p role="alert">{error}</p>}
      <button disabled={busy}>{register?label('إنشاء الحساب','Create account'):label('دخول','Sign in')}</button>
    </form>}<button className="switch" disabled={busy} onClick={()=>{setRegister(!register);setError('');}}>{register?label('لدي حساب · تسجيل الدخول','Already registered? Sign in'):label('إنشاء حساب جديد','Create an account')}</button></section>;
}
function PublicPlay(){
  const [user,setUser]=useState(undefined);
  const [,setRevision]=useState(0);
  const ready=verified(user);
  const [clips,setClips]=useState([]),[feedError,setFeedError]=useState(false);
  useEffect(()=>webAuth.onAuthStateChanged(account=>setUser(account&&!account.isAnonymous?account:null)),[]);
  useEffect(()=>{
    if(!ready||kind)return;
    const controller=new AbortController();setFeedError(false);setClips([]);
    accountRequest('/account-number',{op:'shortList'},controller.signal).then(data=>{
      if(!controller.signal.aborted)setClips(data.clips);
    }).catch(()=>{if(!controller.signal.aborted)setFeedError(true);});
    return ()=>controller.abort();
  },[user,ready]);
  if(ready&&names[kind])return <div className="play-table"><Table guest kind={kind} uid={user.uid} name={user.displayName||label('لاعب كليبي','Clipi player')} request={accountRequest} invitedCode={gameInvitation(location)?.code} onBack={()=>location.assign('/play')}/></div>;
  return <main><header><a href="/play" className="brand">clipi</a>{user?<button className="switch" onClick={()=>webAuth.signOut()}>{label('تسجيل الخروج','Sign out')}</button>:<a href={'/room'+location.search}>{label('دخول Pi','Pi sign-in')}</a>}</header>
    {user===undefined?<p role="status">…</p>:!user?<AccountForm/>:!ready?<VerifyEmail user={user} onVerified={()=>setRevision(n=>n+1)}/>:<>
    <h1>{label('الألعاب','Games')}</h1><nav>{Object.entries(names).map(([id,title])=><a key={id} href={'/play/'+id}><img src={'/game-art/'+id+'.jpg'} alt=""/><b>{label(...title)}</b></a>)}</nav>
    <h2>{label('المقاطع','Clips')}</h2>{feedError&&<p role="status">{label('تعذّر تحميل أحدث المقاطع.','Recent clips could not be loaded.')}</p>}
    <div className="clips">{[...clips,...['palace','aurora','dunes'].map(id=>({id,starter:true}))].map(clip=><article key={clip.id}><video controls playsInline preload="none" onPlay={e=>document.querySelectorAll('video').forEach(v=>{if(v!==e.currentTarget)v.pause();})} poster={clip.starter?'/shorts/starter/'+clip.id+'.jpg':undefined} src={clip.starter?'/shorts/starter/'+clip.id+'.mp4':'/shorts/media/'+clip.id}/>{clip.title&&<p>{clip.title}</p>}</article>)}</div></>}
    <footer><a href="/privacy">{label('الخصوصية','Privacy')}</a><a href="/terms">{label('شروط الخدمة','Terms')}</a></footer></main>;
}
createRoot(document.getElementById('app')).render(<PublicPlay/>);
