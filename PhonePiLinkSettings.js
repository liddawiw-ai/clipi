import React,{useEffect,useRef,useState} from 'react';
import {View} from 'react-native';
import {Text} from './ControlSurface';

// This view receives the Expo token from the already authenticated registration
// hook. Only the temporary public-to-owner pairing code is displayed.
export default function PhonePiLinkSettings({uid,token,request,locale,activate,cardStyle,titleStyle,textStyle,button:Button}){
  const [enabled,setEnabled]=useState(null),[code,setCode]=useState(''),[expires,setExpires]=useState(0),[now,setNow]=useState(Date.now()),[busy,setBusy]=useState(false),[error,setError]=useState(false);
  const version=useRef(null),writing=useRef(false),arabic=locale==='ar',t=(ar,en)=>arabic?ar:en;
  useEffect(()=>{
    const session={uid,token};version.current=session;writing.current=false;
    setEnabled(null);setCode('');setExpires(0);setBusy(false);setError(false);
    if(token)request('/account-number',{op:'phonePiStatus',token})
      .then(result=>{if(version.current===session)setEnabled(result.enabled===true);})
      .catch(()=>{if(version.current===session)setError(true);});
    return ()=>{version.current=null;};
  },[uid,token,request]);
  useEffect(()=>{
    if(!code||!token)return;
    const session=version.current;
    let checking=false;
    const timer=setInterval(async()=>{
      if(version.current!==session||writing.current)return;
      const stamp=Date.now();setNow(stamp);
      if(stamp>=expires){setCode('');return;}
      if(checking)return;
      checking=true;
      try{
        const result=await request('/account-number',{op:'phonePiStatus',token});
        if(version.current===session&&!writing.current&&result.enabled){setEnabled(true);setCode('');setExpires(0);}
      }catch{}finally{checking=false;}
    },2000);
    return ()=>clearInterval(timer);
  },[code,expires,token,request]);
  async function action(op){
    if(writing.current||!token)return;
    writing.current=true;setBusy(true);setError(false);const session=version.current;
    try{
      const result=await request('/account-number',{op,token,...(op==='phonePiCode'?{consent:true}:{})});
      if(version.current!==session)return;
      setEnabled(result.enabled===true);
      setCode(typeof result.code==='string'&&/^[A-F0-9]{20}$/.test(result.code)?result.code:'');
      const stamp=Date.now();setNow(stamp);setExpires(stamp+Math.min(300,Number(result.expiresIn)||0)*1000);
    }catch{if(version.current===session)setError(true);}
    finally{if(version.current===session){writing.current=false;setBusy(false);}}
  }
  const time=Math.max(0,Math.ceil((expires-now)/1000));
  return <View style={cardStyle} testID="phone-pi-relay-settings">
    <Text style={titleStyle}>{t('إشعارات نسخة Pi','Pi notifications')}</Text>
    <Text style={textStyle}>{t('استقبل إشعارات حسابك على Pi من خلال هذا الهاتف فقط. لا يتم ربط الحسابين أو الأرصدة.','Receive your Pi account notifications on this phone only. Accounts and balances remain separate.')}</Text>
    {!token?<><Text style={textStyle}>{t('فعّل إشعارات كليبي أولاً.','Enable Clipi phone notifications first.')}</Text>
      <Button title={t('تفعيل الإشعارات','Enable notifications')} onPress={activate}/></>:
      enabled===true?<><Text style={textStyle}>{t('يتم استقبال إشعارات نسخة Pi.','Pi notifications are linked.')}</Text>
      <Button disabled={busy} title={t('إلغاء الربط','Disconnect')} onPress={()=>action('phonePiRevoke')}/></>:
      <><Text style={textStyle}>{t('أنشئ رمز الربط وأدخله بنفسك داخل نسخة Pi خلال ٥ دقائق. لا تشارك الرمز مع أحد.','Generate a pairing code and enter it yourself in the Pi edition within 5 minutes. Do not share it.')}</Text>
      {!!code&&time>0&&<View style={{gap:6,alignItems:'center'}}>
        <Text selectable testID="phone-pi-pair-code" style={[titleStyle,{fontSize:18,letterSpacing:1,writingDirection:'ltr'}]}>{code.match(/.{1,4}/g).join('-')}</Text>
        <Text style={textStyle}>{t('ينتهي الرمز خلال','Code expires in')} {Math.floor(time/60)}:{String(time%60).padStart(2,'0')}</Text>
        <Button disabled={busy} title={t('إلغاء الرمز','Cancel code')} onPress={()=>action('phonePiRevoke')}/>
      </View>}
      <Button disabled={busy} title={t('أوافق، أنشئ رمز الربط','Agree, generate pairing code')} onPress={()=>action('phonePiCode')}/>
      {enabled===null&&<Button disabled={busy} title={t('التحقق من الربط','Check connection')} onPress={()=>action('phonePiStatus')}/>}</>}
      {error&&<Text accessibilityLiveRegion="polite" style={textStyle}>{t('تعذّر تحديث الربط، حاول مرة ثانية.','Could not update your connection. Try again.')}</Text>}
  </View>;
}
