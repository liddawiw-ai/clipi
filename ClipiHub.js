import RoyalFrame from './RoyalFrame';
import {hasRoyalFrame} from './premium-catalog.mjs';
import {validNameStyle} from './profile-name-style.mjs';
import {ui as appText} from './interface-language.mjs';
import {ProfilePeople} from './ProfilePeople';
import {HostLevels} from './RoomHostCard';
import {theme} from './ClipiTheme';
import GoldFrame from './GoldFrame';
import CopyableId from './CopyableId';
import React,{useEffect,useRef,useState} from 'react';
import {Image, ScrollView, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View} from 'react-native';

const ink = theme.ink;
const muted = theme.secondary;
const accent = theme.accent;
const covers = ['#d0eadf', '#dce6f9', '#f6e2d0', '#e9e1f2'];

export function ClipiDock({items, page, onNavigate}) {
  return <View style={[s.dock,page==='home'&&{backgroundColor:'#050505',borderTopColor:'#151515',direction:'ltr',flexDirection:'row-reverse'}]}>
    {items.map(({id, icon, label}) => {
      const active = id === page;
      const create = id === 'create';
      return <TouchableOpacity key={id} accessibilityRole="tab" accessibilityState={{selected:active}}
        style={s.dockItem} onPress={()=>onNavigate(id)}>
        <Text style={[s.dockIcon,active&&s.active,create&&s.createIcon,page==='home'&&{color:active||create?'#fff':'#bbb',backgroundColor:'transparent'},create&&page==='home'&&{borderWidth:2,borderColor:'#fff',borderRadius:18}]}>{icon}</Text>
        <Text numberOfLines={1} style={[s.dockLabel,active&&s.active,page==='home'&&{color:active?'#fff':'#bbb'}]}>{label}</Text>
      </TouchableOpacity>;
    })}
  </View>;
}

export function HubScreen({title, action, backAction, children, dock, scrollable=true}) {
  return <View style={s.screen}>
    <StatusBar barStyle="dark-content" backgroundColor="#f5f7f2"/>
    <View style={s.header}>
      {backAction&&<TouchableOpacity accessibilityRole="button" accessibilityLabel={backAction.label} style={s.headerAction} onPress={backAction.onPress}><Text style={s.actionText}>‹</Text></TouchableOpacity>}
      <Text accessibilityRole="header" style={s.heading}>{title==="Clipi"?appText("Live Clipi"):title}</Text>
      {action&&<TouchableOpacity accessibilityRole="button" style={s.headerAction} onPress={action.onPress}>
        <Text style={s.actionText}>{action.label}</Text>
      </TouchableOpacity>}
    </View>
    {scrollable?<ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>{children}</ScrollView>:children}
    {dock}
  </View>;
}

export function normalizeRoomNumber(value) {
  return value.trim().replace(/[٠-٩۰-۹]/g,digit=>String(digit.charCodeAt(0)&15));
}

