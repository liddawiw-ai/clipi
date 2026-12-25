import {uiError,ui as appText} from './interface-language.mjs';
import {LudoBadge} from './ClipiLudoArt';
import {gameInvitationUrl} from './game-invitations.mjs';
import {copyRoomInvitation,shareRoomInvitation} from './room-invitations.mjs';
import React,{useEffect,useRef,useState} from 'react';
import {Image,Modal,Pressable,ScrollView,Text,TextInput,View,useWindowDimensions} from 'react-native';
import {games,seatsFor,match,move,choices} from './TableRules.mjs';
import {Board,colorForSeat} from './RaceBoards';
import BilliardTable from './BilliardTable';
import {credits} from './vendor/table-notices.mjs';
import {practiceAction} from './PracticeOpponent.mjs';
import {Die,PlayingCard,LastCard} from './TableArt';
import {gameSound,unlockGameAudio,soundEnabled,setGameSound} from './GameAudio';
import ClipiGames,{arcadeGames} from './ClipiGames';
import arenaBadge from './assets/arena/arena-game-tile.webp';

const practice=new Map();
const colors={surface:'#101a29',ink:'#f8e8c6',line:'#785d35',green:'#e5bd69'};
const styles={panel:{backgroundColor:colors.surface,padding:14,gap:12,borderRadius:22,borderWidth:1,borderColor:'#785d35'},row:{flexDirection:'row-reverse',flexWrap:'wrap',gap:6,alignItems:'center'},heading:{fontSize:20,fontWeight:'800',color:colors.ink,textAlign:'right'},text:{fontSize:15,color:colors.ink,textAlign:'right'},input:{backgroundColor:'#1b2b3f',borderColor:colors.line,borderWidth:1,borderRadius:8,padding:10,textAlign:'center',color:colors.ink}};
// The game engine sends these labels as fixed move tokens plus card and piece numbers.
function moveLabel(label){
  return typeof label==='string'?label.replace(/نتيجة النرد|إنزال حجر|حجر|تمرير/g,part=>appText(part)):label;
}
function Action({children,onPress,disabled,selected}){
  return <Pressable accessibilityRole="button" accessibilityState={{disabled:!!disabled,selected:!!selected}} disabled={disabled} onPress={onPress} style={{minHeight:44,paddingVertical:12,paddingHorizontal:14,borderRadius:12,backgroundColor:selected?colors.green:'#21354a',borderWidth:1,borderColor:colors.line,opacity:disabled?.52:1}}>
    <Text style={{textAlign:'center',fontWeight:'700',color:selected?'#20170c':colors.ink}}>{children}</Text></Pressable>;
}
function IconAction({symbol,label,onPress,selected=false,disabled=false}){
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected,disabled}} onPress={onPress} disabled={disabled} style={{width:44,height:44,alignItems:'center',justifyContent:'center',borderRadius:12,borderWidth:1,borderColor:colors.line,backgroundColor:selected?colors.green:'#21354a',opacity:disabled?.52:1}}><Text style={{fontSize:19,color:selected?'#20170c':colors.ink}}>{symbol}</Text></Pressable>;
}
const rules={ludo:'نزّل الحجر بالستة. ارجع حجر الخصم إذا وصلت لخانته خارج الخانات الآمنة. الستة تعطي رمية إضافية. يلزم العدد الدقيق لإيصال الأحجار الأربعة.',jackaroo:'على نفس الجهاز، اختر ورقة تمرّرها لشريكك عند التوزيع. الآس والملك ينزّلان حجرًا أو يتحركان ١ و١٣. الأربعة ترجع للخلف، السبعة تُقسَم بين حجرين، والجاك يبدّل حجرين. باقي الأوراق تتحرك بقيمتها والملكة ١٢. بعد تأمين أحجارك تلعب بأحجار زميلك.',pool:'المس القماش لتوجيه العصا، واختر القوة ثم اضرب. أول كرة ملوّنة تدخل بضربة صحيحة تحدد مجموعتك. بعد إنهاء مجموعتك أدخل الثمانية. الخطأ يعطي الخصم الكرة البيضاء باليد. إدخال الثمانية مبكرًا يخسّر الجولة.'};
export function Play({g,me,names,send,busy,theme,kits=[],effects=[],roomBoard}){
  const [cardIndex,setCardIndex]=useState(null),[piece,setPiece]=useState(null),[rollKey,setRollKey]=useState(0);
  const card=cardIndex===null?null:g.hands?.[me]?.[cardIndex];
  const previous=useRef(g);
  useEffect(()=>{
    const old=previous.current;previous.current=g;
    if(old.winner===null&&g.winner!==null){gameSound('win');return;}
    if(effects[old.turn]&&JSON.stringify(old)!==JSON.stringify(g))gameSound('perk');
    if(g.kind==='pool')return;
    if(g.kind==='jackaroo'&&JSON.stringify(old.lastCard)!==JSON.stringify(g.lastCard))gameSound('card');
    if(JSON.stringify(old.pieces)!==JSON.stringify(g.pieces)){
      const captured=g.pieces.some((row,s)=>row.some((p,i)=>p===-1&&old.pieces[s][i]>=0));gameSound(captured?'capture':'piece');
    }else if(g.kind==='ludo'&&(g.rollNumber!==old.rollNumber||g.note!==old.note)&&g.note?.startsWith('نتيجة النرد')){gameSound('dice');setRollKey(n=>n+1);}
    else if(old.turn!==g.turn&&g.turn===me)gameSound('turn');
  },[g,me]);
  const jack=g.kind==='jackaroo',pool=g.kind==='pool',myTurn=me===g.turn&&g.winner===null,locked=busy||!myTurn;
  useEffect(()=>{setCardIndex(null);setPiece(null);},[g.turn,g.die,g.note,g.winner,!!g.exchange]);
  const valid=React.useMemo(()=>myTurn?choices(g):[],[myTurn,g]);
  const eligible=valid.filter(o=>!jack||Number(o.id.split('/')[0])===card);
  const matches=eligible.filter(o=>piece==null||o.id.split('/')[2]===String(piece));
  const winning=jack?[names[g.winner],names[g.winner+2]].join(' و'):names[g.winner];
  const secured=(seat)=>g.pieces[seat].filter(p=>jack?p>=64:p===56).length;
  const actor=jack&&secured(g.turn)===4?(g.turn+2)%4:g.turn;
  function playOption(id){if(locked)return;setCardIndex(null);setPiece(null);send(jack?{type:'move',id,cardIndex}:{type:'move',id});}
  function tapPawn(seat,index){
    if(locked||seat!==actor)return;
    const available=eligible.filter(o=>Number(o.id.split('/')[2])===index);
    if(available.length===1){playOption(available[0].id);return;}
    if(available.length)setPiece(index);
  }
  const {width}=useWindowDimensions();
  const cardWidth=Math.max(18,Math.min(roomBoard?34:49,Math.floor((width-48)/Math.max(1,g.hands?.[me]?.length||1))-6));
  const lastDie=g.die||Number(g.note?.match(/نتيجة النرد ([1-6])/)?.[1])||0;
  const boardProps={fitHeight:true,fitWidth:!!roomBoard,fastLudo:!!roomBoard&&g.kind==='ludo',kits,viewerSeat:Math.max(0,me),theme,game:g,
    selectedPiece:piece,legalOptions:locked?[]:eligible,hintOption:piece!=null&&matches.length===1?matches[0].id:null,onPiece:tapPawn};
  const jackControls=jack&&<>{kits.some(Boolean)&&<View style={styles.row}>{names.map((name,i)=>kits[i]&&<View key={i} accessibilityLabel={name} style={{backgroundColor:'#173450',borderRadius:5,borderColor:'#efc26b',borderWidth:2,paddingHorizontal:8}}><Text style={{fontSize:15,color:'#efc26b'}}>✥</Text></View>)}</View>}{!!g.lastCard&&<LastCard compact={!!roomBoard} card={g.lastCard} player={names[g.lastCard.seat]}/>}<Text style={styles.text}>{myTurn?(g.exchange?appText('اختر ورقة تمرّرها إلى شريكك'):card==null?appText('اختر ورقة من يدك'):eligible.some(o=>o.id.endsWith('/pass'))?appText('مرّر الورقة لإنهاء الدور'):appText('المس الحجر المضيء لاختيار الحركة')):appText('أوراقك')}</Text>
        <View style={styles.row}>{(g.hands[me]||[]).map((c,i)=><PlayingCard royal={kits[me]} width={cardWidth} key={i} rank={c} suit={g.handSuits?.[me]?.[i]} selected={cardIndex===i} enabled={!locked&&(!!g.exchange||valid.some(o=>Number(o.id.split('/')[0])===c))} onPress={()=>{
          if(g.exchange){send({type:'exchange',cardIndex:i});return;}
          setCardIndex(i);setPiece(null);}}/>)}</View>
      {jack&&card!=null&&<View style={styles.row}>{matches.filter(o=>piece!=null||o.id.endsWith('/pass')).map(o=><Action key={o.id} disabled={locked} onPress={()=>playOption(o.id)}>{moveLabel(o.label)}</Action>)}</View>}</>;
  return <View style={{flex:1,minHeight:0,gap:4}}>
    <Text accessibilityLiveRegion="polite" style={[styles.heading,{padding:5,fontSize:14,borderRadius:12,backgroundColor:g.winner!==null?'#805c20':myTurn?'#176348':'#28394f'}]}>{g.winner!==null?appText('فاز ')+winning:g.turn===me?appText('دورك · ')+names[me]:appText('الدور · ')+names[g.turn]}</Text>
    {pool?<BilliardTable kit={kits[g.turn]} theme={theme} game={g} me={me} locked={locked} send={send} roomBoard={roomBoard}/>:<>
      {!roomBoard&&<View style={styles.row}>{names.map((name,i)=><View key={i} style={{flexDirection:'row-reverse',alignItems:'center',gap:4,paddingVertical:4,paddingHorizontal:8,borderRadius:9,borderWidth:1,borderColor:i===g.turn?'#BB872F':'#ded6c8',backgroundColor:i===g.turn?'#f9e8af':'#f7f3e9'}}>
        <View style={{width:9,height:9,borderRadius:5,backgroundColor:colorForSeat(g,i)}}/><Text style={{color:'#283d32',fontSize:12}}>{name+'  '+secured(i)+'/4'}</Text></View>)}</View>}
      <View style={{flex:1,minHeight:0,justifyContent:"center",alignItems:roomBoard?"stretch":"center"}}>{roomBoard?roomBoard(g,<Board {...boardProps}/>):<Board {...boardProps}/>}</View>
      {!jack&&<View style={{flexDirection:'row-reverse',alignItems:'center',gap:6,height:roomBoard?49:68,flexShrink:0,overflow:'hidden'}}>
        <View style={{width:70,height:roomBoard?49:68,flexShrink:0,alignItems:'center',justifyContent:'center'}}><Die compact={!!roomBoard} royal={kits[g.turn]} value={lastDie} rollKey={rollKey} canRoll={myTurn&&!g.die} busy={busy} onRoll={()=>send({type:'roll'})}/></View>
        <View style={{flex:1,minWidth:0,height:roomBoard?49:68,justifyContent:'center',alignItems:'flex-start'}}>
          {!!g.die&&myTurn&&<Text numberOfLines={2} style={[styles.text,{fontSize:13,lineHeight:18}]}>{appText("المس الحجر المضيء لتحريكه")}</Text>}
        </View></View>}
      {jack&&(roomBoard?<ScrollView style={{flexGrow:0,maxHeight:70}} keyboardShouldPersistTaps="handled">{jackControls}</ScrollView>:jackControls)}
    </>}
    {g.kind==='ludo'?<View style={{height:roomBoard?19:38,flexShrink:0,justifyContent:'center',overflow:'hidden'}}><Text accessibilityLiveRegion="polite" numberOfLines={roomBoard?1:2} style={[styles.text,{fontSize:13,lineHeight:18}]}>{g.note?moveLabel(appText(g.note)):''}</Text></View>:!!g.note&&<Text accessibilityLiveRegion="polite" style={styles.text}>{moveLabel(appText(g.note))}</Text>}
  </View>;
}
function GameOverlay({children,onClose}){
  return <Modal transparent visible animationType="fade" onRequestClose={onClose}><View style={{flex:1,justifyContent:'center',padding:16,backgroundColor:'rgba(0,0,0,.65)'}}><Pressable accessibilityLabel={appText('رجوع للألعاب')} onPress={onClose} style={{position:'absolute',top:0,left:0,right:0,bottom:0}}/><View style={{maxHeight:'85%',backgroundColor:colors.surface,borderRadius:16,padding:10}}><IconAction symbol="×" label={appText('رجوع للألعاب')} onPress={onClose}/><ScrollView>{children}</ScrollView></View></View></Modal>;
}
export function Table({kind,uid,name,request,onBack,invitedCode='',guest=false}){
  const localKey=uid+'/'+kind;
  const [local,setLocal]=useState(()=>invitedCode?null:practice.get(localKey)||null),[count,setCount]=useState(seatsFor(kind)[0]),[privateTurn,setPrivateTurn]=useState(true);
  const [anySeats,setAnySeats]=useState(kind==='ludo');
  const soloKey=localKey+'/solo';
  const [solo,setSolo]=useState(()=>!!practice.get(soloKey)),[onlineMenu,setOnlineMenu]=useState(!!invitedCode);
  const [table,setTable]=useState(null),[lobbies,setLobbies]=useState([]),[code,setCode]=useState(invitedCode);
  const [shareLink,setShareLink]=useState(''),[copyStatus,setCopyStatus]=useState('');
  const linkInput=useRef(null);
  const inviteUrl=table?.code ? gameInvitationUrl(window.location,kind,table.code) : null;
  async function shareTable(){
    const result=await shareRoomInvitation(navigator,{title:appText(games[kind])+' · clipi',url:inviteUrl});
    if(active.current&&result==='unavailable'){setShareLink(inviteUrl);setCopyStatus('');}
  }
  const [issue,setIssue]=useState(''),[offline,setOffline]=useState(false),[busy,setBusy]=useState(false),[confirm,setConfirm]=useState(false),[showRules,setShowRules]=useState(false);
  const [creditsOpen,setCreditsOpen]=useState(false),[sound,setSound]=useState(soundEnabled);
  const active=useRef(true),lock=useRef(false),sequence=useRef(0),refreshing=useRef(false);
  const [shopOpen,setShopOpen]=useState(false),[shop,setShop]=useState(null),[shopBusy,setShopBusy]=useState(false),[shopError,setShopError]=useState('');
  const shopLock=useRef(false);
  const search=useRef(null);
  async function shopAction(op,item){
    if(!request||shopLock.current)return;
    shopLock.current=true;setShopBusy(true);setShopError('');
    try{const v=await request('/account-number',{op,kind,item});if(active.current)setShop(v);}
    catch(e){if(active.current)setShopError(uiError(e,'تعذّر تحميل متجر الألعاب'));}
    finally{shopLock.current=false;if(active.current)setShopBusy(false);}
  }
  useEffect(()=>{if(!guest)void shopAction('tableCosmetics');},[kind,guest]);
  const theme=shop?.catalog?.find(x=>x.id===shop.equipped);
  const [ranking,setRanking]=useState(null),[rankOpen,setRankOpen]=useState(false),[rankError,setRankError]=useState(false);
  useEffect(()=>{
    if(!rankOpen||!request)return;
    let live=true;setRankError(false);
    request('/account-number',{op:'tableRanking',kind}).then(value=>{if(live)setRanking(value)}).catch(()=>{if(live)setRankError(true)});
    return()=>{live=false};
  },[rankOpen,kind,request,table?.phase]);

  function update(data){
    if(!data||!Object.prototype.hasOwnProperty.call(data,'table'))throw Error(appText('خدمة الطاولات غير متاحة الآن'));
    if(data.table?.quick&&data.table.phase==='lobby'){
      search.current??={count:data.table.targetSeats,anySeats:!!data.table.flexible};
    }else if(data.table){search.current=null;}
    setTable(data.table);if(data.lobbies)setLobbies(data.lobbies);setOffline(false);
  }
  async function tableRequest(body){
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),12000);
    try{return await request('/account-number',body,controller.signal);}
    finally{clearTimeout(timeout);}
  }
  async function refresh(){
    if(!request||lock.current||refreshing.current||!active.current)return;
    refreshing.current=true;
    const stamp=++sequence.current;
    try{
      let data=await tableRequest({op:'tableList',kind,visible:!document.hidden});
      if(active.current&&stamp===sequence.current&&!document.hidden&&!data.table&&search.current){
        data=await tableRequest({op:'tableMatch',kind,name,...search.current});
      }
      if(active.current&&stamp===sequence.current){update(data);}
    }catch{if(active.current&&stamp===sequence.current){setOffline(true);}}
    finally{refreshing.current=false;}
  }
  useEffect(()=>{
    active.current=true;return ()=>{active.current=false;sequence.current++;};
  },[]);
  useEffect(()=>{
    if(local)return;
    let cancelled=false,timer;
    async function poll(){await refresh();if(!cancelled)timer=setTimeout(poll,document.hidden?5000:table?.phase==='playing'?850:table?.phase==='lobby'?1100:3000);}
    const resume=()=>{if(!document.hidden)void refresh();};
    window.addEventListener('online',resume);document.addEventListener('visibilitychange',resume);
    void poll();return ()=>{cancelled=true;clearTimeout(timer);window.removeEventListener('online',resume);document.removeEventListener('visibilitychange',resume);};
  },[!!local,table?.phase]);
  async function command(op,extra={}){
    if(lock.current)return;
    unlockGameAudio();lock.current=true;sequence.current++;setBusy(true);setIssue('');
    if(op==='tableMatch')search.current=extra;
    else if(['tableLeave','tableCreate','tableJoin'].includes(op))search.current=null;
    try{
      const data=await tableRequest({kind,op,name,code:table?.code,rev:table?.rev,...extra});
      if(active.current){update(data);setConfirm(false);}
    }catch(e){
      if(active.current){setIssue(e.message||appText('تعذّر تسجيل العملية'));}
    }finally{lock.current=false;if(active.current){setBusy(false);void refresh();}}
  }
  function localSave(g){if(g)practice.set(localKey,g);else practice.delete(localKey);setLocal(g);setConfirm(false);}
  function send(action){
    unlockGameAudio();
    if(!local){void command('tableMove',{action});return;}
    if(solo&&local.turn!==0)return;
    try{const next=move(local,action);if(!solo&&next.turn!==local.turn)setPrivateTurn(true);localSave(next);setIssue('');}
    catch(e){setIssue(uiError(e));}
  }
  function startLocal(withBot){
    search.current=null;sequence.current++;
    unlockGameAudio();setIssue('');setSolo(withBot);practice.set(soloKey,withBot);setPrivateTurn(!withBot);localSave(match(kind,count,Math.random,{partnerExchange:kind==='jackaroo'}));
  }
  useEffect(()=>{
    if(!local||!solo||local.turn===0||local.winner!==null||confirm)return;
    const timer=setTimeout(()=>{
      try{const action=practiceAction(local);if(action)localSave(move(local,action));}
      catch(e){setIssue(e.message||appText('تعذرت حركة الكمبيوتر'));}
    },kind==='pool'&&local.shot?2700:650);
    return ()=>clearTimeout(timer);
  },[local,solo,confirm]);
  const [seconds,setSeconds]=useState(60);
  useEffect(()=>{
    if(local||!table?.deadline)return;
    const end=Date.now()+Math.max(0,table.deadline-table.serverTime);
    const tick=()=>setSeconds(Math.max(0,Math.ceil((end-Date.now())/1000)));
    tick();const timer=setInterval(tick,250);return()=>clearInterval(timer);
  },[local,table?.deadline,table?.serverTime]);
  const game=local||table?.game,me=local?(solo?0:local.turn):table?.me;
  const names=local?Array.from({length:local.count},(_,i)=>!solo?'لاعب '+(i+1):i===0?'أنت':kind==='jackaroo'&&i===2?'شريكك':'الكمبيوتر '+i):table?.players||[];
  return <View style={[styles.panel,{flex:1,minHeight:0,padding:6,gap:4},theme&&{borderWidth:3,borderColor:theme.color}]}>
    <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:4}}>
      <IconAction symbol="×" label={appText("رجوع للألعاب")} onPress={onBack}/>
      <IconAction symbol="?" label={appText("قواعد الطاولة")} selected={showRules} onPress={()=>{setShowRules(v=>!v);setShopOpen(false);setRankOpen(false);}}/>
      <IconAction symbol={sound?'🔊':'🔇'} label={appText(sound?'كتم أصوات اللعبة':'تشغيل أصوات اللعبة')} selected={sound} onPress={()=>{setGameSound(!sound);setSound(!sound)}}/>
      {!guest&&<IconAction symbol="🛍" label={appText('متجر ثيمات الألعاب')} selected={shopOpen} onPress={()=>{setShopOpen(v=>!v);setShowRules(false);setRankOpen(false);void shopAction('tableCosmetics')}}/>}
      {!guest&&<IconAction symbol="🏆" label={appText('التصنيف العالمي')} selected={rankOpen} onPress={()=>{setRankOpen(v=>!v);setShowRules(false);setShopOpen(false);}}/>}
    </View>
    {!game&&<Text style={styles.heading}>{appText(games[kind])}</Text>}{showRules&&<GameOverlay onClose={()=>setShowRules(false)}><><Text style={styles.text}>{appText(rules[kind])}</Text>
      {!!credits[kind]&&<Action onPress={()=>setCreditsOpen(v=>!v)}>{appText("حقوق ملفات اللعبة")}</Action>}
      {creditsOpen&&!!credits[kind]&&<Text selectable dataSet={{clipiSelectable:'true'}} style={[styles.text,{fontSize:12,textAlign:'left',writingDirection:'ltr'}]}>{'Kenney Boardgame Pack (CC0)\n'+credits[kind]}</Text>}</></GameOverlay>}
    {shopOpen&&<GameOverlay onClose={()=>setShopOpen(false)}><View style={{gap:8,padding:12,backgroundColor:'#18283b',borderRadius:12}}>
      {!!shopError&&<Text style={styles.text}>{shopError}</Text>}
      {shop&&<><Text style={styles.heading}>💎 {shop.diamonds}</Text>
      {[{id:'classic',label:'كلاسيكي',cost:0,color:'#cdbeaa'},...shop.catalog].map(item=>{
        const owned=item.id==='classic'||shop.owned.includes(item.id);
        return <View key={item.id} style={{padding:8,borderWidth:2,borderColor:item.color,borderRadius:10,gap:5}}>
          <Text style={styles.heading}>{appText(item.label)} · {item.cost} 💎</Text>
          <Action disabled={shopBusy||shop.equipped===item.id||(!owned&&shop.diamonds<item.cost)} selected={shop.equipped===item.id} onPress={()=>shopAction(owned?'tableEquipCosmetic':'tableBuyCosmetic',item.id)}>{appText(shop.equipped===item.id?'مفعّل':owned?'تفعيل الثيم':'شراء وتفعيل الثيم')}</Action>
        </View>;
      })}</>}
    </View></GameOverlay>}
    {rankOpen&&<GameOverlay onClose={()=>setRankOpen(false)}><View style={{gap:8,padding:12,borderRadius:12,backgroundColor:'#18283b'}}>
      {rankError?<Text style={styles.text}>{appText('تعذّر تحميل التصنيف')}</Text>:!ranking?<Text style={styles.text}>…</Text>:<>
        <Text style={styles.heading}>{appText('مستواك')} {1+Math.floor(ranking.personal.xp/100)} · {ranking.personal.xp} XP</Text>
        <Text style={styles.text}>{appText('المباريات')} {ranking.personal.played} · {appText('الانتصارات')} {ranking.personal.wins}</Text>
        {ranking.ranking.map((row,i)=><View key={i} style={[styles.row,{justifyContent:'space-between',padding:8,borderRadius:8,backgroundColor:row.me?'#1d604c':i<3?'#594422':'#26384c'}]}><Text style={styles.text}>{i+1}. {row.name}</Text><Text style={styles.text}>{row.xp} XP</Text></View>)}
        {!ranking.ranking.length&&<Text style={styles.text}>{appText('لا توجد نتائج بعد')}</Text>}
      </>}
    </View></GameOverlay>}
    <GameBody playing={!!game}>
    {!!issue&&<Text accessibilityLiveRegion="polite" style={styles.text}>{uiError(issue)}</Text>}
    {offline&&!local&&<><Text style={styles.text}>{appText('تعذّر الاتصال بالطاولات. اللعب على نفس الجهاز متاح.')}</Text><Action onPress={refresh}>{appText("إعادة الاتصال")}</Action></>}
    {!local&&!table&&<>
      {seatsFor(kind).length>1&&<View style={styles.row}><Action selected={anySeats} onPress={()=>setAnySeats(true)}>{appText('أي عدد للأونلاين')}</Action>{seatsFor(kind).map(n=><Action key={n} selected={!anySeats&&count===n} onPress={()=>{setAnySeats(false);setCount(n)}}>{n+appText(' لاعبين')}</Action>)}</View>}
      <Action selected disabled={busy||!request} onPress={()=>command('tableMatch',{count,anySeats})}>{appText('العب عالميًا')}</Action>
      <Action disabled={busy||!request} onPress={()=>command('tableCreate',{count,inviteOnly:true})}>{appText('العب مع صديق')}</Action>
      {!!lobbies.length&&<Text style={styles.text}>{appText('طاولات مفتوحة الآن')}</Text>}
        {lobbies.map(t=><Action key={t.code} disabled={busy} onPress={()=>command('tableJoin',{code:t.code})}>{appText('انضم إلى ')+t.host+' · '+t.seats+' / '+(t.capacity||Math.max(...seatsFor(kind)))}</Action>)}
      <Action selected={onlineMenu} onPress={()=>setOnlineMenu(v=>!v)}>{appText('انضم بالرمز')}</Action>
      {onlineMenu&&<>
        <TextInput value={code} autoCapitalize="characters" autoCorrect={false} maxLength={10} onChangeText={setCode} placeholder={appText("رمز الطاولة")} accessibilityLabel={appText("رمز الطاولة")} style={styles.input}/>
        <Action selected disabled={busy||!request||!/^[a-f0-9]{10}$/i.test(code.trim())} onPress={()=>command('tableJoin',{code})}>{appText("انضم إلى الطاولة")}</Action>

      </>}
      <Action onPress={()=>startLocal(true)}>{appText("تدريب ضد الكمبيوتر")}</Action>
      <Action onPress={()=>startLocal(false)}>{appText("العب مع أصحابك على نفس الجهاز")}</Action>
    </>}
    {invitedCode&&table&&table.code!==invitedCode&&<Text style={styles.text}>{appText('غادر طاولتك الحالية للانضمام إلى الدعوة.')}</Text>}
    {!!table&&!local&&!game&&<>
      <Text selectable dataSet={{clipiSelectable:'true'}} style={styles.text}>{appText('رمز الطاولة · ')+table.code}</Text>
      <Text style={styles.text}>{names.join('  ·  ')}</Text>
      <Action onPress={shareTable}>{appText('مشاركة رابط الطاولة')}</Action>
      {shareLink===inviteUrl&&shareLink&&<><TextInput ref={linkInput} accessibilityLabel={appText('رابط الطاولة')} editable={false} selectTextOnFocus value={shareLink} style={styles.input}/>
        <Action onPress={async()=>{const copied=await copyRoomInvitation(navigator,document,linkInput.current,shareLink);if(active.current)setCopyStatus(copied?'تم نسخ الرابط':'حدّد الرابط وانسخه.')}}>{appText('نسخ الرابط')}</Action>
        {!!copyStatus&&<Text accessibilityLiveRegion="polite" style={styles.text}>{appText(copyStatus)}</Text>}</>}
      {table.phase==='lobby'&&table.quick?<Text accessibilityLiveRegion="polite" style={styles.text}>{appText('بانتظار لاعبين حقيقيين')} · {names.length}/{table.targetSeats}</Text>:table.phase==='lobby'&&(table.me===0?<Action selected disabled={busy||offline||!seatsFor(kind).includes(names.length)} onPress={()=>command('tableStart')}>{appText("ابدأ الجولة")}</Action>:<Text style={styles.text}>{appText("بانتظار المضيف لبدء الجولة")}</Text>)}</>}
    {!local&&table?.phase==='playing'&&<View style={{padding:10,borderRadius:12,backgroundColor:'#1d2d40',gap:6}}><Text style={styles.heading}>{appText('وقت الدور')} · {seconds}s</Text><View style={{height:6,borderRadius:3,backgroundColor:'#35485e',overflow:'hidden'}}><View style={{height:6,width:(seconds/60*100)+'%',backgroundColor:seconds<=10?'#ec725e':'#e5bd69'}}/></View></View>}
    {!!game&&(local&&!solo&&kind==='jackaroo'&&privateTurn&&game.winner===null?<Action selected onPress={()=>setPrivateTurn(false)}>{appText('مرّر الجهاز إلى ')+names[me]+appText(' · اعرض أوراقي')}</Action>:
      <Play theme={theme} g={game} me={me} names={names} send={send} busy={busy||(!local&&(offline||seconds===0))}/>)}
    {local&&game?.winner!==null&&game&&<Action selected onPress={()=>startLocal(solo)}>{appText('العب مرة أخرى')}</Action>}
    {!local&&table?.phase==='finished'&&<Action selected disabled={busy||table.rematchReady} onPress={()=>command('tableRematch')}>{appText('العب مرة أخرى')} · {table.rematchCount||0}/{table.players.length}</Action>}
    {(local||table)&&<>{confirm?<><Text style={styles.text}>{game?appText('إنهاء الجولة لكل اللاعبين؟'):appText('مغادرة الطاولة؟')}</Text><View style={styles.row}><Action onPress={()=>setConfirm(false)}>{appText("متابعة اللعب")}</Action><Action disabled={busy} onPress={()=>local?localSave(null):command('tableLeave')}>{appText("تأكيد المغادرة")}</Action></View></>:<Action onPress={()=>setConfirm(true)}>{appText("مغادرة الطاولة")}</Action>}</>}
    </GameBody>
  </View>;
}
function GameBody({playing,children}){return playing?<View style={{flex:1,minHeight:0,gap:4}}>{children}</View>:<ScrollView style={{flex:1}} contentContainerStyle={{gap:6}} keyboardShouldPersistTaps="handled">{children}</ScrollView>;}
// Original Clipi vector badge, inspired by the supplied visual references.
function PoolBadge(){
  return <svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true"><defs><linearGradient id="clipiPoolBlue" x2="0" y2="1"><stop stopColor="#13b9ec"/><stop offset="1" stopColor="#034879"/></linearGradient><radialGradient id="clipiPoolGloss" cx=".28" cy=".2" r=".85"><stop stopColor="#fff" stopOpacity=".85"/><stop offset=".32" stopColor="#fff" stopOpacity="0"/><stop offset="1" stopColor="#000" stopOpacity=".45"/></radialGradient></defs><rect width="64" height="64" rx="12" fill="url(#clipiPoolBlue)"/>{[[19,24,14,'#ffcc29',1],[44,22,14,'#e22532',3],[34,36,18,'#13171e',8]].map(([x,y,r,color,n])=><g key={n}><ellipse cx={x+1} cy={y+r*.8} rx={r} ry={r*.45} fill="#002d47" opacity=".4"/><circle cx={x} cy={y} r={r} fill={color}/><circle cx={x} cy={y} r={r} fill="url(#clipiPoolGloss)"/><circle cx={x} cy={y} r={r*.5} fill="#fff9e5"/><text x={x} y={y+r*.22} textAnchor="middle" fontSize={r*.78} fontWeight="900" fill="#13171e">{n}</text></g>)}<path d="M-3 62 L22 44" stroke="#bc782b" strokeWidth="8" strokeLinecap="round"/><path d="M14 50 L24 42" stroke="#d9b873" strokeWidth="5" strokeLinecap="round"/><path d="M23 43 L26 41" stroke="#a7dded" strokeWidth="4"/></svg>;
}
export default function ProfileGames({uid,name,request,invitation,onDismissInvitation,onOpenArena}){
  const [challenge,setChallenge]=useState(()=>new URLSearchParams(window.location.hash.slice(1)).get('rally'));
  const [kind,setKind]=useState(()=>invitation?.kind||(challenge?'moon-rally':null));
  const [waiting,setWaiting]=useState({});
  const arcade=arcadeGames.find(game=>game.id===kind);
  useEffect(()=>{
    if(kind||!request)return;
    let stopped=false,timer;
    async function poll(){
      if(!document.hidden){
        try{const result=await request('/account-number',{op:'tableWaiting'});if(!stopped)setWaiting(result.waiting||{});}
        catch{if(!stopped)setWaiting({});}
      }
      if(!stopped)timer=setTimeout(poll,5000);
    }
    void poll();return()=>{stopped=true;clearTimeout(timer);};
  },[kind,uid,request]);
  function close(){setKind(null);onDismissInvitation?.();}
  function closeArcade(){
    if(challenge&&arcade?.id==='moon-rally'){
      const url=new URL(window.location.href),hash=new URLSearchParams(url.hash.slice(1));
      hash.delete('rally');url.hash=hash.toString();
      window.history.replaceState(window.history.state,'',url);
      setChallenge(null);
    }
    setKind(null);
  }
  if(arcade)return <Modal visible animationType="none" onRequestClose={closeArcade}>
    <ClipiGames game={arcade} challenge={challenge} userName={name||appText('ضيف')} uid={uid} request={request} onExit={closeArcade}/>
  </Modal>;
  if(kind)return <Modal visible animationType="fade" onRequestClose={close}><View style={{flex:1,backgroundColor:colors.surface,padding:4}}>
    <Table key={uid+kind} kind={kind} uid={uid} name={name} request={request} invitedCode={invitation?.kind===kind?invitation.code:''} onBack={close}/>
  </View></Modal>;
  const entries=[
    ...Object.entries(games).map(([id,label],index)=>({id,label,color:['#203c34','#3a2920','#123d3d'][index]})),
    ...arcadeGames,
    ...(uid?.startsWith('pi:')&&onOpenArena?[{id:'clipi-arena',label:'ساحة كليبي',image:arenaBadge,color:'#294c43',roomOnly:true}]:[]),
  ];
  return <View testID="game-folder" style={{gap:12,backgroundColor:'#101a29',padding:12,borderRadius:22}}>
    <div className="clipi-game-icons">
      {entries.map(({id,label,color,image,roomOnly})=><Pressable key={id} testID={roomOnly?'game-tile-clipi-arena':undefined} accessibilityRole="button" accessibilityLabel={appText(label)} onPress={()=>roomOnly?onOpenArena():setKind(id)} style={{minWidth:0,alignItems:'center',gap:6,paddingVertical:6}}>
        <View accessible={false} style={{width:64,height:64,overflow:'hidden',borderRadius:15,borderWidth:1,borderColor:'#a78c60',backgroundColor:color||colors.surface,alignItems:'center',justifyContent:'center'}}>
          {id==='ludo'?<View style={{width:58,height:58}}><LudoBadge/></View>:
            id==='pool'?<PoolBadge/>:<Image source={image?{uri:image}:require('./assets/tables37/jackaroo-walnut.jpg')} resizeMode="cover" style={{width:64,height:64}}/>}
        </View>
        <Text numberOfLines={2} style={{fontSize:13,color:'#fff4dc',fontWeight:'700',textAlign:'center'}}>{appText(label)}</Text>
        {roomOnly?<span className="clipi-game-new" lang="en" dir="ltr">LIVE</span>:image&&<span className="clipi-game-new" lang="en" dir="ltr">NEW</span>}
        {waiting[id]>0&&<Text style={{fontSize:12,color:'#f5d481',textAlign:'center'}}>{appText('بانتظار اللعب')} · {waiting[id]}</Text>}
      </Pressable>)}
    </div>
  </View>;
}
