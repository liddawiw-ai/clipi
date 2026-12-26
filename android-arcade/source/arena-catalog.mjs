// Arena-only, local cosmetic appearance catalog. No price, wallet, inventory
// entitlement or combat statistics. "Signature" is a visual collection only.
const category=(id,en,ar,items)=>Object.freeze({id,en,ar,items:Object.freeze(items)});
const item=(id,en,ar,collection,appearance)=>Object.freeze({id,en,ar,collection,appearance:Object.freeze(appearance)});
export const ARENA_CATALOG=Object.freeze([
 category('wardrobe','Wardrobe','ملابس اللاعب',[
  item('field-olive','Field olive','الزي الميداني الزيتي','regular',{jacket:'#8b9380',pants:'#555b55',vest:'#757468',boots:'#423e37',accent:'#ada487'}),
  item('desert-sand','Desert sand','الزي الصحراوي الرملي','regular',{jacket:'#b0a28a',pants:'#8b7d65',vest:'#716550',boots:'#3f392f',accent:'#e0cfaa'}),
  item('urban-slate','Urban slate','الزي الحضري الرمادي','signature',{jacket:'#5b6570',pants:'#3f4852',vest:'#303943',boots:'#252b32',accent:'#afc1cd'})
 ]),
 category('helmet','Headgear','الخوذات',[
  item('helmet-field','Field helmet','الخوذة الميدانية','regular',{shell:'#82857a',trim:'#373c3c',visor:'#30383a'}),
  item('helmet-desert','Sand helmet','الخوذة الرملية','regular',{shell:'#b5a58a',trim:'#766b58',visor:'#453d34'}),
  item('helmet-slate','Slate helmet','الخوذة الرمادية','signature',{shell:'#64717c',trim:'#303b46',visor:'#172c35'})
 ]),
 category('pistol','Pistols','مسدسات',[
  item('pistol-standard','Service finish','الطراز الميداني','regular',{body:'#72797c',trim:'#41484a',accent:'#b0b4b4'}),
  item('pistol-sig','Obsidian copper','سبج ونحاس','signature',{body:'#2e3539',trim:'#20272b',accent:'#bc8862'})
 ]),
 category('auto','Automatic','الرشاشات',[
  item('auto-standard','Graphite finish','الطراز الغرافيتي','regular',{body:'#677071',trim:'#353c3c',accent:'#a0a69b'}),
  item('auto-sig','Sand alloy','سبيكة رملية','signature',{body:'#a49a82',trim:'#4d514c',accent:'#ddbd80'})
 ]),
 category('shotgun','Shotguns','بنادق الرش',[
  item('shotgun-standard','Timber finish','الطراز الخشبي','regular',{body:'#79634c',trim:'#343b3e',accent:'#a7835a'}),
  item('shotgun-sig','Night alloy','سبيكة الليل','signature',{body:'#454e58',trim:'#262e34',accent:'#b3c6d4'})
 ]),
 category('scout','Snipers','القناصات',[
  item('scout-standard','Terrain finish','الطراز الميداني','regular',{body:'#737768',trim:'#3a4240',accent:'#a7ab96'}),
  item('scout-sig','Silver horizon','الأفق الفضي','signature',{body:'#819095',trim:'#2f3940',accent:'#d9d7c6'})
 ]),
 category('medkit','First aid','الإسعافات الأولية',[
  item('medkit-field','Field kit','حقيبة الإسعاف الميدانية','regular',{body:'#a9a9a0',trim:'#5f645e',accent:'#a9463e'}),
  item('medkit-rescue','Rescue case','حقيبة الإنقاذ','signature',{body:'#8e977f',trim:'#353c35',accent:'#e9d6b0'})
 ])
]);
export const ARENA_CATEGORIES=Object.freeze(ARENA_CATALOG.map(c=>c.id));
export const DEFAULT_ARENA_SELECTION=Object.freeze(Object.fromEntries(ARENA_CATALOG.map(c=>[c.id,c.items[0].id])));
export function arenaCatalogItem(categoryId,itemId){
 const cat=ARENA_CATALOG.find(c=>c.id===categoryId);
 return cat?.items.find(i=>i.id===itemId)||null;
}
export function normalizeArenaSelection(value){
 const obj=value&&typeof value==='object'?value:{};
 return Object.fromEntries(ARENA_CATALOG.map(c=>[c.id,arenaCatalogItem(c.id,obj[c.id])?.id||c.items[0].id]));
}
export function arenaAppearance(value){
 const valid=normalizeArenaSelection(value);
 return Object.fromEntries(ARENA_CATALOG.map(c=>[c.id,arenaCatalogItem(c.id,valid[c.id]).appearance]));
}
