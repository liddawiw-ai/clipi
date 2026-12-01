import {ui} from './interface-language.mjs';
import React,{useEffect,useRef,useState} from 'react';
import {AccessibilityInfo,Image,Pressable,StyleSheet,Text,View} from 'react-native';
import {cardName} from './TableRules.mjs';

const cardFaces={
  clubs:require('./assets/external-tables/clubs.png'),
  diamonds:require('./assets/external-tables/diamonds.png'),
  hearts:require('./assets/external-tables/hearts.png'),
  spades:require('./assets/external-tables/spades.png'),
};
const suitNames={clubs:'السباتي',diamonds:'الديناري',hearts:'الكبة',spades:'البستوني'};
const dice=require('./assets/external-tables/dice.png');

function Sprite({source,frame,columns,rows,width,height}){
  const x=frame%columns, y=Math.floor(frame/columns);
  return <View accessible={false} pointerEvents="none" style={{width,height,overflow:'hidden',direction:'ltr'}}>
    <Image accessible={false} fadeDuration={0} resizeMode="stretch" source={source}
      style={{position:'absolute',start:-x*width,top:-y*height,width:width*columns,height:height*rows}}/>
  </View>;
}

function cardLabel(rank,suit){
  return ui('ورقة')+' '+cardName(rank)+(Object.hasOwn(suitNames,suit)?' '+ui(suitNames[suit]):'');
}
export function CardFace({rank,suit,width=49}){
  const height=width*190/140;
  if(Object.hasOwn(cardFaces,suit))return <Sprite source={cardFaces[suit]} frame={rank-1} columns={7} rows={2} width={width} height={height}/>;
  return <View style={[styles.legacyCard,{width,height}]}><Text style={styles.rank}>{cardName(rank)}</Text></View>;
}
export function LastCard({card,player,compact}){
  const label=ui('آخر ورقة')+' · '+player;
  return <View accessible accessibilityLabel={label+'، '+cardLabel(card.rank,card.suit)}
    style={{flexDirection:'row-reverse',gap:8,alignItems:'center',marginTop:2}}>
    <CardFace rank={card.rank} suit={card.suit} width={compact?19:30}/>
    <Text style={{color:compact?'#fff1d6':'#48544D',fontSize:13,fontWeight:'600'}}>{label}</Text>
  </View>;
}
export function PlayingCard({rank,suit,enabled,selected,onPress,royal,width=49}){
  return <Pressable accessibilityRole="button" accessibilityLabel={cardLabel(rank,suit)}
    accessibilityState={{selected,disabled:!enabled}} disabled={!enabled} onPress={onPress}
    style={[styles.cardFrame,{backgroundColor:royal?'#574126':'transparent',borderColor:selected?'#BB872F':royal?'#f6d082':'transparent',opacity:enabled?1:.71}]}>
    <CardFace rank={rank} suit={suit} width={width}/>
  </Pressable>;
}

