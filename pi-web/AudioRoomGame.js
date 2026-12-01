import RoomLudoLayout from './RoomLudoLayout';
import React,{useEffect,useRef,useState,useMemo} from 'react';
import {View,Text,Pressable,ScrollView,Modal} from 'react-native';
import {Play} from './ProfileGames';
import {Board} from './RaceBoards';
import BilliardTable from './BilliardTable';
import {match,seatsFor} from './TableRules.mjs';
import {ui,uiError} from './interface-language.mjs';
import {roomPerks,perkColors,roomGameLabels} from './RoomPerks.mjs';
import {soundEnabled,setGameSound,unlockGameAudio,gameSound} from './GameAudio';

const ink={color:'#fff1d6',textAlign:'center'};
const row={flexDirection:'row',justifyContent:'center',alignItems:'center',flexWrap:'wrap',gap:4};
function Btn({label,press,disabled,selected}){
  return <Pressable accessibilityRole="button" accessibilityState={{disabled:!!disabled,selected:!!selected}} disabled={disabled} onPress={press} style={{padding:9,borderRadius:12,backgroundColor:selected?'#795925':'#243750',opacity:disabled?.5:1}}><Text style={ink}>{label}</Text></Pressable>;
}
export function RoomGamePicker({kind,choose,preview=false}){
  return <View style={row}>{Object.entries(roomGameLabels).map(([key,label])=><Btn key={key} label={ui(label)} selected={key===(kind||'normal')} press={()=>choose(key==='normal'?null:key)}/>)}{preview&&!!kind&&<Preview kind={kind}/>}</View>;
}
function moveEffect(surface,kind){
  if(!surface?.animate||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
  const frames=kind==='pool'?[{boxShadow:'inset -40px 0 22px -20px #8cdce4'},{boxShadow:'inset 40px 0 22px -20px transparent'}]:
    kind==='jackaroo'?[{transform:'perspective(800px) rotateY(-2deg)',filter:'brightness(1.16)'},{transform:'perspective(800px) rotateY(0deg)',filter:'brightness(1)'}]:
    [{boxShadow:'inset 0 0 24px #f5c35c',filter:'brightness(1.18)'},{boxShadow:'inset 0 0 0 transparent',filter:'brightness(1)'}];
  surface.animate(frames,{duration:480,easing:'ease-out'});
}
function Sample({kind,item,color,pulse=0}){
  const surface=useRef(null);
  useEffect(()=>{if(item==='effect')moveEffect(surface.current,kind);},[pulse,item]);
  const game=useMemo(()=>match(kind,seatsFor(kind)[0]),[kind]),isTable=['table','rental'].includes(item);
  return <View ref={surface} style={{height:345,width:'100%',padding:8,backgroundColor:isTable?'#402f22':'#14243a',borderRadius:16,borderWidth:isTable?3:0,borderColor:color}}>
    {item==='frame'&&<View style={{alignSelf:'center',width:52,height:52,borderRadius:26,borderWidth:3,borderColor:color,boxShadow:'0 0 9px '+color,justifyContent:'center'}}><Text style={ink}>🎙</Text></View>}
    <Play g={game} me={0} names={Array.from({length:game.count},(_,i)=>String(i+1))} busy={false} send={()=>{}} kits={[item==='kit']} theme={isTable?{color:kind==='pool'?'#19504b':'#eabe72'}:null}/>
  </View>;
}
function Preview({kind}){
  const [open,set]=useState(false);
  return <><Btn label={ui('معاينة')} press={()=>set(true)}/>{open&&<Sheet close={()=>set(false)}><Sample kind={kind}/></Sheet>}</>;
}
function Sheet({close,children}){
  return <Modal transparent animationType="fade" visible onRequestClose={close}><View style={{flex:1,justifyContent:'center',backgroundColor:'#0009',padding:14}}><ScrollView style={{flexGrow:0,maxHeight:'92%',backgroundColor:'#16263a',borderRadius:18}} contentContainerStyle={{padding:12,gap:8}}><Btn label={ui('إغلاق')} press={close}/>{children}</ScrollView></View></Modal>;
}
export default function AudioRoomGame({table,uid,owner,people,act,requestMic,waiting,renderSeat}){
  const {kind,players,game,rev,owned,looks}=table,host=uid===owner,me=players.indexOf(uid);
  const [shop,setShop]=useState(false),[item,pick]=useState(null),[color,paint]=useState(perkColors[0]),[error,fail]=useState(''),[busy,setBusy]=useState(false),[sound,setSound]=useState(soundEnabled),[expanded,expand]=useState(false),[pulse,setPulse]=useState(0);
  const lock=useRef(false),nonce=useRef(''),flash=useRef(null),last=useRef(null);
  const active=game&&game.winner===null,capacity=Math.max(...seatsFor(kind));
  const self=people.find(p=>p.uid===uid),onMic=self&&(self.seat>0||host&&self.seat===0);
  const names=players.map(id=>people.find(p=>p.uid===id)?.name||'…');
  const kits=players.map(id=>looks.some(x=>x.uid===id&&x.item==='kit'));
  const effects=players.map(id=>looks.some(x=>x.uid===id&&x.item==='effect'));
  useEffect(()=>{
    if(kind==='ludo'&&last.current?.game?.winner===null&&game?.winner!=null)gameSound('win');
    if(game&&last.current&&last.current.rev!==rev&&last.current.game&&effects[last.current.game.turn]&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
      moveEffect(flash.current,kind);
    last.current={game,rev};
  },[rev]);
  async function run(op,data={}){
    if(lock.current)return;
    lock.current=true;setBusy(true);fail('');unlockGameAudio();
    try{await act(op,{rev,...data});return true;}catch(e){fail(uiError(e));return false;}finally{lock.current=false;setBusy(false);}
  }
  function select(key){pick(key);nonce.current=crypto.randomUUID();fail('');unlockGameAudio();if(key==='effect')gameSound('perk');}
  const have=key=>owned.some(x=>x.item===key||key==='rental'&&x.item==='table');
  const number=active?players.length:kind==='ludo'?Math.min(4,Math.max(2,players.length)):capacity;
  // A waiting room always shows a real, read-only board, even with zero seated players.
  // Keep this local preview separate from the authoritative multiplayer match.
  const idleBoard=useMemo(()=>match(kind,number),[kind,number]);
  const boardTheme=table.theme?{color:kind==='pool'?'#19504b':'#eabe72'}:null;
  function seat(index){
    const id=players[index],p=people.find(x=>x.uid===id),frame=looks.find(x=>x.uid===id&&x.item==='frame');
    return <View key={index} style={{minWidth:66,alignItems:'center',padding:3,borderRadius:14,borderWidth:frame?2:0,borderColor:frame?.color}}>
      {p?renderSeat(p):<Text style={ink}>{'🎙 '+(index+1)}</Text>}
    </View>;
  }
  const perspective=me<0?0:me,at=offset=>(perspective+offset)%number;
  const sideStyle={position:'absolute',top:'48%',zIndex:2,backgroundColor:'#182837eb',borderRadius:12};
  const controls=<>
    {me<0&&players.length<capacity&&!active&&<Btn disabled={busy||!!waiting} label={ui(onMic?'انضم إلى الطاولة':waiting?'بانتظار الموافقة':'اصعد إلى المايك')} press={onMic?()=>run('audioJoin'):requestMic}/>}
    {me>=0&&<Btn disabled={busy} label={ui('مغادرة الطاولة')} press={()=>{if(!active||window.confirm(ui('مغادرة الطاولة تنهي الجولة. متابعة؟')))run('audioLeave');}}/>}
    {host&&!active&&<Btn disabled={busy||!seatsFor(kind).includes(players.length)} label={ui('ابدأ الجولة')} press={()=>run('audioStart')}/>}
    <Btn label={ui('امتيازات اللعبة')} press={()=>{pick(null);fail('');setShop(true);}}/>
    <Btn label={sound?'🔊':'🔇'} press={()=>{setGameSound(!sound);setSound(!sound);}}/>
  </>;
  const ludo=kind==='ludo';
  const result=ludo&&game&&game.winner!==null;
  const renderLudoBoard=props=><RoomLudoLayout game={props.game} players={players} people={people} looks={looks}
    viewerSeat={perspective} running={!!active} renderSeat={renderSeat}><Board {...props}/></RoomLudoLayout>;
  const integrated=<div className="clipi-room-ludo-stage" ref={flash}>
    {result?<Text accessibilityLiveRegion="polite" style={ink}>{ui('فاز ')+names[game.winner]}</Text>:game?
      <Play key={players.join('/')} g={game} me={me} names={names} kits={kits} effects={effects} busy={busy}
        send={action=>run('audioMove',{action})} theme={boardTheme} roomBoard={renderLudoBoard}/>:
      <>{renderLudoBoard({game:idleBoard,viewerSeat:perspective,fitHeight:true,fitWidth:true,legalOptions:[],theme:boardTheme})}
        <Text accessibilityLiveRegion="polite" style={ink}>{ui('بانتظار اللاعبين')+' · '+players.length+'/'+capacity}</Text></>}
    <div className="clipi-room-ludo-toolbar">{controls}</div>
    {!!error&&!shop&&<Text style={ink}>{error}</Text>}
  </div>;
  const board=ludo?null:<View ref={flash} style={{gap:4,padding:6,borderRadius:15,backgroundColor:table.theme?'#433321':'#15253a',borderWidth:1,borderColor:table.theme?'#eabe72':'#40536b'}}>
    <View style={row}>{seat(at(number===4?2:1))}</View>
    <View style={{justifyContent:'center',minHeight:number>2?100:0}}>
    {number===4&&<View style={[sideStyle,{left:0}]}>{seat(at(3))}</View>}{number>2&&<View style={[sideStyle,{right:0}]}>{seat(at(number===4?1:2))}</View>}
    {game?<View style={{height:kind==='pool'?330:400,marginHorizontal:number>2?30:0}}><Play key={kind+'/'+players.join('/')} g={game} me={me} names={names} kits={kits} effects={effects} busy={busy} send={action=>run('audioMove',{action})} theme={table.theme?{color:kind==='pool'?'#19504b':'#eabe72'}:null}/></View>:<View style={{gap:4,marginHorizontal:number>2?30:0}}>
      <View testID="audio-game-waiting-board" style={{height:kind==='pool'?330:300,justifyContent:'center',alignItems:'center'}}>
        {kind==='pool'?<BilliardTable game={idleBoard} me={-1} locked send={()=>{}} theme={boardTheme}/>:<Board game={idleBoard} viewerSeat={perspective} fitHeight legalOptions={[]} theme={boardTheme}/>}
      </View>
      <Text accessibilityLiveRegion="polite" style={ink}>{ui('بانتظار اللاعبين')+' · '+players.length+'/'+capacity}</Text>
    </View>}</View>
    <View style={row}>{seat(at(0))}</View>
    <View style={row}>
      {controls}
      {!expanded&&<Btn label="⛶" press={()=>expand(true)}/>}
    </View>
    {!!error&&!shop&&<Text style={ink}>{error}</Text>}
  </View>;
  return <>{ludo?integrated:!expanded&&<ScrollView nestedScrollEnabled>{board}</ScrollView>}{!ludo&&expanded&&<Sheet close={()=>expand(false)}>{board}</Sheet>}
    {shop&&<Sheet close={()=>setShop(false)}><Text style={ink}>{ui('امتيازات اللعبة')}</Text>
      {Object.entries(roomPerks).filter(([,p])=>!p.host||host).map(([key,p])=><Btn key={key} selected={item===key} label={ui(p.label)+' · '+(have(key)?ui('مملوك'):p.cost+' 💎')+' · '+(p.days?p.days+' '+ui('يوم'):ui(key==='rental'?'لهذا البث':'دائم'))+' · '+ui('معاينة')} press={()=>select(key)}/>)}
      {item&&<>{item==='frame'&&<View style={row}>{perkColors.map(c=><Pressable key={c} accessibilityRole="button" accessibilityLabel={c} onPress={()=>paint(c)} style={{width:36,height:36,borderRadius:18,backgroundColor:c,borderColor:'white',borderWidth:color===c?3:0}}/>)}</View>}
        <Sample kind={kind} item={item} color={color} pulse={pulse}/>
        {item==='effect'&&<Btn label={ui('معاينة المؤثر')} press={()=>{unlockGameAudio();gameSound('perk');setPulse(n=>n+1);}}/>}
        <Btn disabled={busy} label={(have(item)?ui('تفعيل'):ui('شراء')+' · '+roomPerks[item].cost+' 💎')+' · '+ui(roomPerks[item].label)} press={async()=>{if(await run('audioPerk',{item,color,nonce:nonce.current}))setShop(false);}}/></>}
      {host&&table.theme&&<Btn label={ui('الطاولة الأصلية')} press={async()=>{if(await run('audioClassic'))setShop(false);}}/>}
      {!!error&&<Text style={ink}>{error}</Text>}
    </Sheet>}</>;
}
