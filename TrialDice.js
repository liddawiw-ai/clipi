import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Image,ScrollView,StyleSheet,View} from 'react-native';
import {Text,TouchableOpacity} from './ControlSurface';
import {randomUUID} from 'expo-crypto';

export const trialDiceCover=require('./assets/trial-dice-cover.webp');
const choices=[['small','صغير','Small','2–6'],['seven','سبعة','Seven','7'],['big','كبير','Big','8–12']];
const dice=['⚀','⚁','⚂','⚃','⚄','⚅'];

export default function TrialDice({locale,request}){
  const ar=locale==='ar';
  const t=(arabic,english)=>ar?arabic:english;
  const format=value=>new Intl.NumberFormat(ar?'ar':'en').format(value);
  const [game,setGame]=useState(null);
  const [choice,setChoice]=useState('small');
  const [stake,setStake]=useState(10);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [reload,setReload]=useState(0);
  const session=useRef(null);
  const pending=useRef(null);
  const sending=useRef(false);
  const [retry,setRetry]=useState(false);
  useEffect(()=>{
    const controller=new AbortController();
    session.current=controller;
    request('phoneTrialDiceState',{},undefined,controller.signal).then(state=>{
      if(!controller.signal.aborted)setGame(state);
    }).catch(failure=>{
      if(!controller.signal.aborted)setError(failure.message);
    });
    return ()=>controller.abort();
  },[request,reload]);

  async function play(){
    const signal=session.current?.signal;
    if(!signal||signal.aborted||sending.current||(!pending.current&&(!game||game.diamonds<stake)))return;
    const attempt=pending.current??{nonce:randomUUID(),choice,stake};
    pending.current=attempt;
    sending.current=true;
    setError('');setBusy(true);
    try{
      const next=await request('phoneTrialDicePlay',attempt,undefined,signal);
      if(!signal.aborted){
        pending.current=null;setRetry(false);
        setGame(previous=>({...previous,...next}));
      }
    }catch(failure){
      if(!signal.aborted){
        if(failure.status>=400&&failure.status<429)pending.current=null;
        setRetry(Boolean(pending.current));setError(failure.message);
      }
    }finally{
      sending.current=false;
      if(!signal.aborted)setBusy(false);
    }
  }

  const round=game?.round;
  const winner=choices.find(([id])=>id===round?.winner);
  const net=round?round.payout-round.stake:0;
  const disabled=busy||!game;
  function action(label,onPress,locked=false){
    return <TouchableOpacity accessibilityRole="button" disabled={locked} onPress={onPress}
      style={[s.play,locked&&s.disabled]}><Text style={s.playText}>{label}</Text></TouchableOpacity>;
  }
  return <ScrollView style={s.scroller} contentContainerStyle={s.content}>
    <Image accessible={false} source={trialDiceCover} resizeMode="contain" style={s.cover}/>
    <Text style={s.balance}>{t('ألماس تجريبي','Trial diamonds')} · {game?format(game.diamonds):'…'} 💎</Text>
    <Text style={s.note}>{t('اختبار خاص بالمالك. في كل جولة رهانان للمحاكاة على «صغير» و«كبير».','Private owner test. Each round includes simulated stakes on Small and Big.')}</Text>
    {!game&&!error&&<ActivityIndicator color="#FFDD82"/>}
    <View style={s.options}>
      {choices.map(([id,arabic,english,range])=><TouchableOpacity key={id} accessibilityRole="button"
        accessibilityState={{selected:choice===id}} disabled={disabled||retry} onPress={()=>setChoice(id)}
        style={[s.option,choice===id&&s.selected]}><Text style={s.optionText}>{t(arabic,english)}</Text>
        <Text style={s.note}>{range}</Text></TouchableOpacity>)}
    </View>
    <View style={s.options}>
      {game?.stakes.map(amount=>{
        const locked=disabled||retry||game.diamonds<amount;
        return <TouchableOpacity key={amount} accessibilityRole="button" accessibilityState={{selected:stake===amount,disabled:locked}}
          disabled={locked} onPress={()=>setStake(amount)} style={[s.option,stake===amount&&s.selected,locked&&s.disabled]}>
          <Text style={s.optionText} numberOfLines={1} adjustsFontSizeToFit>{format(amount)}</Text>
        </TouchableOpacity>;
      })}
    </View>
    {error?<Text accessibilityRole="alert" style={s.error}>{error}</Text>:null}
    {!game&&error?action(t('إعادة المحاولة','Retry'),()=>{setError('');setReload(value=>value+1)}):
      action(busy?t('جارٍ رمي النرد…','Rolling…'):retry?t('تحقق من الرمية','Check roll'):t('ارمِ النرد','Roll dice'),play,disabled||!retry&&game?.diamonds<stake)}
    {round&&!busy&&<View accessible accessibilityLiveRegion="polite" style={s.results}>
      <Text style={s.dice}>{dice[round.die1-1]} {dice[round.die2-1]}</Text>
      <Text style={s.balance}>{round.die1} + {round.die2} = {round.die1+round.die2} · {winner&&t(winner[1],winner[2])}</Text>
      <Text style={s.optionText}>{t('الدفعة','Payout')} {format(round.payout)} · {t('الصافي','Net')} {net>0?'+':''}{format(net)}</Text>
      <Text style={s.note}>{t('الصندوق','Prize pool')} {format(round.prizePool)} · {t('حصة التطبيق التجريبية','Trial platform share')} {format(round.trialPlatformShare)}</Text>
      {round.prizePool===0&&<Text style={s.note}>{t('ما في فائز بهالجولة','No winner this round')}</Text>}
    </View>}
  </ScrollView>;
}

const s=StyleSheet.create({
  scroller:{flex:1},content:{padding:12,gap:8,alignItems:'stretch'},
  cover:{width:'100%',height:122},balance:{color:'#FFDE8A',fontSize:15,fontWeight:'800',textAlign:'center'},
  note:{color:'#EBD6EC',fontSize:12,textAlign:'center'},options:{flexDirection:'row',gap:6},
  option:{flex:1,minHeight:42,justifyContent:'center',alignItems:'center',borderWidth:1,borderColor:'#A56693',borderRadius:9,padding:4},
  optionText:{color:'white',fontSize:14,fontWeight:'800',textAlign:'center'},selected:{backgroundColor:'#671650',borderColor:'#FFCE72'},
  error:{color:'#FFB7BA',textAlign:'center'},play:{minHeight:44,borderRadius:10,backgroundColor:'#FFC75D',alignItems:'center',justifyContent:'center'},
  playText:{color:'#351428',fontWeight:'900',fontSize:15},disabled:{opacity:.5},results:{alignItems:'center',gap:4,paddingBottom:8},
  dice:{color:'#FFF0CC',fontSize:40},
});