const tumbleFrames=[[3,-15,-2],[6,9,-5],[2,18,-6],[5,-8,-4],[1,5,-1],[4,-3,0]];
export function Die({value,rollKey,canRoll,busy,onRoll,royal,compact}){
  const [motionLimited,setMotionLimited]=useState(false),[step,setStep]=useState(-1);
  const previousRoll=useRef(rollKey);
  useEffect(()=>{
    let mounted=true;
    AccessibilityInfo.isReduceMotionEnabled?.().then(v=>{if(mounted)setMotionLimited(v);}).catch(()=>{});
    const subscription=AccessibilityInfo.addEventListener?.('reduceMotionChanged',setMotionLimited);
    return ()=>{mounted=false;subscription?.remove?.();};
  },[]);
  useEffect(()=>{
    if(previousRoll.current===rollKey||motionLimited){previousRoll.current=rollKey;setStep(-1);return;}
    previousRoll.current=rollKey;
    let frame=0;
    setStep(frame);
    const timer=setInterval(()=>{
      frame++;
      if(frame===tumbleFrames.length){clearInterval(timer);setStep(-1);}
      else setStep(frame);
    },compact?32:58);
    return ()=>clearInterval(timer);
  },[rollKey,motionLimited,compact]);
  const [face,rotation,rise]=step<0?[value||5,0,0]:tumbleFrames[step];
  const pips={1:[[1,1]],2:[[0,0],[2,2]],3:[[0,0],[1,1],[2,2]],4:[[0,0],[2,0],[0,2],[2,2]],5:[[0,0],[2,0],[1,1],[0,2],[2,2]],6:[[0,0],[2,0],[0,1],[2,1],[0,2],[2,2]]};
  const id=React.useId().replace(/[^a-zA-Z0-9_-]/g,'');
  const paint=name=>'url(#'+id+name+')';
  const die=<svg aria-hidden="true" width={compact?47:64} height={compact?45:62} viewBox="0 0 100 100" style={{display:'block',transform:'translateY('+rise+'px) rotate('+rotation+'deg)'}}>
    <defs>
      <linearGradient id={id+'red'} x2=".75" y2="1"><stop stopColor={royal?"#fff4a0":"#ff7977"}/><stop offset=".33" stopColor={royal?"#d99b31":"#f4384e"}/><stop offset="1" stopColor={royal?"#90522b":"#a01031"}/></linearGradient>
      <linearGradient id={id+'blue'} x2=".85" y2="1"><stop stopColor="#538eff"/><stop offset=".55" stopColor="#275ccc"/><stop offset="1" stopColor="#142f83"/></linearGradient>
      <linearGradient id={id+'sky'} x2="1" y2=".5"><stop stopColor="#bcf2ff"/><stop offset=".48" stopColor="#70bfff"/><stop offset="1" stopColor="#4992ef"/></linearGradient>
    </defs>
    <ellipse cx="50" cy="91" rx="39" ry="6" fill="#030a17" opacity=".48"/>
    <path d="M9 25Q9 20 14 19L59 8Q64 7 69 10L89 22Q93 25 93 30V67Q93 72 89 75L67 88Q62 91 57 89L16 78Q9 76 9 70Z" fill={paint('blue')} stroke="#91baff" strokeWidth="2"/>
    <path d="M12 22L59 10Q63 9 67 11L89 24L63 41Z" fill={paint('sky')}/>
    <path d="M10 25Q10 22 14 23L58 36Q64 38 64 43V84Q64 89 58 87L16 76Q10 74 10 68Z" fill={paint('red')} stroke="#ff929e" strokeWidth="1.5"/>
    <path d="M17 26L56 38M68 39L88 27" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity=".75"/>
    {pips[face].map(([x,y])=><g key={x+'-'+y} transform={'translate('+(21+x*15)+' '+(38+y*14+x*4)+') rotate(-9)'}>
      <ellipse cy="1" rx="4.8" ry="5.4" fill="#861536"/><ellipse rx="4.3" ry="4.8" fill="#fffaf6"/>
    </g>)}
  </svg>;
  if(canRoll)return <button type="button" aria-label={ui('ارمِ النرد')} disabled={busy} onClick={onRoll}
    style={{display:'grid',placeItems:'center',width:compact?49:68,height:compact?47:66,padding:0,border:0,borderRadius:14,background:'transparent',cursor:busy?'wait':'pointer'}}>{die}</button>;
  if(!value&&step<0)return null;
  return <span role="img" aria-label={ui('نتيجة النرد')+' '+value}>{die}</span>;
}
const styles=StyleSheet.create({
  cardFrame:{padding:2,borderWidth:2,borderRadius:8,alignItems:'center',justifyContent:'center'},
  legacyCard:{backgroundColor:'#FFFDF8',borderColor:'#C2BAA9',borderWidth:1,borderRadius:5,alignItems:'center',justifyContent:'center'},
  rank:{fontSize:26,color:'#293631',fontWeight:'700'},
});