export function RoomDiscovery({extraDiscovery,helpRoom,helpImage,hostField,copy, userId, rooms, error, filter, onFilter, search, onSearch, onSearchById, onCreate, onEnter, onClose, showWelcome, busy=false}) {
  const tabs = [['all',copy.all],['audio',copy.voiceRooms],['video',copy.live]];
  return <>
    <View accessibilityRole="tablist" style={s.filters}>
      {tabs.map(([id,title])=><TouchableOpacity key={id} accessibilityRole="tab" aria-selected={filter===id} disabled={busy} accessibilityState={{selected:filter===id,disabled:busy}}
        style={[s.filter,filter===id&&s.selectedFilter]} onPress={()=>onFilter(id)}>
        <Text style={[s.filterLabel,filter===id&&s.active]}>{title}</Text>
      </TouchableOpacity>)}
    </View>
    {helpRoom&&<TouchableOpacity accessibilityRole="button" onPress={()=>onEnter(helpRoom)}
        style={{flexDirection:'row',alignItems:'center',gap:12,padding:12,borderRadius:14,backgroundColor:theme.paper}}>
        <Image source={helpImage} resizeMode="contain" style={{width:56,height:56,borderRadius:12}}/>
        <View style={{flex:1}}><Text style={s.cardTitle}>{appText(helpRoom.name)}</Text>
          <Text style={s.secondary}>{appText('غرفة المساعدة الرسمية · مفتوحة ٢٤ ساعة')}</Text></View>
      </TouchableOpacity>}
    {hostField}
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={appText(copy.create)} aria-busy={busy} accessibilityState={{disabled:busy,busy}} disabled={busy} style={s.hero} onPress={onCreate}>
      <Image accessible={false} resizeMode="cover" style={s.heroImage} source={require('./assets/live-studio.jpg')}/>
      <View style={s.heroBody}>
        <Text style={s.heroTitle}>{appText(copy.create)}</Text>
        {!!copy.createNote&&<Text style={s.heroNote}>{appText(copy.createNote)}</Text>}
        <Text accessibilityElementsHidden style={s.heroPlus}>+</Text>
      </View>
    </TouchableOpacity>
    <TextInput accessibilityLabel={appText(copy.search)} style={s.search} placeholder={appText(copy.search)} placeholderTextColor={muted}
      autoCorrect={false} value={search} onChangeText={onSearch}/>
    {onSearchById&&/^\d{7,15}$/.test(normalizeRoomNumber(search))&&
      <TouchableOpacity accessibilityRole="button" style={s.manage} onPress={onSearchById}>
        <Text style={s.manageText}>{appText('دخول بالمعرّف')}</Text>
      </TouchableOpacity>}
    {extraDiscovery}
      {error?<Text accessibilityLiveRegion="polite" style={s.error}>{appText(error)}</Text>
      :rooms.length===0?(helpRoom?null:<View style={s.empty}><Text style={s.emptyTitle}>{appText(copy.empty)}</Text></View>)
      :<View style={s.grid}>{rooms.map((room,index)=>{
        const video=room.type==='video';
        return <View key={room.id} style={s.roomCard}>
          <TouchableOpacity accessibilityRole="button" onPress={()=>onEnter(room)}>
            <View style={[s.cover,{backgroundColor:covers[index%covers.length]}]}>
              {room.coverUrl?<Image accessible={false} resizeMode="cover" source={{uri:room.coverUrl}} style={{position:'absolute',top:0,left:0,width:'100%',height:'100%'}}/>:<>
              <GoldFrame tone={video?'apricot':'lilac'}/>
              <Text accessibilityElementsHidden importantForAccessibility="no" style={s.coverIcon}>{video?'▸':'♫'}</Text></>}
              <Text style={s.coverLabel}>{video?copy.live:copy.voice}</Text>
            </View>
            <View style={s.cardText}>
              <Text numberOfLines={2} style={s.cardTitle}>{room.name||copy.untitled}</Text>
              {!!(room.ownerName||room.host)&&<Text numberOfLines={1} style={s.secondary}>{room.ownerName||room.host}</Text>}
            </View>
          </TouchableOpacity>
          {room.ownerUid===userId&&<TouchableOpacity accessibilityRole="button" style={s.manage} onPress={()=>onClose(room)}>
            <Text style={s.manageText}>{appText(copy.close)}</Text>
          </TouchableOpacity>}
        </View>;
      })}</View>}
    {showWelcome&&<View style={s.welcome}><Text style={s.emptyTitle}>{appText(copy.welcome)}</Text><Text style={s.secondary}>{appText(copy.welcomeNote)}</Text></View>}
  </>;
}

export function AccountPhoto({avatar,label,onPress,frame}){
  const portrait=avatar?.startsWith('data:image/');
  const royal=hasRoyalFrame(frame);
  const image=royal?<RoyalFrame id={frame} size={104}>
    {portrait?<Image source={{uri:avatar}} style={s.royalPortrait}/>:<Text style={s.avatarIcon}>{avatar||'👤'}</Text>}
  </RoyalFrame>:portrait?<Image source={{uri:avatar}} style={s.avatar}/>
    :<View style={s.avatar}><Text style={s.avatarIcon}>{avatar||'👤'}</Text></View>;
  if(!onPress)return <View accessible accessibilityLabel={label} style={s.photoButton}>{image}</View>;
  return <TouchableOpacity accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={s.photoButton}>
    {image}<View pointerEvents="none" style={s.editBadge}><Text style={s.editGlyph}>✎</Text></View>
  </TouchableOpacity>;
}

