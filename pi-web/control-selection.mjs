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

const CONTENT_SELECTOR='[data-clipi-selectable="true"]';
const SCOPE_SELECTOR='[data-clipi-selection-scope="true"]';
const IMAGE_SELECTOR='[data-clipi-shareable-image]';
const elementOf=node=>node?.nodeType===3?node.parentElement:node;

export function selectionScopeFor(node){
  const el=elementOf(node);
  if(!el?.closest)return null;
  const editor=el.closest(EDITABLE_SELECTOR);
  if(editor)return editor;
  if(actionControlFor(el))return null;
  const content=el.closest(CONTENT_SELECTOR);
  return content?.closest(SCOPE_SELECTOR)||content||el.closest(SCOPE_SELECTOR)||null;
}

// WebKit can expand a selection started in a legitimately selectable field
// into adjacent labels or select the entire document without selectstart.
// Preserve intentional text inside one content island/whole legal document,
// but never let browser range selection cross the surrounding controls.
export function protectedSelection(selection){
  if(!selection||selection.isCollapsed||!selection.rangeCount)return true;
  const first=selectionScopeFor(selection.anchorNode),last=selectionScopeFor(selection.focusNode);
  return !!first&&first===last;
}

export function installActionSelectionGuard(doc){
  const root=doc?.body;
  if(!root?.classList?.contains('clipi-web-app'))return ()=>{};
  const events=['selectstart','contextmenu','dragstart'];
  const block=event=>{
    const el=elementOf(event.target);
    const action=actionControlFor(el);
    if(action&&root.contains(action)){event.preventDefault();return;}
    // Do not suppress context menus/drags outside actions: media sharing,
    // editing and moderation remain available.
    if(event.type==='selectstart'&&el&&!selectionScopeFor(el)&&!el.closest?.(IMAGE_SELECTOR))event.preventDefault();
  };
  const clearInvalid=()=>{
    const selection=doc.getSelection?.();
    if(!protectedSelection(selection))selection.removeAllRanges();
  };
  // Clear stale native ranges as soon as a tap begins on UI chrome. These
  // passive observers never cancel a touch, click, pointer or scroll event.
  const releaseChromeSelection=event=>{
    const el=elementOf(event.target);
    if(selectionScopeFor(el)||el?.closest?.(IMAGE_SELECTOR))return;
    const selection=doc.getSelection?.();
    if(selection&&!selection.isCollapsed)selection.removeAllRanges();
  };
  const onCopy=event=>{
    if(!protectedSelection(doc.getSelection?.())&&!elementOf(doc.activeElement)?.closest?.(EDITABLE_SELECTOR)){
      event.preventDefault();clearInvalid();
    }
  };
  for(const type of events)root.addEventListener(type,block,true);
  root.addEventListener('touchstart',releaseChromeSelection,{capture:true,passive:true});
  root.addEventListener('pointerdown',releaseChromeSelection,{capture:true,passive:true});
  doc.addEventListener?.('selectionchange',clearInvalid);
  doc.addEventListener?.('copy',onCopy,true);
  // Some embedded WebKit builds don't dispatch selectionchange for a native
  // select-all gesture (or leave an invalid range after the event). Check the
  // existing range only while visible; no DOM walking, no touch cancellation.
  const win=doc.defaultView;
  const fallback=win?.setInterval(()=>{if(!doc.hidden)clearInvalid()},120);

  return ()=>{
    for(const type of events)root.removeEventListener(type,block,true);
    root.removeEventListener('touchstart',releaseChromeSelection,true);
    root.removeEventListener('pointerdown',releaseChromeSelection,true);
    doc.removeEventListener?.('selectionchange',clearInvalid);
    doc.removeEventListener?.('copy',onCopy,true);
    if(fallback!=null)win.clearInterval(fallback);
  };
}
