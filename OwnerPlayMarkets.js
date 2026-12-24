import React,{useState} from 'react';
import {Linking,StyleSheet,TextInput,View} from 'react-native';
import {Text,TouchableOpacity} from './ControlSurface';
import {interfaceLocale,ui} from './interface-language.mjs';
import {theme} from './ClipiTheme';
import catalog from './play-market-catalog.json';

const consoleUrl='https://play.google.com/console/u/0/developers/5130212557991785714/app/4972272379991899076/one-time-products';
const billingLabUrl='https://play.google.com/store/apps/details?id=com.google.android.apps.play.billingtestcompanion';
const normalize=text=>text.normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const markets=Object.entries(catalog.groups).flatMap(([group,countries])=>{
  const [currency,...prices]=group.split(' ');
  return countries.map(name=>({name,currency,prices}));
}).sort((a,b)=>a.name.localeCompare(b.name,'ar'));

function MarketAction({label,onPress,disabled}){
  return <TouchableOpacity accessibilityRole="button" onPress={onPress} disabled={disabled}
    style={[styles.action,disabled&&styles.disabled]}><Text style={styles.actionText}>{ui(label)}</Text></TouchableOpacity>;
}

export default function OwnerPlayMarkets({quantities,devicePrices,onRefresh,busy,initiallyExpanded=false}){
  const [expanded,setExpanded]=useState(initiallyExpanded);
  const [picking,setPicking]=useState(false);
  const [query,setQuery]=useState('');
  const [market,setMarket]=useState(markets.find(country=>country.name==='الأردن'));
  const [linkError,setLinkError]=useState(false);

  function open(url){
    setLinkError(false);
    Linking.openURL(url).catch(()=>setLinkError(true));
  }

  const matches=picking?markets.filter(country=>normalize(country.name).includes(normalize(query))):[];
  const deviceCount=quantities.filter(quantity=>devicePrices['clipi_diamonds_'+quantity]).length;
  return <View style={styles.panel}>
    <TouchableOpacity accessibilityRole="button" accessibilityState={{expanded}}
      style={styles.action} onPress={()=>setExpanded(value=>!value)}>
      <Text style={styles.actionText}>{ui('معاينة الشحن حسب البلد')}</Text>
    </TouchableOpacity>
    {expanded&&<>
      <Text style={styles.text}>{markets.length} {ui('بلد ومنطقة')} · {ui('أسعار Play Console بتاريخ')} {catalog.verifiedOn}</Text>
      <TouchableOpacity accessibilityRole="button" accessibilityState={{expanded:picking}}
        style={styles.action} onPress={()=>{setQuery('');setPicking(value=>!value);}}>
        <Text style={styles.actionText}>{ui('البلد')} · {market.name}</Text>
      </TouchableOpacity>
      {picking&&<>
        <TextInput accessibilityLabel={ui('ابحث عن بلد')} placeholder={ui('ابحث عن بلد')} placeholderTextColor={theme.secondary}
          value={query} onChangeText={setQuery} style={styles.input}/>
        {!matches.length&&<Text style={styles.text}>{ui('لا توجد نتائج')}</Text>}
        {matches.map(country=><MarketAction key={country.name} label={country.name}
          onPress={()=>{setMarket(country);setPicking(false);}}/>)}
      </>}
      <Text style={styles.title}>Google Play · {market.name}</Text>
      {quantities.map((quantity,index)=><View key={quantity} style={styles.row}>
        <Text style={styles.text}>{quantity.toLocaleString(interfaceLocale())} 💎</Text>
        <Text style={styles.price}>{market.prices[index]} {market.currency}</Text>
      </View>)}
      <Text style={styles.text}>{ui('الباقات المتاحة على متجر هذا الجهاز')} · {deviceCount}/{quantities.length}</Text>
      <MarketAction label="فحص أسعار هذا الجهاز" onPress={onRefresh} disabled={busy}/>
      <Text style={styles.text}>{ui('لاختبار بلد آخر، اختره في Play Billing Lab بحساب Google المسجّل كمختبر ترخيص، ثم ارجع وافحص الأسعار.')}</Text>
      <MarketAction label="فتح Play Billing Lab" onPress={()=>open(billingLabUrl)}/>
      <MarketAction label="إدارة الأسعار في Google Play Console" onPress={()=>open(consoleUrl)}/>
      {linkError&&<Text accessibilityRole="alert" style={styles.text}>{ui('تعذّر فتح الرابط')}</Text>}
    </>}
  </View>;
}

const styles=StyleSheet.create({
  panel:{gap:10,padding:14,borderRadius:14,borderWidth:1,borderColor:theme.line,backgroundColor:theme.paper},
  action:{minHeight:44,paddingHorizontal:12,paddingVertical:9,justifyContent:'center',borderRadius:10,backgroundColor:theme.mint},
  disabled:{opacity:.5},
  actionText:{textAlign:'right',color:theme.ink,fontWeight:'800'},
  title:{textAlign:'right',color:theme.ink,fontWeight:'800',fontSize:17},
  text:{textAlign:'right',color:theme.secondary,lineHeight:21},
  input:{minHeight:44,padding:10,borderWidth:1,borderColor:theme.line,borderRadius:9,color:theme.ink,textAlign:'right'},
  row:{flexDirection:'row-reverse',justifyContent:'space-between',paddingVertical:7,borderBottomWidth:1,borderColor:theme.line},
  price:{color:theme.ink,writingDirection:'ltr',fontWeight:'700'},
});
