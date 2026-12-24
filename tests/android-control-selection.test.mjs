import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const root=new URL('../',import.meta.url);
const code=file=>fs.readFileSync(new URL(file,root),'utf8');
const guarded=new Set(['Text','Pressable','TouchableOpacity','TouchableNativeFeedback','TouchableHighlight','TouchableWithoutFeedback']);
test('all Android native UI imports use the central nonselectable button scope',()=>{
  const files=[...fs.readdirSync(root).filter(f=>/\.(js|jsx)$/.test(f)),...fs.readdirSync(new URL('components/',root)).filter(f=>/\.(js|jsx)$/.test(f)).map(f=>'components/'+f)];
  let reviewed=0;
  for(const file of files){
    if(file==='ControlSurface.js')continue;
    const source=code(file);
    for(const match of source.matchAll(/import\s*\{([^{}]+)\}\s*from\s*['"]react-native['"]/g)){
      for(const item of match[1].split(','))assert.ok(!guarded.has(item.trim().split(/\s+/)[0]),'unguarded native UI import: '+file+' '+item);
    }
    if(source.includes('ControlSurface'))reviewed++;
  }
  assert.ok(reviewed>=78,'expected all native UI files to be covered');
});
test('guard suppresses only control text selection, forwards ref and all native touch props',()=>{
  const guard=code('ControlSurface.js');
  assert.match(guard,/ControlContext.Provider value=\{true\}/);
  assert.match(guard,/<Component \{\.\.\.props\} ref=\{ref\}>\{children\}/);
  assert.match(guard,/selectable=\{blocked\?false:selectable\?\?false\}/);
  assert.match(guard,/style=\{blocked\?\[style,noSelection\]:style\}/);
  assert.match(guard,/noSelection=\{userSelect:'none'\}/);
  assert.doesNotMatch(guard,/TextInput|Clipboard|contextMenuHidden|preventDefault/);
});
test('explicit standalone user and legal copy survives, while clickable preview labels cannot select',()=>{
  assert.match(code('DirectMessages.js'),/stickerCaption\(item.body,item.stickerId\)&&<Text selectable style=\{s.message\}/);
  assert.match(code('DirectMessages.js'),/Text selectable=\{false\} style=\{s.name\}/);
  assert.match(code('CopyableId.js'),/if\(!value\|\|insideControl\)return <Text selectable=\{false\}/);
  assert.match(code('CopyableId.js'),/onLongPress=\{copy\}/);
  assert.match(code('ProfilePeople.js'),/<\/TouchableOpacity>\s*<View style=\{s.identity\}>/);
  assert.match(code('ProfilePeople.js'),/Text selectable=\{!!item.name\}/);
  assert.match(code('PolicySheet.js'),/Text key=\{line\} selectable/);
  assert.match(code('App.js'),/appText\('نسخ الرسالة'\).*copyText\(m.text\)/);
  assert.match(code('ShortCommentsSheet.js'),/appText\('نسخ التعليق'\),onPress:copyBody/);
  assert.match(code('ShortCommentsSheet.js'),/appText\('إبلاغ'\),onPress:onFlag/);
});
test('camera studio embedded browser guards buttons and descendants only, leaves other content untouched',()=>{
  const studio=code('filters/app.jsx'),styles=code('filters/filter-studio.css');
  const source=studio.match(/function filterControlEvent\(event\)\{[\s\S]+?\n\}/)?.[0];
  assert.ok(source);
  const handler=new Function(source+'; return filterControlEvent;')();
  for(const inButton of [true,false]){
    let suppressed=0;
    handler({target:{closest(selector){assert.equal(selector,'button,[role="button"],[role="tab"],a');return inButton?{}:null;}},preventDefault(){suppressed++}});
    assert.equal(suppressed,inButton?1:0);
  }
  assert.match(studio,/\['contextmenu','selectstart','dragstart'\]/);
  assert.match(styles,/button,button \*,\[role="button"\],\[role="button"\] \*/);
  assert.match(styles,/-webkit-touch-callout:none/);
});