function OwnerNumberEditor({number,onChangeNumber}){
  const [open,setOpen]=useState(false),[value,setValue]=useState('');
  const [saving,setSaving]=useState(false),[error,setError]=useState('');
  const savingRef=useRef(false);
  const valid=/^[1-9][0-9]{0,6}$/.test(value)&&value!==number;
  const title=appText('تغيير المعرّف');

  async function save(){
    if(savingRef.current||!valid)return;
    savingRef.current=true;
    setSaving(true);
    setError('');
    try{
      await onChangeNumber(value);
      setOpen(false);
    }catch(failure){
      setError(failure.message||appText('تعذّر تغيير المعرّف.'));
    }finally{
      savingRef.current=false;
      setSaving(false);
    }
  }
  if(!open)return <TouchableOpacity accessibilityRole="button" style={s.editNumberButton}
    onPress={()=>{setValue(number||'');setError('');setOpen(true);}}>
    <Text style={s.editNumberLabel}>{title}</Text>
  </TouchableOpacity>;
  return <View style={s.editNumberForm}>
    <Text style={s.profileId}>{appText('أدخل من خانة واحدة إلى 7 خانات، بدءًا من 1 إلى 9.')}</Text>
    <TextInput accessibilityLabel={appText('المعرّف الجديد')} style={s.editNumberInput}
      value={value} editable={!saving} keyboardType="number-pad" selectTextOnFocus
      onChangeText={text=>{
        setValue(text.replace(/[٠-٩۰-۹]/g,digit=>String(digit.charCodeAt(0)&15)).replace(/[^0-9]/g,'').slice(0,7));
        setError('');
      }}/>
    <View style={s.editNumberActions}>
      <TouchableOpacity accessibilityRole="button" disabled={!valid||saving}
        style={[s.editNumberButton,(!valid||saving)&&s.editNumberDisabled]} onPress={save}>
        <Text style={s.editNumberLabel}>{appText('حفظ')}</Text>
      </TouchableOpacity>
      <TouchableOpacity accessibilityRole="button" disabled={saving} style={s.editNumberButton} onPress={()=>setOpen(false)}>
        <Text style={s.editNumberLabel}>{appText('إلغاء')}</Text>
      </TouchableOpacity>
    </View>
    {!!error&&<Text accessibilityRole="alert" style={s.profileId}>{error}</Text>}
  </View>;
}

function IdentityCard({name,avatar,number,onPhoto,photoLabel,followAction,premium,nameStyle,onChangeNumber,children}){
  return <View style={s.account}><View pointerEvents="none" style={s.royalHalo}/><View pointerEvents="none" style={s.royalRing}/><View style={s.royalBrand}><Text style={s.royalCrown}>♛</Text><Text style={s.royalWordmark}>Clipi Live</Text></View>
    <View style={s.identity}>
      <View style={s.photoColumn}><AccountPhoto avatar={avatar} onPress={onPhoto} label={photoLabel} frame={premium?.frame}/>{followAction}</View>
      <View style={{flex:1}}>
        <Text style={[s.profileName,nameStyle]} numberOfLines={2}>{name}</Text>
        {premium?.vip&&<Text style={s.followText}>{appText('الشارة الملكية')} · VIP</Text>}
        {(number!=null||onPhoto)&&<CopyableId id={number} style={s.profileId} showCopyButton>{'ID · '+(number??'…')}</CopyableId>}
        {!!onChangeNumber&&<OwnerNumberEditor number={number} onChangeNumber={onChangeNumber}/>}
      </View>
    </View>
    {children}
  </View>;
}

