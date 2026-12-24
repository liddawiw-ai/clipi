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
  assert.match(html,/user-select:text;-webkit-user-select:text;-webkit-touch-callout:default/);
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

import {ACTION_SELECTOR,EDITABLE_SELECTOR,actionControlFor,installActionSelectionGuard} from '../control-selection.mjs';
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
test('action guard blocks only selection, contextmenu and native drags from actual actions',()=>{
  const listeners=new Map(),action={};const outsideAction={};
  const root={classList:{contains:value=>value==='clipi-web-app'},contains:node=>node===action,
    addEventListener(type,listener,capture){assert.equal(capture,true);listeners.set(type,listener);},
    removeEventListener(type,listener,capture){assert.equal(listener,listeners.get(type));assert.equal(capture,true);listeners.delete(type);}};
  const element=(found,editor=false)=>({closest(selector){if(selector===EDITABLE_SELECTOR)return editor?{}:null;if(selector===ACTION_SELECTOR)return found;return null;}});
  assert.equal(actionControlFor({nodeType:3,parentElement:element(action)}),action);
  assert.equal(actionControlFor(element(action,true)),null);
  const cleanup=installActionSelectionGuard({body:root});
  assert.deepEqual([...listeners.keys()],['selectstart','contextmenu','dragstart']);
  for(const handler of listeners.values()){
    let prevented=0;const event={preventDefault(){prevented++}};
    handler({...event,target:element(action)});assert.equal(prevented,1);
    for(const target of [element(null),element(outsideAction),element(action,true)])handler({...event,target});
    assert.equal(prevented,1);
  }
  cleanup();assert.equal(listeners.size,0);
  assert.doesNotThrow(()=>installActionSelectionGuard({body:{classList:{contains:()=>false}}})());
});
