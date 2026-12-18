import React,{useEffect,useState} from 'react';
import {walletRead} from './DiamondWallet';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {HubRows} from './ClipiHub';
import {theme} from './ClipiTheme';
import {interfaceLocale,ui as t} from './interface-language.mjs';

const shortcuts=[
  ['store','المتجر','▦'],['inventory','الحقيبة','▣'],['vipBenefits','VIP','♛'],['profileBadges','شاراتي','✦'],
  ['profileFamily','العائلة','⌂'],['myAgency','وكالتي','◇'],['agencies','الوكالات','♧'],['profileMoments','لحظاتي','▸'],
];
const activities=[
  ['messages','الرسائل'],
  ['profileGames','الألعاب'],['profileFriends','الأصدقاء'],['profileDaily','المكافأة اليومية'],['profileGifts','جدار الهدايا'],
  ['royalPreviews','تخصيص المظهر'],['hostCenter','مركز المضيف'],
  ['profileClips','المقاطع المنشورة'],['rooms','الغرف'],['premium','خدمات كليبي'],
];
const settings=[
  ['accountSettings','الإعدادات العامة'],['profileMessageSettings','إعدادات الرسائل'],['profileEdit','إعدادات الحساب'],
  ['profilePrivacy','إعدادات الخصوصية'],['help','خدمة العملاء'],['accountLanguage','اللغة'],['profileAbout','عن كليبي'],
];

export default function ClipiProfileMenu({uid,onNavigate,adminItems=[]}){
  const [balance,setBalance]=useState(null);
  useEffect(()=>{
    let current=true;
    walletRead().then(data=>{if(current)setBalance(data.diamonds);}).catch(()=>{});
    return ()=>{current=false;};
  },[uid]);
  const rows=items=>items.map(([id,label])=>({label:t(label),onPress:()=>onNavigate(id)}));
  return <View style={s.menu} testID="clipi-profile-menu">
    <View style={s.balance}>
      <Pressable accessibilityRole="button" onPress={()=>onNavigate('wallet')} style={s.balanceDetails}>
        <Text style={s.balanceTitle}>{t('رصيد الألماس')}</Text>
        <Text style={s.amount}>{Number.isSafeInteger(balance)?balance.toLocaleString(interfaceLocale()):'…'} ◆</Text>
      </Pressable>
      <Pressable accessibilityRole="button" style={s.action} onPress={()=>onNavigate('diamondShop')}>
        <Text style={s.label}>{t('شحن')}</Text>
      </Pressable>
    </View>
    <View style={s.tiles}>
      {[shortcuts.slice(0,4),shortcuts.slice(4)].map((row,index)=><View key={index} style={s.tileRow}>
        {row.map(([id,label,icon])=><Pressable key={id} accessibilityRole="button" onPress={()=>onNavigate(id)} style={s.tile} testID={'profile-tile-'+id}>
          <Text accessible={false} style={[s.icon,{backgroundColor:index?theme.sand:theme.mint}]}>{icon}</Text>
          <Text style={s.label}>{t(label)}</Text>
        </Pressable>)}
      </View>)}
    </View>
    <HubRows items={rows(activities)}/>
    <HubRows items={rows(settings)}/>
    {!!adminItems.length&&<HubRows items={adminItems}/>}
  </View>;
}
const s=StyleSheet.create({
  menu:{gap:12,paddingTop:10},
  balance:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',padding:15,borderRadius:18,backgroundColor:theme.sea},
  balanceDetails:{gap:3,minHeight:44},
  balanceTitle:{fontSize:13,color:theme.secondary,textAlign:'auto'},
  amount:{fontSize:24,fontWeight:'800',color:theme.ink},
  action:{minHeight:44,justifyContent:'center',backgroundColor:theme.paper,borderRadius:11,paddingHorizontal:14},
  tiles:{borderRadius:18,backgroundColor:theme.paper,padding:6,gap:6},
  tileRow:{flexDirection:'row',alignItems:'stretch'},
  tile:{flex:1,minHeight:72,minWidth:0,alignItems:'center',justifyContent:'center',padding:4,gap:4},
  icon:{fontSize:21,color:theme.accent,borderRadius:10,minWidth:36,minHeight:32,textAlign:'center',textAlignVertical:'center'},
  label:{color:theme.ink,fontWeight:'700',textAlign:'center'},
});
