import React,{useCallback,useEffect,useRef,useState} from 'react';
import {Keyboard,Modal,ScrollView,StyleSheet,View,useWindowDimensions} from 'react-native';
import {Pressable,Text} from './ControlSurface';
import {accountLabels} from './AccountLabels';

const choices=['en','ar',...Object.keys(accountLabels).filter(code=>code!=='en'&&code!=='ar')];
const gap=8;

export default function LanguageDropdown({locale,label,onSelect}){
  const [open,setOpen]=useState(false),[frame,setFrame]=useState(null);
  const field=useRef(null),surface=useRef(null),list=useRef(null),measurement=useRef(0);
  const {width,height,fontScale}=useWindowDimensions();
  const rowHeight=Math.ceil(44*Math.max(1,fontScale));
  const rtl=['ar','fa','he','ur'].includes(locale);
  const current=Math.max(0,choices.indexOf(locale));

  const position=useCallback(()=>{
    const id=++measurement.current;
    surface.current?.measureInWindow((x,y,w,h)=>{
      field.current?.measureInWindow((fx,fy,fw,fh)=>{
        if(id!==measurement.current||!w||!h||!fw||!fh)return;
        const top=fy-y,bottom=top+fh;
        const above=Math.max(0,top-2*gap),below=Math.max(0,h-bottom-2*gap);
        const preferred=Math.min(440,h*.64,choices.length*rowHeight+12);
        const down=below>=preferred||below>=above;
        const popupHeight=Math.min(preferred,Math.max(rowHeight+12,down?below:above));
        const popupWidth=Math.min(260,w-2*gap);
        const edge=fx-x+(rtl?0:fw-popupWidth);
        setFrame({
          top:Math.max(gap,Math.min(h-popupHeight-gap,down?bottom+gap:top-popupHeight-gap)),
          left:Math.max(gap,Math.min(w-popupWidth-gap,edge)),
          width:popupWidth,height:popupHeight,
        });
      });
    });
  },[rowHeight,rtl]);

  useEffect(()=>{
    if(!open)return;
    const animation=requestAnimationFrame(position);
    const keyboard=Keyboard.addListener('keyboardDidHide',position);
    return ()=>{cancelAnimationFrame(animation);keyboard.remove();measurement.current++;};
  },[open,position,width,height]);

  function close(){
    measurement.current++;
    setOpen(false);
    setFrame(null);
  }
  return <>
    <Pressable ref={field} collapsable={false} accessibilityRole="button" accessibilityLabel={label}
      accessibilityState={{expanded:open}} accessibilityHint={accountLabels[locale].languageName}
      onPress={()=>{Keyboard.dismiss();setOpen(true);}} style={s.trigger}>
      <Text style={s.triggerText}>{label} · {accountLabels[locale].languageName}</Text>
      <Text accessible={false} style={s.triggerText}>⌄</Text>
    </Pressable>
    {open&&<Modal transparent animationType="fade" onShow={position} onRequestClose={close}>
      <View ref={surface} collapsable={false} onLayout={position} style={s.surface}>
        <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={close}/>
        {frame&&<View accessibilityViewIsModal style={[s.popup,frame]} testID="language-popover">
          <ScrollView ref={list} keyboardShouldPersistTaps="handled"
            onContentSizeChange={()=>list.current?.scrollTo({y:Math.max(0,current*rowHeight-frame.height/3),animated:false})}>
            {choices.map(code=>{
              const selected=locale===code,name=accountLabels[code].languageName;
              return <Pressable key={code} accessibilityRole="button" accessibilityLabel={name}
                accessibilityState={{selected}} onPress={()=>{close();void onSelect(code);}}
                style={[s.row,{minHeight:rowHeight,flexDirection:rtl?'row-reverse':'row'},selected&&s.selected]}>
                <Text accessible={false} style={s.mark}>{selected?'✓':''}</Text>
                <Text style={[s.name,selected&&s.selectedName]}>{name}</Text>
              </Pressable>;
            })}
          </ScrollView>
        </View>}
      </View>
    </Modal>}
  </>;
}

const s=StyleSheet.create({
  surface:{flex:1},
  trigger:{flexDirection:'row',gap:12,alignItems:'center',justifyContent:'space-between',minHeight:48,
    marginTop:12,marginBottom:8,paddingVertical:7,paddingHorizontal:13,borderWidth:1,borderColor:'#b3dbd2',
    borderRadius:15,backgroundColor:'#f8fcfa'},
  triggerText:{flexShrink:1,color:'#173e38',fontSize:16,fontWeight:'700'},
  popup:{position:'absolute',paddingVertical:6,borderWidth:1,borderColor:'#e5f3ed',
    borderRadius:20,backgroundColor:'rgba(244,250,245,.96)',overflow:'hidden',elevation:8},
  row:{alignItems:'center',gap:10,paddingVertical:6,paddingHorizontal:13},
  selected:{backgroundColor:'#dbeee5'},
  mark:{width:14,color:'#086d60',fontWeight:'700'},
  name:{flexShrink:1,color:'#173e38',fontSize:16},
  selectedName:{fontWeight:'700'},
});
