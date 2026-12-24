import React,{createContext,forwardRef,useContext} from 'react';
import {Text as NativeText,Pressable as NativePressable,TouchableOpacity as NativeTouchableOpacity,TouchableHighlight as NativeTouchableHighlight,TouchableWithoutFeedback as NativeTouchableWithoutFeedback,TouchableNativeFeedback as NativeTouchableNativeFeedback} from 'react-native';

// Keep the native touch responder, refs, disabled state, ripple, animation,
// long-press and accessibility behavior unchanged. The provider has no host
// view (no layout or pointer target); it only tells descendant app text that
// it is inside an actionable surface, even across custom components.
const ControlContext=createContext(false);
export const useControlSurface=()=>useContext(ControlContext);
function control(Component,name){
  const Surface=forwardRef(function Control({children,...props},ref){
    return <ControlContext.Provider value={true}>
      <Component {...props} ref={ref}>{children}</Component>
    </ControlContext.Provider>;
  });
  Surface.displayName=name;
  return Surface;
}
export const Pressable=control(NativePressable,'ClipiPressable');
export const TouchableOpacity=control(NativeTouchableOpacity,'ClipiTouchableOpacity');
export const TouchableHighlight=control(NativeTouchableHighlight,'ClipiTouchableHighlight');
export const TouchableWithoutFeedback=control(NativeTouchableWithoutFeedback,'ClipiTouchableWithoutFeedback');
export const TouchableNativeFeedback=control(NativeTouchableNativeFeedback,'ClipiTouchableNativeFeedback');
const actionRoles=new Set(['button','link','tab','menuitem','checkbox','radio','switch','adjustable']);
const noSelection={userSelect:'none'};

// React Native Text is nonselectable by default. Make the contract explicit,
// and override a child's selectable/selection style when it lives in a button.
// A standalone user message, name, ID or legal passage may still opt in.
export const Text=forwardRef(function ClipiText({selectable,style,...props},ref){
  const inControl=useControlSurface();
  const ownAction=typeof props.onPress==='function'||actionRoles.has(props.accessibilityRole)||actionRoles.has(props.role);
  const blocked=inControl||ownAction;
  const value=<NativeText {...props} ref={ref} selectable={blocked?false:selectable??false}
    style={blocked?[style,noSelection]:style}/>;
  return ownAction&&!inControl?<ControlContext.Provider value={true}>{value}</ControlContext.Provider>:value;
});
