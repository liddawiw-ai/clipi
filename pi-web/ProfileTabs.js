import React from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {ui} from './interface-language.mjs';
import {theme} from './ClipiTheme';

export function ProfileTabs({tabs,value,onChange}){
  return <View accessibilityRole="tablist" style={styles.tabs}>{tabs.map(([id,label])=>
    <Pressable key={id} accessibilityRole="tab" accessibilityState={{selected:value===id}}
      onPress={()=>onChange(id)} style={[styles.tab,value===id&&styles.selected]}>
      <Text style={styles.label}>{ui(label)}</Text>
    </Pressable>)}</View>;
}

const styles=StyleSheet.create({
  tabs:{flexDirection:'row',flexWrap:'wrap',gap:7},
  tab:{minHeight:42,paddingHorizontal:12,borderRadius:10,borderWidth:1,borderColor:theme.line,justifyContent:'center'},
  selected:{backgroundColor:theme.mint,borderColor:theme.accent},
  label:{color:theme.ink,fontWeight:'700'},
});
