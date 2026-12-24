// Track each physical pointer independently, including iOS touch cancellation and
// pointer-capture failures; keyboard and multitouch can operate simultaneously.
export class RallyInputs {
  constructor(){this.actions=new Map();this.targets=new Map();}
  values(){return this.actions.values();}
  set(key,action){this.actions.set(key,action);}
  delete(key){
    const target=this.targets.get(key);
    this.targets.delete(key);this.actions.delete(key);
    if(target&&![...this.targets.values()].includes(target))target.removeAttribute('data-held');
  }
  pointerDown(event,action){
    if(event.pointerType==='mouse'&&event.button!==0)return;
    event.preventDefault();
    const {pointerId,currentTarget}=event;
    // Remove any lingering WebKit native selection before steering.
    const selection=currentTarget.ownerDocument?.getSelection?.();
    if(selection&&!selection.isCollapsed)selection.removeAllRanges();
    this.delete(pointerId);
    this.targets.set(pointerId,currentTarget);
    this.actions.set(pointerId,action);
    currentTarget.setAttribute('data-held','true');
    try{currentTarget.setPointerCapture(pointerId);}catch{}
  }
  clear(){
    for(const key of [...this.targets.keys()])this.delete(key);
    this.actions.clear();
  }
}
export function suppressGameCallout(event){
  // Keep challenge import and readonly share-link fields completely selectable.
  if(event.target?.closest?.('.moon-rally')&&!event.target?.closest?.('input:not([type=checkbox]),textarea,[contenteditable=true]'))event.preventDefault();
}
