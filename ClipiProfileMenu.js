import React from 'react';
import {StyleSheet,View} from 'react-native';
import {Pressable,Text} from './ControlSurface';
import {HubRows} from './ClipiHub';
import {theme} from './ClipiTheme';
import {interfaceLocale,isRTL,ui as t} from './interface-language.mjs';

const shortcuts=[
  ['store','المتجر','▦'],['inventory','الحقيبة','▣'],['vipBenefits','VIP','♛'],['profileBadges','شاراتي','✦'],
  ['profileFamily','العائلة','⌂'],['myAgency','وكالتي','◇'],['agencies','الوكالات','♧'],['profileMoments','لحظاتي','▸'],
];
const activities=[
  ['inbox','الرسائل'],
  ['profileGames','الألعاب'],['profileFriends','الأصدقاء'],['profileDaily','المكافأة اليومية'],['profileGifts','جدار الهدايا'],
  ['royalPreviews','تخصيص المظهر'],['hostCenter','مركز المضيف'],
];
const settings=[
  ['accountSettings','الإعدادات العامة'],['profileMessageSettings','إعدادات الرسائل'],['profileEdit','إعدادات الحساب'],
  ['profilePrivacy','إعدادات الخصوصية'],['help','خدمة العملاء'],['accountLanguage','اللغة'],['profileAbout','عن كليبي'],['profileCache','مسح ذاكرة التخزين المؤقت'],
];

export function ProfileTabs({tabs,value,onChange}){
  return <View style={[s.tabs,isRTL()&&s.rtl]}>
    {tabs.map(([id,label])=><Pressable key={id} accessibilityRole="tab" accessibilityState={{selected:value===id}}
      onPress={()=>onChange(id)} style={[s.tab,value===id&&s.selected]}>
      <Text selectable={false} style={[s.label,value===id&&s.selectedLabel]}>{t(label)}</Text>
    </Pressable>)}
  </View>;
}

export default function ClipiProfileMenu({balance,onNavigate,adminItems=[]}){
  const rtl=isRTL();
  const rows=items=>items.map(([id,label])=>({label:t(label),onPress:()=>onNavigate(id)}));
  return <View style={s.menu}>
    <View style={[s.balance,rtl&&s.rtl]}>
      <Pressable accessibilityRole="button" onPress={()=>onNavigate('wallet')} style={s.balanceDetails}>
        <Text style={s.balanceTitle}>{t('رصيد الألماس')}</Text>
        <Text style={s.amount}>{Number.isSafeInteger(balance)?balance.toLocaleString(interfaceLocale()):'…'} ◆</Text>
      </Pressable>
      <Pressable accessibilityRole="button" style={s.action} onPress={()=>onNavigate('diamondShop')}>
        <Text selectable={false} style={s.label}>{t('شحن')}</Text>
      </Pressable>
    </View>
    <View style={s.tiles}>
      {[shortcuts.slice(0,4),shortcuts.slice(4)].map((row,index)=><View key={index} style={[s.tileRow,rtl&&s.rtl]}>
        {row.map(([id,label,icon])=><Pressable key={id} accessibilityRole="button" onPress={()=>onNavigate(id)} style={s.tile}>
          <Text accessible={false} style={[s.icon,{backgroundColor:index?theme.sand:theme.mint}]}>{icon}</Text>
          <Text selectable={false} style={s.label}>{t(label)}</Text>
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
  rtl:{flexDirection:'row-reverse'},
  balanceDetails:{gap:3,minHeight:44},
  balanceTitle:{fontSize:13,color:theme.secondary,textAlign:'auto'},
  amount:{fontSize:24,fontWeight:'800',color:theme.ink},
  action:{minHeight:44,justifyContent:'center',backgroundColor:theme.paper,borderRadius:11,paddingHorizontal:14},
  tiles:{borderRadius:18,backgroundColor:theme.paper,padding:6,gap:6},
  tileRow:{flexDirection:'row',alignItems:'stretch'},
  tile:{flex:1,minHeight:72,minWidth:0,alignItems:'center',justifyContent:'center',padding:4,gap:4},
  icon:{fontSize:21,color:theme.accent,borderRadius:10,minWidth:36,minHeight:32,textAlign:'center',textAlignVertical:'center'},
  label:{color:theme.ink,fontWeight:'700',textAlign:'center'},
  tabs:{flexDirection:'row',gap:5,flexWrap:'wrap',marginVertical:8},
  tab:{flexGrow:1,minHeight:44,justifyContent:'center',paddingHorizontal:7,borderRadius:11,backgroundColor:theme.paper},
  selected:{backgroundColor:theme.accent},
  selectedLabel:{color:theme.paper},
});
