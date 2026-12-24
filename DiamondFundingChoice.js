import React from 'react';
import {StyleSheet,View} from 'react-native';
import {Text,TouchableOpacity} from './ControlSurface';
import {ui} from './interface-language.mjs';
import {theme} from './ClipiTheme';

const labels={paid:'ألماس حقيقي للدعم',trial:'ألماس تجريبي'};

export default function DiamondFundingChoice({value,onChange,disabled=false}){
  return <View style={styles.choices} accessibilityRole="radiogroup" accessibilityLabel={ui('نوع الألماس')}>
    {Object.entries(labels).map(([key,label])=>{
      const checked=value===key;
      return <TouchableOpacity key={key} accessibilityRole="radio" accessibilityState={{checked,disabled}}
        disabled={disabled} onPress={()=>onChange(key)} style={[styles.choice,checked&&styles.selected]}>
        <Text style={styles.label}>{checked?'✓ ':''}{ui(label)}</Text>
      </TouchableOpacity>;
    })}
  </View>;
}

const styles=StyleSheet.create({
  choices:{flexDirection:'row',gap:8},
  choice:{flex:1,minHeight:44,justifyContent:'center',alignItems:'center',padding:6,borderRadius:10,borderWidth:1,borderColor:theme.line,backgroundColor:theme.paper},
  selected:{backgroundColor:theme.mint,borderColor:theme.accent},
  label:{color:theme.ink,textAlign:'center',fontWeight:'700'},
});
