import test from 'node:test';
import assert from 'node:assert/strict';
import {ARENA_CATALOG,ARENA_CATEGORIES,DEFAULT_ARENA_SELECTION,arenaAppearance,arenaCatalogItem,normalizeArenaSelection} from '../arena-catalog.mjs';
test('armory provides every fictional equipment family with standard and signature appearances',()=>{
 assert.deepEqual(ARENA_CATEGORIES,['wardrobe','helmet','pistol','auto','shotgun','scout','medkit']);
 const ids=new Set();
 for(const category of ARENA_CATALOG){
   assert.ok(category.en&&category.ar);assert.ok(category.items.some(i=>i.collection==='regular'));assert.ok(category.items.some(i=>i.collection==='signature'));
   for(const item of category.items){
     assert.ok(!ids.has(item.id));ids.add(item.id);assert.ok(item.en&&item.ar);
     assert.ok(Object.values(item.appearance).every(c=>/^#[0-9a-f]{6}$/i.test(c)));
     assert.deepEqual(Object.keys(item).sort(),['appearance','ar','collection','en','id'].sort());
   }
 }
});
test('selection is local and validated per category, with safe defaults for malformed or crossed values',()=>{
 assert.deepEqual(normalizeArenaSelection(null),DEFAULT_ARENA_SELECTION);
 assert.deepEqual(normalizeArenaSelection({wardrobe:'helmet-field',helmet:'bogus',pistol:'pistol-sig',extra:'damage999'}),{...DEFAULT_ARENA_SELECTION,pistol:'pistol-sig'});
 assert.equal(arenaCatalogItem('unknown','pistol-sig'),null);
 const p=arenaAppearance({wardrobe:'desert-sand',helmet:'helmet-slate'});
 assert.equal(p.wardrobe.jacket,'#b0a28a');assert.equal(p.helmet.shell,'#64717c');
 assert.equal(p.auto.body,'#677071');
});