function SocialAccountCard({socialProfile,labels,onChangeNumber,...identity}){
  const {request,owner,viewer,followRevision,onFollowChange}=socialProfile;
  const [state,setState]=useState(null),[error,setError]=useState(''),[saving,setSaving]=useState(false);
  const [attempt,setAttempt]=useState(0),[list,setList]=useState(null);
  const [managedNumber,setManagedNumber]=useState(null);
  const {viewerName,viewerAvatar}=socialProfile;
  const generation=useRef(0),mounted=useRef(false),writing=useRef(false);
  useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false;};},[]);
  useEffect(()=>{
    const version=++generation.current;
    request('/account-number',{op:'shortProfileSocial',owner,...(owner===viewer?{profile:{name:viewerName,avatar:viewerAvatar}}:{})}).then(result=>{
      if(mounted.current&&generation.current===version){setState(result);setError('');}
    }).catch(e=>{if(mounted.current&&generation.current===version)setError(e.message||labels.retry);});
    return ()=>{generation.current++;};
  },[request,owner,viewer,followRevision,attempt,labels.retry,viewerName,viewerAvatar]);

  async function change(action){
    if(!state||owner===viewer||writing.current)return;
    writing.current=true;generation.current++;setSaving(true);setError('');
    try{
      const profile={name:viewerName,avatar:viewerAvatar};
      const body=action==='follow'?{op:'shortProfileFollow',following:!state.following}:{op:'shortFriend',action,followOnRequest:action==='request'};
      const result=await request('/account-number',{...body,owner,profile});
      if(mounted.current){generation.current++;setState(result);}
      onFollowChange();
    }catch(e){if(mounted.current)setError(e.message||labels.retry);}
    finally{writing.current=false;if(mounted.current)setSaving(false);}
  }
  const requestsTitle=appText('طلبات الصداقة');
  const friends=state?.friendship;
  function friendButton(label,action){
    return <TouchableOpacity accessibilityRole="button" disabled={saving} onPress={()=>change(action)} style={s.followAction}>
      <Text style={s.followText}>{appText(label)}</Text></TouchableOpacity>;
  }
  const followAction=owner!==viewer&&<><TouchableOpacity accessibilityRole="button"
    accessibilityState={{selected:!!state?.following,disabled:!state||saving}} disabled={!state||saving} onPress={()=>change('follow')} style={s.followAction}>
    <Text style={s.followText}>{state?.following?labels.followed:state?.followsYou?appText('ردّ المتابعة'):labels.follow}</Text>
  </TouchableOpacity>
    {owner!=='clipi:official'&&!socialProfile.blocked.includes(owner)&&<>
      {friends==='none'&&friendButton('إضافة صديق','request')}
      {friends==='outgoing'&&<><Text style={s.socialLabel}>{appText('تم إرسال طلب الصداقة')}</Text>{friendButton('إلغاء الطلب','cancel')}</>}
      {friends==='incoming'&&<>{friendButton('قبول طلب الصداقة','accept')}{friendButton('رفض الطلب','decline')}</>}
      {friends==='friends'&&<TouchableOpacity accessibilityRole="button" style={s.followAction}
        onPress={()=>socialProfile.openMessages?.({uid:owner,name:state?.displayName||identity.name})}>
        <Text style={s.followText}>{appText('رسالة')}</Text>
      </TouchableOpacity>}
    </>}
  </>;
  const nameStyle=validNameStyle(state)?{color:state.color,fontSize:state.fontSize}:null;
  async function changePublicNumber(number){
    const result=await onChangeNumber(number);
    if(owner!==viewer&&mounted.current)setManagedNumber(result);
  }
  return <IdentityCard {...identity} name={state?.displayName||identity.name} nameStyle={nameStyle}
    number={managedNumber??identity.number??state?.number} premium={state?.premium} followAction={followAction}
    onChangeNumber={onChangeNumber?changePublicNumber:undefined}>
    <View style={s.socialCounts}>{['friends','followers','followingCount'].map(key=><TouchableOpacity key={key} accessibilityRole="button" onPress={()=>setList(key)}
      accessibilityLabel={labels[key]+' '+(state?.[key]??'…')} style={s.socialCount}>
      <Text style={s.socialValue}>{state?.[key]??'…'}</Text><Text style={s.socialLabel}>{labels[key]}</Text>
    </TouchableOpacity>)}</View>
    {owner===viewer&&<TouchableOpacity accessibilityRole="button" style={s.followAction} onPress={()=>setList('requests')}>
      <Text style={s.followText}>{requestsTitle}{state?.pendingCount?' · '+state.pendingCount:''}</Text></TouchableOpacity>}
    {!!list&&<ProfilePeople key={list+'|'+followRevision} kind={list} title={list==='requests'?requestsTitle:labels[list]} owner={owner}
      request={request} blocked={socialProfile.blocked} onOpen={socialProfile.openPerson} onMessage={owner===viewer&&list==='friends'?socialProfile.openMessages:null} onClose={()=>setList(null)}/>}
    <HostLevels key={owner} owner={owner} request={request} locale={socialProfile.locale} initialOpen={socialProfile.fromRoom}/>
    {!!error&&<View><Text accessibilityRole="alert" style={s.socialLabel}>{appText(error)}</Text>
      <TouchableOpacity accessibilityRole="button" onPress={()=>setAttempt(n=>n+1)} style={s.followAction}><Text style={s.followText}>{appText(labels.retry)}</Text></TouchableOpacity>
    </View>}
  </IdentityCard>;
}

