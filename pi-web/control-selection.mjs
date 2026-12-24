// Real UI actions and React Native Web's roleless, keyboard-focusable
// TouchableOpacity/Pressable hosts. A content surface (comment/report
// long-press wrapper) is intentionally NOT a button.
export const ACTION_SELECTOR='button,a[href],summary,label,select,[role="button"],[role="tab"],[role="menuitem"],[role="menuitemcheckbox"],[role="menuitemradio"],[role="checkbox"],[role="radio"],[role="switch"],[role="link"],[role="option"],[role="combobox"],[data-clipi-control="true"],:is(div,span)[tabindex="0"]:not([role]):not([data-clipi-content-surface="true"]),:is(div,span)[aria-disabled="true"]:not([role]):not([data-clipi-content-surface="true"]),input:is([type="button"],[type="submit"],[type="reset"],[type="checkbox"],[type="radio"],[type="file"],[type="image"])';

export const EDITABLE_SELECTOR='textarea,input:not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="range"]):not([type="color"]):not([type="image"]):not([type="hidden"]),[contenteditable="true"],[contenteditable="plaintext-only"]';

export function actionControlFor(target){
  const element=target?.nodeType===3?target.parentElement:target;
  if(!element?.closest||element.closest(EDITABLE_SELECTOR))return null;
  return element.closest(ACTION_SELECTOR);
}

// No click/touch/keyboard listeners: the app's real tap, repeated tap, hold,
// scroll, pointer capture, moderation and game handling stay unchanged.
// Native menu/selection/HTML drag suppression applies only to actions, not
// user message text, read-only identifiers, legal content or photo viewers.
export function installActionSelectionGuard(doc){
  const root=doc?.body;
  if(!root?.classList?.contains('clipi-web-app'))return ()=>{};
  const events=['selectstart','contextmenu','dragstart'];
  const block=event=>{
    const action=actionControlFor(event.target);
    if(action&&root.contains(action))event.preventDefault();
  };
  for(const type of events)root.addEventListener(type,block,true);
  return ()=>{for(const type of events)root.removeEventListener(type,block,true);};
}
