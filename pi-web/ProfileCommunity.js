import {ui as localizeRaw} from './interface-language.mjs';
import React,{useEffect,useRef,useState} from 'react';
import {Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import {Alert} from './services';
import {HubRows} from './ClipiHub';
import {ProfileTabs} from './ProfileTabs';
import {theme} from './ClipiTheme';
import {interfaceLocale,ui as t,uiError} from './interface-language.mjs';

const badges={
  'first-moment':['أول لحظة','▸'],
  'first-broadcast':['أول بث','◉'],
  'checkin-week':['سبعة أيام حضور','✓'],
  'agency-host':['مضيف ضمن وكالة','◇'],
  'first-gift':['أول هدية','✧'],
  'gifts-1000':['ألف ماسة من الهدايا','◆'],
};
const badgeTabs=[['achievement','الإنجازات'],['honor','الشرف'],['gift','ميداليات الهدايا']];
const formats={profileBadges:'profile',profileGifts:'profile',profileDaily:'daily',profileFamily:'family',profileDetails:'profile',profileShowcase:'profile'};

function Action({label,press,disabled=false}){
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={press} style={[s.action,disabled&&s.disabled]}>
    <Text style={s.actionLabel}>{t(label)}</Text>
  </Pressable>;
}
function Note({children}){return <Text style={s.note}>{children}</Text>;}
function Heading({children}){return <Text accessibilityRole="header" style={s.heading}>{children}</Text>;}
function Field({label,value,change,maxLength=350}){
  return <TextInput style={s.input} accessibilityLabel={t(label)} placeholder={t(label)} placeholderTextColor={theme.secondary}
    value={value} onChangeText={change} maxLength={maxLength} multiline={maxLength>60}/>;
}
function BadgeStrip({items,onRemove}){
  return <View style={s.badgeStrip}>{items.map(id=>{
    const [label,icon]=badges[id];
    return <View key={id} style={s.badge}><Text style={s.icon}>{icon}</Text><Note>{t(label)}</Note>
      {!!onRemove&&<Action label={localizeRaw("إزالة من العرض")} press={()=>onRemove(id)}/>}
    </View>;
  })}</View>;
}
function BadgePanel({data,save,busy}){
  const [tab,select]=useState('achievement');
  const featured=data.featured.filter(id=>badges[id]);
  function toggle(id){
    if(featured.includes(id))save({featured:featured.filter(item=>item!==id)});
    else if(featured.length<3)save({featured:[...featured,id]});
    else Alert.alert(t('يمكن عرض ثلاث شارات'),t('أزل شارة من العرض أولًا.'));
  }
  return <>
    <Heading>{t('الشارات المعروضة')}</Heading>
    <BadgeStrip items={featured} onRemove={busy?undefined:toggle}/>
    {!featured.length&&<Note>{t('اختر حتى ثلاث شارات مكتسبة لعرضها في ملفك.')}</Note>}
    <ProfileTabs tabs={badgeTabs} value={tab} onChange={select}/>
    <View style={s.badgeStrip}>{data.badges.filter(badge=>badge.group===tab&&badges[badge.id]).map(badge=>{
      const [label,icon]=badges[badge.id];
      return <View key={badge.id} style={[s.badge,!badge.earned&&s.locked]}>
        <Text style={s.icon}>{icon}</Text><Note>{t(label)}</Note>
        {badge.earned?<Action label={featured.includes(badge.id)?localizeRaw('إزالة من العرض'):localizeRaw('عرض في الملف')} press={()=>toggle(badge.id)} disabled={busy}/>:
          <Note>{t('غير مكتسبة')}</Note>}
      </View>;
    })}</View>
  </>;
}
function FamilyPanel({data,change,busy,rooms,enterRoom,refresh}){
  const [name,setName]=useState(''),[notice,setNotice]=useState(null),[kind,setKind]=useState('audio');
  const nonce=useRef(null);
  const family=data.family;
  const memberLimit=data.memberLimit??50;
  if(!family)return <>
    <Field label={localizeRaw("اسم العائلة الجديدة")} value={name} change={setName} maxLength={45}/>
    <Action label={localizeRaw("إنشاء عائلة")} disabled={busy||name.trim().length<2}
      press={()=>{nonce.current??=crypto.randomUUID();void change('familyCreate',{name,nonce:nonce.current});}}/>
    <Heading>{t('العائلات المتاحة')}</Heading>
    <Action label={localizeRaw("تحديث العائلات والطلبات")} disabled={busy} press={refresh}/>
    {!data.families.length&&<Note>{t('لا توجد عائلات متاحة حاليًا')}</Note>}
    {data.families.map(item=><View style={s.card} key={item.id}>
      <Heading>{item.name}</Heading><Note>{item.memberCount} / {memberLimit} · {t('الأعضاء')}</Note>
      {item.requestStatus==='pending'?<Note>{t('بانتظار القبول')}</Note>:
        item.requestStatus==='rejected'?<Note>{t('تم رفض طلب الانضمام')}</Note>:
        item.memberCount>=memberLimit?<Note>{t('العائلة ممتلئة')}</Note>:
        <Action label={localizeRaw("طلب الانضمام")} disabled={busy} press={()=>change('familyJoin',{id:item.id})}/>}
    </View>)}
  </>;
  const familyRooms=rooms.filter(room=>family.members.includes(room.ownerUid)&&(room.type==='video'?'video':'audio')===kind);
  return <>
    <View style={s.card}><Heading>{family.name}</Heading><Note>{family.memberCount} / {memberLimit} · {t('الأعضاء')}</Note></View>
    {family.canEdit&&<View style={s.card}>
      <Heading>{t('طلبات الانضمام للعائلة')}</Heading>
      <Action label={localizeRaw("تحديث العائلات والطلبات")} disabled={busy} press={refresh}/>
      {!family.requests?.length&&<Note>{t('لا توجد طلبات انضمام قيد الانتظار')}</Note>}
      {family.requests?.map(item=><View key={item.id} style={s.request}>
        <Text selectable dataSet={{clipiSelectable:'true'}} style={s.note}>{[item.name||t('مستخدم كليبي'),item.number].filter(Boolean).join(' · ')}</Text>
        <View style={s.requestActions}>
          <Action label={localizeRaw("قبول الطلب")} disabled={busy||family.memberCount>=memberLimit}
            press={()=>change('familyDecision',{id:item.id,decision:'accepted'})}/>
          <Action label={localizeRaw("رفض الطلب")} disabled={busy}
            press={()=>change('familyDecision',{id:item.id,decision:'rejected'})}/>
        </View>
      </View>)}
      {family.memberCount>=memberLimit&&<Note>{t('العائلة ممتلئة')}</Note>}
    </View>}
    <View style={s.card}><Heading>{t('إعلان العائلة')}</Heading>
      <Text selectable={!!family.notice} dataSet={family.notice?{clipiSelectable:'true'}:undefined} style={s.note}>{family.notice||t('لا يوجد إعلان حاليًا')}</Text>
      {family.canEdit&&<>
        <Field label={localizeRaw("إعلان العائلة")} value={notice??family.notice} change={setNotice}/>
        <Action label={localizeRaw("حفظ الإعلان")} disabled={busy||notice===null} press={()=>change('familyNotice',{notice})}/>
      </>}
    </View>
    <Note>{t('سجّلوا حضور اليوم')} · {family.checkedIn} / {family.memberCount}</Note>
    <Heading>{t('غرف العائلة')}</Heading>
    <ProfileTabs tabs={[[ 'audio','صوتي'],['video','البث الحي']]} value={kind} onChange={setKind}/>
    {!familyRooms.length&&<Note>{t('لا توجد غرف مفتوحة حاليًا')}</Note>}
    {!!familyRooms.length&&<HubRows items={familyRooms.map(room=>({label:room.name||t('الغرفة'),onPress:()=>enterRoom(room)}))}/>}
    {!family.canEdit&&<Action label={localizeRaw("مغادرة العائلة")} disabled={busy} press={()=>change('familyLeave')}/>}
  </>;
}
function ProfileDetails({data,save,busy,edit,isOwn,openFamily,openBadges,openInventory,onMoments}){
  const [tab,setTab]=useState('about'),[bio,setBio]=useState(null);
  const featured=data.featured.filter(id=>badges[id]);
  return <>
    <ProfileTabs tabs={[[ 'about','النبذة'],['achievements','الإنجازات'],['moments','لحظات']]} value={tab}
      onChange={id=>id==='moments'?onMoments():setTab(id)}/>
    {tab==='about'?<View style={s.card}>
      <Heading>{t('نبذة شخصية')}</Heading><Text selectable={!!data.bio} dataSet={data.bio?{clipiSelectable:'true'}:undefined} style={s.note}>{data.bio||t('لا توجد نبذة بعد')}</Text>
      {isOwn&&<>
        <Field label={localizeRaw("نبذة شخصية")} value={bio??data.bio} change={setBio}/>
        <Action label={localizeRaw("حفظ النبذة")} disabled={busy||bio===null} press={()=>save('bio',{bio})}/>
        <Action label={localizeRaw("تعديل الملف الشخصي")} press={edit}/>
        <Action label={localizeRaw("عائلتي")} press={openFamily}/>
      </>}
    </View>:<View style={s.card}>
      <Heading>{t('الشارات المعروضة')}</Heading><BadgeStrip items={featured}/>
      {!featured.length&&<Note>{t('لا توجد شارات معروضة')}</Note>}
      <Note>{t('البثوث المسجّلة')} · {data.broadcasts}</Note>
      <Note>{t('ألماس الهدايا المستلم')} · {data.gifts.toLocaleString(interfaceLocale())}</Note>
      {!!data.games.length&&<><Heading>{t('إحصاءات الألعاب')}</Heading>{data.games.map(game=><Note key={game.kind}>
        {t(({ludo:'لودو',pool:'البلياردو',jackaroo:'جاكارو'})[game.kind]??game.kind)} · {game.wins} / {game.played} · {(game.wins/game.played).toLocaleString(interfaceLocale(),{style:'percent',maximumFractionDigits:1})}
      </Note>)}</>}
      {isOwn&&<><Action label={localizeRaw("شاراتي")} press={openBadges}/><Action label={localizeRaw("مقتنياتي")} press={openInventory}/></>}
    </View>}
  </>;
}

export default function ProfileCommunity({page,request,uid,owner,isOwn=true,rooms=[],enterRoom,edit,openFamily,openBadges,openInventory,onMoments}){
  const [data,setData]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[revision,refresh]=useState(0);
  const pending=useRef(false),current=useRef(null);
  const action=formats[page];
  useEffect(()=>{
    const controller=new AbortController();
    current.current=controller;
    setError('');
    request('/account-number',{op:'piProfileCommunity',action,owner},controller.signal)
      .then(result=>{if(!controller.signal.aborted&&!pending.current)setData(result);})
      .catch(cause=>{if(!controller.signal.aborted)setError(uiError(cause));});
    return ()=>controller.abort();
  },[request,action,owner,uid,revision]);
  async function change(next,input={}){
    const controller=current.current;
    if(pending.current||!controller||controller.signal.aborted)return;
    pending.current=true;setBusy(true);setError('');
    try{
      const result=await request('/account-number',{op:'piProfileCommunity',action:next,...input},controller.signal);
      if(!controller.signal.aborted)setData(result);
    }catch(cause){if(!controller.signal.aborted)setError(uiError(cause));}
    finally{pending.current=false;if(!controller.signal.aborted)setBusy(false);}
  }
  if(page==='profileShowcase')return Array.isArray(data?.featured)&&data.featured.length
    ? <BadgeStrip items={data.featured.filter(id=>badges[id])}/> : null;
  return <View style={s.body}>
    {!!error&&<><Note>{error}</Note><Action label={localizeRaw("إعادة المحاولة")} press={()=>refresh(value=>value+1)}/></>}
    {!data&&!error&&<Note>{t('جارٍ التحميل…')}</Note>}
    {data&&page==='profileBadges'&&<BadgePanel data={data} busy={busy} save={values=>change('badges',values)}/>}
    {data&&page==='profileDaily'&&<View style={s.card}>
      <Heading>{t('تسجيل الحضور اليومي')}</Heading>
      <Note>{data.day} · {t('الأيام المسجّلة')} {data.total}</Note>
      <Action label={data.claimed?localizeRaw('تم تسجيل اليوم'):localizeRaw('سجّل حضور اليوم')} disabled={busy||data.claimed} press={()=>change('checkin')}/>
    </View>}
    {data&&page==='profileGifts'&&<View style={s.card}><Heading>{t('ألماس الهدايا المستلم')}</Heading>
      <Text style={s.icon}>{data.gifts.toLocaleString(interfaceLocale())} ◆</Text><BadgeStrip items={data.badges.filter(item=>item.group==='gift'&&item.earned).map(item=>item.id)}/>
    </View>}
    {data&&page==='profileFamily'&&<FamilyPanel data={data} change={change} busy={busy} rooms={rooms} enterRoom={enterRoom}
      refresh={()=>refresh(value=>value+1)}/>}
    {data&&page==='profileDetails'&&<ProfileDetails data={data} save={change} busy={busy} edit={edit}
      isOwn={isOwn} openFamily={openFamily} openBadges={openBadges} openInventory={openInventory} onMoments={onMoments}/>}
  </View>;
}
const s=StyleSheet.create({
  body:{gap:12,padding:14},card:{borderRadius:16,padding:13,gap:7,backgroundColor:theme.paper,borderWidth:1,borderColor:theme.line},
  heading:{fontSize:18,fontWeight:'800',color:theme.ink,textAlign:'auto'},
  request:{gap:6,borderTopWidth:1,borderColor:theme.line,paddingTop:8},
  requestActions:{flexDirection:'row',flexWrap:'wrap',gap:8},
  note:{color:theme.secondary,fontSize:14,lineHeight:21,textAlign:'auto'},
  badgeStrip:{flexDirection:'row',flexWrap:'wrap',gap:6},
  badge:{padding:8,gap:4,borderRadius:12,alignItems:'center',minWidth:86,flexGrow:1,borderWidth:1,borderColor:theme.line,backgroundColor:theme.sea},
  locked:{backgroundColor:theme.paper,opacity:.65},icon:{fontSize:25,fontWeight:'800',color:theme.accent},
  input:{minHeight:44,borderWidth:1,borderColor:theme.line,borderRadius:10,backgroundColor:theme.paper,padding:10,color:theme.ink,textAlign:'auto'},
  action:{backgroundColor:theme.mint,borderRadius:10,paddingHorizontal:10,minHeight:44,justifyContent:'center'},
  disabled:{opacity:.55},actionLabel:{color:theme.ink,fontWeight:'700',textAlign:'center'},
});