export function AccountHub({children,onPhoto,photoLabel,name,avatar,number,balance,copy,shortcuts,settings,socialProfile,onChangeNumber,compactShortcuts=false,unit="💎"}) {
  const identity={name,avatar,number,onPhoto,photoLabel:photoLabel||copy.photo,onChangeNumber};
  return <>
    {socialProfile?<SocialAccountCard key={JSON.stringify([socialProfile.viewer,socialProfile.owner])}
      {...identity} labels={copy} socialProfile={socialProfile}/>:
      <IdentityCard {...identity}><View style={s.balance}>
        <Text style={s.secondary}>{appText(copy.balance)}</Text>
        <Text style={s.balanceValue}>{unit} {balance??'…'}</Text>
      </View></IdentityCard>}
    {children}
    {!!shortcuts?.length&&<View style={[s.shortcuts, compactShortcuts && s.compactShortcuts]}>{shortcuts.map(item=><TouchableOpacity key={item.label} accessibilityRole="button" accessibilityLabel={item.label}
      style={[s.shortcut, compactShortcuts && s.compactShortcut]} onPress={item.onPress}>
      <Text style={s.shortcutIcon}>{item.icon}</Text><Text style={s.shortcutLabel}>{item.label}</Text>
    </TouchableOpacity>)}</View>}
    {settings?.length > 0 && <HubRows items={settings}/>}
  </>;
}

export function HubRows({items}) {
  return <View style={s.rows}>
    {items.map(item=><TouchableOpacity key={item.label} accessibilityRole="button" style={s.row} onPress={item.onPress}>
      <Text style={[s.rowLabel,item.destructive&&s.manageText]}>{item.label}</Text>
      <Text style={s.secondary}>›</Text>
    </TouchableOpacity>)}
  </View>;
}

