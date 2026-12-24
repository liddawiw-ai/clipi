import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {copySelectedContent} from '../copy-content.mjs';
const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
test('copy-selected content sends exact text to the browser clipboard',async()=>{
  let copied;const browser={clipboard:{writeText:async value=>{copied=value;}}};
  assert.equal(await copySelectedContent(browser,{},'تعليق\nHello!'),true);
  assert.equal(copied,'تعليق\nHello!');
  assert.equal(await copySelectedContent(browser,{},''),false);
});
test('restricted browser copy falls back to a selectable text field, preserves line breaks and restores focus',async()=>{
  let copied='',removed=false,selected=false;const before={focus(){doc.activeElement=before;}};
  const field={style:{},value:'',setAttribute(){},focus(){doc.activeElement=field;},select(){selected=true;},
    setSelectionRange(a,b){assert.equal(a,0);assert.equal(b,field.value.length);},remove(){removed=true;}};
  const doc={activeElement:before,createElement(tag){assert.equal(tag,'textarea');return field;},body:{appendChild(node){assert.equal(node,field);}},
    execCommand(command){assert.equal(command,'copy');assert.ok(selected);copied=field.value;return true;}};
  assert.equal(await copySelectedContent({clipboard:{writeText:async()=>{throw Error('denied');}}},doc,'first\nsecond'),true);
  assert.equal(copied,'first\nsecond');assert.equal(doc.activeElement,before);assert.ok(removed);
});
test('Pi shell protects UI chrome only and restores explicit text/image exceptions; standalone legal pages remain unaffected',()=>{
  const html=read('index.html');
  assert.match(html,/<body class="clipi-web-app">/);
  assert.match(html,/body\.clipi-web-app\{user-select:none;-webkit-user-select:none;-webkit-touch-callout:none\}/);
  assert.match(html,/data-clipi-selectable="true"/);
  assert.match(html,/user-select:text!important;-webkit-user-select:text!important;-webkit-touch-callout:default!important/);
  assert.match(html,/textarea,input:not/);assert.match(html,/contenteditable="true"/);
  assert.match(html,/data-clipi-shareable-image/);
  for(const page of ['privacy.html','terms.html'])assert.doesNotMatch(read(page),/clipi-web-app/);
  assert.doesNotMatch(html,/addEventListener\(['"](?:contextmenu|selectstart|touchstart)/);
});
test('actual account and microphone identities opt in while static labels and unavailable IDs do not',()=>{
  assert.match(read('ClipiHub.js'),/selectable dataSet=\{\{clipiSelectable:'true'\}\} style=\{\[s\.profileName/);
  assert.match(read('CopyableId.js'),/value==null\?'…':<Text selectable dataSet=\{\{clipiSelectable:'true'\}\}>\{String\(value\)\}/);
  assert.match(read('App.js'),/selectable=\{!!person\?\.name\} dataSet=\{person\?\.name\?/);
  assert.match(read('PolicySheet.js'),/document\[lang\]\.map\(\(line,index\)=><Text key=\{index\} selectable dataSet=\{\{clipiSelectable:'true'\}\}/);
  assert.match(read('App.js'),/copySelectedContent\(navigator,document,m\.text\)/);
});

import {ACTION_SELECTOR,EDITABLE_SELECTOR,actionControlFor,installActionSelectionGuard,protectedSelection,selectionScopeFor} from '../control-selection.mjs';
test('all semantic and RNW roleless action descendants override content and image opt-ins',()=>{
  const html=read('index.html'),final=html.indexOf('LAST action-subtree rule');
  assert.ok(final>html.indexOf('data-clipi-shareable-image'));
  const css=html.slice(final);
  assert.ok(css.includes('body.clipi-web-app :is('+ACTION_SELECTOR+') *'));
  assert.match(css,/user-select:none!important;-webkit-user-select:none!important/);
  assert.match(css,/-webkit-touch-callout:none!important;-webkit-user-drag:none!important/);
  assert.ok(css.includes(EDITABLE_SELECTOR));
  assert.ok(css.indexOf('user-select:text!important')>css.indexOf('user-select:none!important'));
  assert.match(read('App.js'),/dataSet=\{\{clipiContentSurface:'true'\}\} onLongPress=\{\(\)=>moderateMessage\(message\)\}/);
  assert.match(read('App.js'),/clipiContentSurface:'true'\}\} style=\{\{flex:1\}\} onLongPress=\{\(\)=>moderateMessage\(membership.state.pinned\)\}/);
  assert.match(read('ShortCommentsSheet.js'),/clipiContentSurface:'true'/);
  const photo=read('ChatPhoto.jsx');
  assert.match(photo,/photo\?<img src=\{photo\} alt=\{ui\('صورة مرفقة'\)\} draggable=\{false\}/);
  assert.match(photo,/<img src=\{photo\} alt=\{ui\('صورة مرفقة'\)\} data-clipi-shareable-image="true"/);
});
test('static chrome cannot start selection, actions block native callouts; gestures and content stay usable',()=>{
  const listeners=new Map(),docListeners=new Map(),action={},outsideAction={},island={closest:()=>null};
  const root={classList:{contains:value=>value==='clipi-web-app'},contains:node=>node===action,
    addEventListener(type,listener,capture){assert.ok(capture===true||capture.capture);listeners.set(type,listener);},
    removeEventListener(type,listener,capture){assert.equal(listener,listeners.get(type));assert.equal(capture,true);listeners.delete(type);}};
  const element=(found,editor=false,content=null)=>({closest(selector){if(selector===EDITABLE_SELECTOR)return editor?island:null;if(selector===ACTION_SELECTOR)return found;if(selector==='[data-clipi-selectable="true"]')return content;return null;}});
  assert.equal(actionControlFor({nodeType:3,parentElement:element(action)}),action);
  assert.equal(actionControlFor(element(action,true)),null);
  const cleanup=installActionSelectionGuard({body:root,getSelection:()=>null,addEventListener(t,f){docListeners.set(t,f)},removeEventListener(t){docListeners.delete(t)}});
  assert.deepEqual([...listeners.keys()],['selectstart','contextmenu','dragstart','touchstart','pointerdown']);
  assert.deepEqual([...docListeners.keys()],['selectionchange','copy']);
  let prevented=0;
  const fire=(type,target)=>listeners.get(type)({type,target,preventDefault(){prevented++}});
  for(const type of ['selectstart','contextmenu','dragstart'])fire(type,element(action));
  assert.equal(prevented,3);
  fire('selectstart',element(null));assert.equal(prevented,4);
  for(const type of ['contextmenu','dragstart','pointerdown','touchstart'])fire(type,element(null));
  for(const type of ['selectstart','contextmenu','dragstart']){fire(type,element(action,true));fire(type,element(null,false,island));}
  assert.equal(prevented,4);
  cleanup();assert.equal(listeners.size,0);assert.equal(docListeners.size,0);
});
test('WebKit selection ranges stay inside a single intentional text island or legal section',()=>{
  const island={closest:()=>null},another={closest:()=>null};
  const marker=content=>({closest:s=>s==='[data-clipi-selectable="true"]'?content:null});
  const node=content=>({nodeType:3,parentElement:marker(content)});
  const range=(anchorNode,focusNode)=>({isCollapsed:false,rangeCount:1,anchorNode,focusNode});
  assert.equal(protectedSelection(range(node(island),node(island))),true);
  assert.equal(protectedSelection(range(node(island),node(another))),false);
  assert.equal(protectedSelection(range(node(island),node(null))),false);
  assert.equal(protectedSelection(range(node(null),node(null))),false);
  const section={closest:()=>null},a={closest:()=>section},b={closest:()=>section};
  assert.equal(protectedSelection(range(node(a),node(b))),true);
  assert.equal(protectedSelection({isCollapsed:true}),true);
  assert.match(read('index.html'),/body\.clipi-web-app :where\(\*\)\{user-select:none!important;-webkit-user-select:none!important/);
});

test('fallback removes invalid ranges when WebKit omits selectionchange without blocking other events',()=>{
  let interval,removed=0,stopped=false;
  const root={classList:{contains:()=>true},addEventListener(){},removeEventListener(){}};
  const doc={body:root,hidden:false,getSelection:()=>({isCollapsed:false,rangeCount:1,anchorNode:null,focusNode:null,removeAllRanges(){removed++}}),
    defaultView:{setInterval(fn,ms){assert.equal(ms,120);interval=fn;return 9},clearInterval(id){assert.equal(id,9);stopped=true}}};
  const cleanup=installActionSelectionGuard(doc);
  interval();assert.equal(removed,1);
  doc.hidden=true;interval();assert.equal(removed,1);
  cleanup();assert.ok(stopped);
});
