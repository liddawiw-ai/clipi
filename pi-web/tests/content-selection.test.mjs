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
