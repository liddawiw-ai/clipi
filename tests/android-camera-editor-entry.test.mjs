import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const capture=fs.readFileSync('CaptureStudio.js','utf8');
test('advanced editor entry centered in capture header, independent of camera side rail and record dock',()=>{
 const start=capture.indexOf('<View style={s.top}'),end=capture.indexOf('<View style={s.rail}');
 const header=capture.slice(start,end),rail=capture.slice(end,capture.indexOf('<View style={s.dock}'));
 assert.match(header,/onPress=\{onAdvancedEditor\}/);
 assert.match(header,/disabled=\{unavailable\}/);
 assert.doesNotMatch(rail,/onAdvancedEditor/);
 assert.match(capture,/headerSide:\{width:80,minHeight:44/);
 assert.match(capture,/editorEntry:\{flexShrink:1,maxWidth:172,minWidth:44,minHeight:44/);
 assert.match(capture,/backgroundColor:'rgba\(16,24,39,.21\)'/);
});