const s = StyleSheet.create({
  royalPortrait:{width:'100%',height:'100%'},
  photoColumn:{alignItems:'center'},
  socialCounts:{flexDirection:'row',alignItems:'flex-start',marginTop:14},
  socialCount:{flex:1,minHeight:44,minWidth:0,alignItems:'center',paddingHorizontal:2},
  socialValue:{color:'#F6D78A',fontSize:20,fontWeight:'800',textAlign:'center'},
  socialLabel:{color:'#F0E6FC',fontSize:14,textAlign:'center'},
  followAction:{minHeight:44,minWidth:52,alignItems:'center',justifyContent:'center',backgroundColor:'transparent'},
  editNumberButton:{minHeight:44,justifyContent:'center',alignSelf:'flex-start',paddingHorizontal:8},
  editNumberLabel:{color:'#F8DC91',fontWeight:'700'},
  editNumberForm:{gap:6},editNumberActions:{flexDirection:'row',flexWrap:'wrap',gap:8},
  editNumberInput:{minHeight:44,paddingHorizontal:10,borderColor:'#D6C2E9',borderWidth:1,borderRadius:8,color:'#FFF6E0'},
  editNumberDisabled:{opacity:.5},
  followText:{fontWeight:'700',color:'#F6D78A',textAlign:'center'},
  photoButton:{alignSelf:'center',position:'relative'},
  editBadge:{position:'absolute',bottom:-2,right:-2,width:23,height:23,borderRadius:12,alignItems:'center',justifyContent:'center',backgroundColor:theme.mint,borderWidth:2,borderColor:theme.paper},
  editGlyph:{color:theme.ink,fontWeight:'900',fontSize:13},
  screen:{flex:1,backgroundColor:theme.canvas},
  header:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:20,paddingTop:14,paddingBottom:14},
  heading:{fontSize:28,lineHeight:38,fontWeight:'700',color:theme.ink,flexShrink:1},
  headerAction:{minHeight:44,minWidth:44,alignItems:'center',justifyContent:'center',borderRadius:0,backgroundColor:'transparent',paddingHorizontal:5,paddingVertical:8,borderBottomWidth:1,borderBottomColor:theme.line},
  actionText:{color:accent,fontWeight:'700'},
  content:{width:'100%',maxWidth:680,alignSelf:'center',paddingHorizontal:14,paddingTop:4,paddingBottom:20},
  hero:{backgroundColor:theme.mint,direction:'ltr',flexDirection:'row',alignItems:'center',borderRadius:24,padding:16,minHeight:148,overflow:'hidden',marginBottom:14,borderWidth:1,borderColor:theme.line},
  heroImage:{position:'absolute',left:0,top:0,bottom:0,right:0,width:'100%',height:'100%'},
  heroBody:{position:'absolute',top:8,bottom:8,right:'5%',width:'51%',alignItems:'flex-end',justifyContent:'center'},
  heroTitle:{color:theme.ink,fontSize:25,fontWeight:'800'},
  heroNote:{color:theme.secondary,fontSize:14,lineHeight:21,marginTop:4},
  heroPlus:{borderWidth:1,borderColor:theme.line,color:theme.ink,backgroundColor:theme.paper,borderRadius:16,width:30,height:30,textAlign:'center',lineHeight:28,fontSize:23,marginTop:6},
  filters:{flexDirection:'row',flexWrap:'wrap',gap:6,marginBottom:9},
  filter:{borderWidth:1,borderColor:theme.line,borderRadius:20,paddingHorizontal:12,paddingVertical:9,backgroundColor:'transparent'},
  selectedFilter:{backgroundColor:theme.mint,borderColor:theme.accent},
  filterLabel:{color:muted,fontWeight:'700',fontSize:13},
  active:{color:accent,fontWeight:'800'},
  search:{backgroundColor:theme.paper,borderRadius:12,borderWidth:1,borderColor:theme.line,color:ink,padding:11,minHeight:42,marginBottom:12},
  empty:{padding:16,backgroundColor:theme.paper,borderRadius:14},
  emptyTitle:{fontWeight:'800',color:ink},
  error:{padding:12,color:theme.danger},
  grid:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between'},
  roomCard:{width:'48.5%',backgroundColor:theme.paper,borderRadius:18,overflow:'hidden',marginBottom:10,borderWidth:1,borderColor:theme.line},
  cover:{height:116,overflow:'hidden',justifyContent:'center',alignItems:'center'},
  coverCircle:{position:'absolute',width:98,height:98,borderRadius:49,backgroundColor:theme.paper,top:-38,right:-4},
  coverRing:{position:'absolute',width:92,height:92,borderRadius:46,borderWidth:13,borderColor:theme.line,left:-32,bottom:-41},
  coverIcon:{color:theme.accent,fontSize:34,fontWeight:'700',marginBottom:14},
  coverLabel:{position:'absolute',bottom:7,left:8,color:theme.ink,backgroundColor:theme.paper,borderRadius:9,paddingHorizontal:8,paddingVertical:3,fontSize:11,fontWeight:'800'},
  cardText:{padding:10,minHeight:64},
  cardTitle:{fontSize:16,color:ink,fontWeight:'800'},
  secondary:{fontSize:14,lineHeight:21,color:theme.secondary,marginTop:3},
  manage:{borderTopWidth:1,borderColor:theme.line,padding:9},
  manageText:{color:theme.danger,fontSize:13,fontWeight:'700'},
  welcome:{marginTop:12,borderRadius:14,backgroundColor:theme.sand,padding:13},
  dock:{flexDirection:'row',backgroundColor:theme.paper,borderTopWidth:1,borderTopColor:theme.line,paddingTop:7,paddingBottom:9,paddingHorizontal:5},
  dockItem:{alignItems:'center',justifyContent:'center',flex:1,minHeight:48},
  dockIcon:{color:muted,fontSize:22,lineHeight:27,fontWeight:'700'},
  dockLabel:{color:muted,fontWeight:'600',fontSize:12,lineHeight:17},
  createIcon:{backgroundColor:theme.mint,color:theme.accent,borderRadius:11,minWidth:34,textAlign:'center'},
  profileName:{color:'#FFF6E0',fontWeight:'800',fontSize:24},profileId:{color:'#D6C2E9',marginTop:3},account:{overflow:'hidden',backgroundColor:'#28163F',borderRadius:24,padding:19,marginBottom:12,minHeight:172,borderWidth:1.5,borderColor:'#D6AA54',shadowColor:'#24132F',shadowOpacity:.22,shadowRadius:12,shadowOffset:{width:0,height:5},elevation:4},
  royalHalo:{position:'absolute',width:240,height:240,borderRadius:120,top:-110,right:-70,backgroundColor:'#583776'},
  royalRing:{position:'absolute',width:220,height:220,borderRadius:110,top:-88,right:-53,borderWidth:1,borderColor:'#927049'},
  royalBrand:{flexDirection:'row',alignItems:'center',gap:8,marginBottom:13},royalCrown:{color:'#F5D17B',fontSize:25},royalWordmark:{color:'#F5D17B',fontSize:16,fontWeight:'800',letterSpacing:1},
  identity:{flexDirection:'row',alignItems:'center',gap:11},
  avatar:{width:64,height:64,borderRadius:32,borderWidth:2,borderColor:theme.brass,backgroundColor:theme.paper,justifyContent:'center',alignItems:'center'},
  avatarIcon:{fontSize:28},
  balance:{marginTop:12,borderRadius:12,backgroundColor:'#FFF5DD',padding:11},
  balanceValue:{color:ink,fontWeight:'800',fontSize:18,marginTop:3},
  shortcuts:{flexDirection:'row',flexWrap:'wrap',gap:8,marginBottom:12},
  shortcut:{flexGrow:1,flexBasis:'22%',backgroundColor:'#FFF8EA',borderRadius:15,padding:9,alignItems:'center',minHeight:66,justifyContent:'center',borderWidth:1,borderColor:'#D6AA54'},
  compactShortcuts:{gap:4},
  compactShortcut:{flexBasis:'14.5%',minWidth:44,paddingHorizontal:2},
  shortcutIcon:{fontSize:20,color:accent,fontWeight:'800'},
  shortcutLabel:{alignSelf:'stretch',color:ink,fontSize:13,lineHeight:19,fontWeight:'700',textAlign:'center'},
  rows:{backgroundColor:'transparent',borderRadius:14,overflow:'hidden',marginBottom:12},
  row:{padding:13,borderBottomWidth:1,borderBottomColor:theme.line,flexDirection:'row',alignItems:'center',justifyContent:'space-between',minHeight:51,backgroundColor:'transparent'},
  rowLabel:{color:ink,fontWeight:'700',flexShrink:1},
});
