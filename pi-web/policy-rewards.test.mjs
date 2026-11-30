import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=name=>readFileSync(new URL(name,import.meta.url),'utf8');
test('both languages use Pi and distinguish earned incentives from a confirmed wallet transfer in both policy surfaces',()=>{
  const policies=JSON.parse(source('policy-content.json'));
  for(const page of ['privacy','terms']){
    const html=source(page+'.html'),text=JSON.stringify(policies[page]);
    for(const value of [html,text])assert.doesNotMatch(value,/\bUSD\b|dollars?|دولار|\$\d/i);
    for(const lang of ['en','ar']){
      const paragraphs=policies[page][lang];
      const incentive=paragraphs.find(p=>lang==='ar'?p.includes('التحفيزية')||p.includes('تحفيزية'):p.includes('incentive'));
      assert.ok(incentive);assert.ok(html.includes(incentive));
      if(page==='terms'){
        assert.match(incentive,lang==='ar'?/٥ Pi.*١٠٬٠٠٠/:/5 Pi.*10,000/);
        assert.match(incentive,lang==='ar'?/تأكيده على شبكة Pi/:/confirmed on the Pi network/);
      }
    }
  }
});
