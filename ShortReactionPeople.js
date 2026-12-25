import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,StyleSheet,View} from 'react-native';
import {Pressable,Text} from './ControlSurface';
import {ShortAvatar} from './ShortCommentsSheet';
import {reactions,mayViewReactions} from './short-reactions.mjs';
import {isRTL} from './interface-language.mjs';

export default function ShortReactionPeople({owner,viewer,request,translate,filter}){
 const allowed=mayViewReactions(owner,viewer);
 const [items,setItems]=useState([]),[cursor,setCursor]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState(false);
 const alive=useRef(true),busy=useRef(false),last=useRef(null);
 async function load(before=null){
   if(!allowed||busy.current)return;
   busy.current=true;setLoading(true);setError(false);last.current=before;
   try{
     const data=await request('shortReactions',{...(filter?{kind:filter}:{}),...(before==null?{}:{before})});
     if(!alive.current)return;
     if(!Array.isArray(data?.items))throw Error('Invalid reactions');
     setItems(old=>before==null?data.items:old.concat(data.items.filter(row=>!old.some(x=>x.uid===row.uid))));
     setCursor(data.nextCursor??null);
   }catch{if(alive.current)setError(true);}
   finally{busy.current=false;if(alive.current)setLoading(false);}
 }
 useEffect(()=>{alive.current=true;void load();return()=>{alive.current=false}},[]);
 if(!allowed)return null;
 const visible=filter?items.filter(row=>row.reaction===filter):items,rtl=isRTL();
 return <View testID="owner-short-reactions">
  <Text style={s.title}>{translate('الأشخاص الذين تفاعلوا')}</Text>
  {visible.map(row=><View key={row.uid} style={[s.row,{direction:'ltr',flexDirection:rtl?'row-reverse':'row'}]}>
    <ShortAvatar name={row.name||translate('مستخدم كليبي')} avatar={row.avatar}/>
    <View style={{flex:1}}><Text selectable style={[s.name,{textAlign:rtl?'right':'left',writingDirection:'auto'}]}>{row.name||translate('مستخدم كليبي')}</Text>{row.number!=null&&<Text selectable style={[s.number,{textAlign:rtl?'right':'left',writingDirection:'ltr'}]}>{String(row.number)}</Text>}</View>
    <Text style={s.emoji}>{reactions[row.reaction]?.[0]||''}</Text>
  </View>)}
  {!visible.length&&!loading&&!error&&cursor==null&&<Text style={s.name}>{translate('لا توجد تفاعلات بعد')}</Text>}
  {loading?<ActivityIndicator/>:error?<Pressable accessibilityRole="button" onPress={()=>load(last.current)}><Text style={s.link}>{translate('إعادة المحاولة')}</Text></Pressable>:cursor!=null?<Pressable accessibilityRole="button" onPress={()=>load(cursor)}><Text style={s.link}>{translate('عرض المزيد')}</Text></Pressable>:null}
 </View>;
}
const s=StyleSheet.create({title:{fontSize:18,fontWeight:'800',color:'#172321',marginBottom:8},row:{flexDirection:'row',alignItems:'center',gap:9,paddingVertical:8},name:{fontWeight:'700',color:'#172321'},number:{color:'#526763',fontSize:12},emoji:{fontSize:26},link:{color:'#056b5a',fontWeight:'800',padding:12}});
