import ArenaModelPreview from './ArenaModelPreview';
import React,{useEffect,useId,useRef,useState} from 'react';
import {interfaceLocale} from './interface-language.mjs';
import {ARENA_CATALOG,normalizeArenaSelection,arenaCatalogItem} from './arena-catalog.mjs';
import './arena-armory.css';

const copy={
 en:{armory:'Arena armory',subtitle:'Appearance collection',preview:'Appearance preview',standard:'Standard',signature:'Signature',selected:'Selected',select:'Use appearance',close:'Close armory',back:'Back',notice:'Appearance only. Combat equipment is collected in the round.',tabs:'Equipment categories',free:'No purchases',choose:'Choose a finish',gear:'Cosmetic collection',price:'Appearance only'},
 ar:{armory:'ترسانة الساحة',subtitle:'مجموعة المظاهر',preview:'معاينة المظهر',standard:'عادي',signature:'مميز',selected:'محدد',select:'استخدم المظهر',close:'أغلق الترسانة',back:'رجوع',notice:'مظاهر فقط. تُجمع المعدات القتالية أثناء الجولة.',tabs:'فئات المعدات',free:'لا توجد مشتريات',choose:'اختر المظهر',gear:'مجموعة المظاهر',price:'مظاهر فقط'}
};
const word=(item,rtl)=>rtl?item.ar:item.en;
const ctl={'data-clipi-control':'true',type:'button'};

// Original hand-drawn product render. Shapes are decorative fictional game
// inventory only, not functional weapon diagrams or mechanically detailed plans.
export function ArenaItemArt({category,item,large=false}){
 const uid=useId().replace(/[^a-zA-Z0-9_-]/g,'');const id=n=>uid+n;
 const ref=n=>'url(#'+id(n)+')';
 const a=item.appearance;const body=a.body??a.jacket??a.shell,trim=a.trim??a.vest,accent=a.accent??a.visor;
 const common={stroke:'#151c1d',strokeWidth:1.4,strokeLinejoin:'round'};
 const long=category==='auto'||category==='shotgun'||category==='scout';
 return <svg aria-hidden="true" viewBox="0 0 320 190" className={'aa-art'+(large?' aa-art-large':'')} xmlns="http://www.w3.org/2000/svg">
  <defs>
   <linearGradient id={id('body')} x1="0" y1="0" x2=".2" y2="1"><stop stopColor="#e1e6dc" stopOpacity=".88"/><stop offset=".22" stopColor={body}/><stop offset=".75" stopColor={body}/><stop offset="1" stopColor="#172223"/></linearGradient>
   <linearGradient id={id('trim')} x1="0" y1="0" x2=".5" y2="1"><stop stopColor={trim}/><stop offset=".55" stopColor={trim}/><stop offset="1" stopColor="#111719"/></linearGradient>
   <linearGradient id={id('accent')} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#e6dfd0"/><stop offset=".42" stopColor={accent}/><stop offset="1" stopColor={trim}/></linearGradient>
   <radialGradient id={id('light')}><stop stopColor={accent} stopOpacity=".22"/><stop offset="1" stopColor="#11181a" stopOpacity="0"/></radialGradient>
   <pattern id={id('woven')} width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 1H4M1 0V4" stroke="#fff" opacity=".08" strokeWidth=".6"/></pattern>
   <pattern id={id('rubber')} width="5" height="5" patternUnits="userSpaceOnUse"><path d="M1 1h3v3H1z" fill="#11191a" opacity=".3"/></pattern>
  </defs>
  <ellipse cx="160" cy="88" rx="151" ry="86" fill={ref('light')}/><ellipse cx="160" cy="158" rx={category==='wardrobe'?65:113} ry="9" fill="#000" opacity=".32"/>
  {category==='wardrobe'&&<g transform="translate(105 8)" {...common}>
   <path d="M35 10Q55 0 75 10L91 20 108 67 94 89 79 58 82 105 56 111 29 105 32 59 15 88 0 67 17 22Z" fill={a.jacket}/>
   <path d="M35 10L20 24 37 58 28 102 56 106 81 102 70 58 91 24 74 10 66 23H46Z" fill={ref('trim')}/>
   <path d="M35 12L45 22 40 56 27 44 19 24ZM75 12L66 23 71 56 84 44 92 24Z" fill={a.accent} opacity=".62"/>
   <path d="M0 68L13 62 26 83 16 92 8 85ZM108 68L96 62 82 83 94 92 102 85Z" fill={a.jacket}/>
   <path d="M35 49H52V70H35ZM61 49H78V70H61ZM33 77H52V94H33ZM61 77H80V94H61Z" fill={a.vest} stroke={a.accent} strokeOpacity=".5"/>
   <path d="M55 32V105M32 98H78M36 54H51M63 54H77M35 82H51M62 82H79" stroke={a.accent} strokeWidth="2" opacity=".62"/>
   <path d="M29 104H82L84 141 77 158 61 158 55 121 49 158 30 158 25 140Z" fill={a.pants}/>
   <path d="M29 104H82V113H29Z" fill={a.boots}/><path d="M48 104h13v9H48z" fill={a.accent}/>
   <path d="M29 116H43V138H28ZM68 116H82V138H68Z" fill={a.vest}/>
   <path d="M30 135l17 3-2 19-16-1ZM65 138l15-3-1 21-15 1Z" fill={a.jacket} opacity=".9"/>
   <path d="M31 151H50L49 168 36 174H17L16 167 30 162ZM61 151H80L82 162 94 167 94 174H75L62 169Z" fill={a.boots}/>
   <path d="M17 171H49M62 171H94" stroke={a.accent} strokeOpacity=".6" strokeWidth="2.4"/>
   <path d="M35 10Q55 0 75 10L91 20 108 67 94 89 79 58 82 105 56 111 29 105 32 59 15 88 0 67 17 22Z" fill={ref('woven')} stroke="none"/>
   <path d="M19 39L10 69M91 39L101 69M31 119L30 141M79 119L80 141" fill="none" stroke="#ddd7c4" strokeOpacity=".2" strokeWidth="2.3"/>
  </g>}
  {category==='helmet'&&<g transform="translate(73 20)" {...common}>
   <path d="M18 77Q17 24 60 7Q99-6 137 24Q163 46 164 83L148 107 118 120 50 123 15 108 0 94Z" fill={ref('body')}/>
   <path d="M0 89L22 80Q94 99 164 75L174 95 146 119 49 137 8 116Z" fill={ref('trim')}/>
   <path d="M25 75Q36 24 67 16Q105 7 137 38L150 56Q102 31 66 48Q41 61 25 75Z" fill={a.shell} opacity=".8"/>
   <path d="M32 78Q65 62 112 67L146 75 139 95 76 112 28 100Z" fill={a.visor}/>
   <path d="M36 82Q72 70 116 76L134 79 113 88 48 96Z" fill="#d9e4e6" opacity=".13"/>
   <path d="M29 110L31 125 54 153 80 154 99 135 143 117 157 102" fill="none" stroke={trim} strokeWidth="7" strokeLinecap="round"/>
   <path d="M47 130L71 146 87 133" fill="none" stroke="#bfc3b8" strokeOpacity=".5" strokeWidth="2"/>
   <path d="M41 31Q94 1 139 44M43 39Q57 23 71 22" stroke="#f0e7d0" strokeOpacity=".28" strokeWidth="3" fill="none"/>
   <path d="M14 83Q67 106 164 80" fill="none" stroke={accent} strokeOpacity=".56" strokeWidth="2"/>
  </g>}
  {category==='medkit'&&<g transform="translate(49 27)" {...common}>
   <path d="M74 32V19Q74 8 86 8H131Q143 8 143 19V32H131V24H86V32Z" fill={ref('trim')}/>
   <path d="M10 46L36 29 199 29 218 50 192 70 7 63Z" fill={ref('body')}/>
   <path d="M10 46L7 125 24 139 193 139 192 70Z" fill={body}/>
   <path d="M192 70L218 50 220 120 193 139Z" fill={ref('trim')}/>
   <path d="M8 72L192 86 193 103 8 90Z" fill={ref('trim')}/>
   <path d="M15 49L192 65" stroke="#e1e0d8" strokeWidth="2.3" strokeOpacity=".6"/>
   <path d="M35 61H55V96H35ZM151 70H171V105H151Z" fill={ref('trim')} stroke={trim}/>
   <rect x="79" y="83" width="48" height="42" rx="7" fill="#dcd9c7" stroke={trim}/>
   <path d="M97 89H109V99H119V110H109V120H97V110H87V99H97Z" fill={accent} stroke="none"/>
   <path d="M24 137V130H190V137M198 77L213 66V111L198 126" fill="none" stroke={trim} strokeOpacity=".8" strokeWidth="2.5"/>
  </g>}
  {category==='pistol'&&<g transform="translate(68 33) rotate(-8 90 63)" {...common}>
   <path d="M32 28L163 25 174 33 172 60 92 65 76 77 48 75 22 62 21 40Z" fill={ref('body')}/>
   <path d="M24 32L163 26 174 33 48 38Z" fill={ref('accent')} opacity=".75"/>
   <path d="M32 64L78 68 71 92 52 139 30 141 18 131 24 103Z" fill={ref('trim')}/>
   <path d="M33 84L63 82 53 132 27 131Z" fill={ref('rubber')} stroke={trim}/>
   <path d="M77 70L96 68 99 93Q87 107 65 101" fill="none" stroke={trim} strokeWidth="6"/>
   <path d="M84 77L85 88" stroke={accent} strokeWidth="3" strokeLinecap="round"/>
   <path d="M51 47H146M51 51H146" stroke={trim} strokeOpacity=".6"/>
   <path d="M141 35L150 33 151 43 142 45Z" fill={trim}/><path d="M37 31L49 30 50 38 38 39Z" fill={trim}/>
   <path d="M52 42L52 56M60 42L60 56M68 42L68 56" stroke={trim} strokeOpacity=".65"/>
   <path d="M24 126L55 128" stroke={accent} strokeOpacity=".6" strokeWidth="2"/>
  </g>}
  {long&&<g transform="translate(15 52) rotate(-8 145 48)" {...common}>
   <path d="M6 45L40 34 61 39 64 65 28 83 9 79Z" fill={ref('trim')}/>
   <path d="M12 51L32 44 52 49 47 61 20 69 12 67Z" fill={body} stroke={trim}/>
   <path d="M46 33L163 27 188 36 181 65 65 70 45 56Z" fill={ref('body')}/>
   <path d="M50 35L164 27 188 36 72 43Z" fill={ref('accent')} opacity=".6"/>
   <path d="M179 37L247 34 253 54 180 64Z" fill={category==='shotgun'?ref('body'):ref('trim')}/>
   <path d="M247 40L286 37 289 48 251 52Z" fill={ref('trim')}/>
   {category==='scout'&&<path d="M285 37L303 34 305 46 286 49Z" fill={ref('body')}/>}
   <path d="M77 63L99 63 90 99 77 116 62 112 65 98Z" fill={ref('trim')}/>
   {category==='auto'&&<path d="M110 66L137 64 135 91 145 117 117 124 104 97Z" fill={ref('trim')}/>}
   {category==='shotgun'&&<path d="M177 39L242 36 244 58 179 65Z" fill={body}/>}
   {category==='scout'&&<><path d="M99 27V16H109V27M138 26V15H148V26" stroke={trim} strokeWidth="5"/><path d="M85 9L105 6 111 10H158L175 5 186 8 186 23 172 25 157 20H111L102 25 85 23Z" fill={ref('trim')}/><path d="M91 12V20M179 11V20" stroke={accent} strokeWidth="3" opacity=".75"/></>}
   <path d="M100 67L115 66 115 88 93 93" fill="none" stroke={trim} strokeWidth="5"/>
   <path d="M87 69L86 83" stroke={accent} strokeWidth="2.5" strokeLinecap="round"/>
   <path d="M75 48L164 43M79 53L163 49" stroke={trim} strokeOpacity=".55"/>
   <path d="M181 41L241 39M181 45L240 43M180 49L241 47" stroke={accent} strokeOpacity=".36" strokeWidth="1.4"/>
   <path d="M15 76L28 79 57 65M66 107L88 110" fill="none" stroke={accent} strokeOpacity=".4" strokeWidth="2"/>
  </g>}
 </svg>;
}

export default function ArenaArmory({onClose,selected,onSelect,lang}){
 const language=lang??interfaceLocale();const rtl=language==='ar';const t=copy[rtl?'ar':'en'];
 const [categoryId,setCategoryId]=useState('wardrobe');
 const [local,setLocal]=useState(()=>normalizeArenaSelection(selected));
 const selection=normalizeArenaSelection(selected??local);
 const category=ARENA_CATALOG.find(c=>c.id===categoryId)||ARENA_CATALOG[0];
 const [previewId,setPreviewId]=useState(selection[categoryId]);
 const item=arenaCatalogItem(category.id,previewId)||arenaCatalogItem(category.id,selection[category.id])||category.items[0];
 const closeRef=useRef(null),dialogRef=useRef(null),closeAction=useRef(onClose);closeAction.current=onClose;
 useEffect(()=>{const previous=document.activeElement;closeRef.current?.focus();const key=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeAction.current?.();}
  if(e.key==='Tab'&&dialogRef.current){const controls=[...dialogRef.current.querySelectorAll('button:not(:disabled)')];if(!controls.length)return;const first=controls[0],last=controls.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}};
  window.addEventListener('keydown',key,true);return()=>{window.removeEventListener('keydown',key,true);previous?.focus?.();};},[]);
 function chooseCategory(c){setCategoryId(c.id);setPreviewId(selection[c.id]);}
 function select(){setLocal(prev=>({...prev,[category.id]:item.id}));onSelect?.(category.id,item.id);}
 return <section ref={dialogRef} className="aa-shell" role="dialog" aria-modal="true" aria-label={t.armory} dir={rtl?'rtl':'ltr'} data-testid="arena-armory">
  <header className="aa-top"><div className="aa-mark" aria-hidden="true"><svg viewBox="0 0 34 34"><path d="M17 2L30 9V25L17 32 4 25V9Z" fill="none" stroke="currentColor" strokeWidth="1.5"/><path d="M10 17l7-9 7 9-7 9Z" fill="currentColor" opacity=".9"/></svg></div>
   <div className="aa-title"><small>CLIPI ARENA / {t.subtitle}</small><h2>{t.armory}</h2></div>
   <span className="aa-no-purchases">{t.free}</span><button {...ctl} ref={closeRef} className="aa-close" aria-label={t.close} onClick={onClose} data-testid="arena-armory-close">×</button>
  </header>
  <nav className="aa-categories" aria-label={t.tabs}>{ARENA_CATALOG.map(c=><button {...ctl} key={c.id} className={'aa-cat'+(c.id===category.id?' aa-cat-current':'')} aria-pressed={c.id===category.id} data-testid={'arena-armory-cat-'+c.id} onClick={()=>chooseCategory(c)}>{word(c,rtl)}</button>)}</nav>
  <div className="aa-main">
   <div className="aa-preview">
    <span className="aa-preview-label">{t.preview}</span>
    <div className="aa-preview-stage"><ArenaModelPreview category={category.id} selection={{...selection,[category.id]:item.id}} fallback={<ArenaItemArt category={category.id} item={item} large/>}/></div>
    <div className="aa-presentation"><div><span className={'aa-rarity aa-'+item.collection}>{item.collection==='signature'?t.signature:t.standard}</span><h3>{word(item,rtl)}</h3></div>
     <button {...ctl} data-testid="arena-armory-apply" className="aa-apply" disabled={selection[category.id]===item.id} onClick={select}>{selection[category.id]===item.id?'✓ '+t.selected:t.select}</button></div>
   </div>
   <div className="aa-options"><div className="aa-options-heading"><b>{t.choose}</b><small>{category.items.length}</small></div>
    <div className="aa-item-grid">{category.items.map(i=><button {...ctl} className={'aa-item'+(i.id===item.id?' aa-item-current':'')} key={i.id} aria-pressed={i.id===item.id} onClick={()=>setPreviewId(i.id)} data-testid={'arena-armory-item-'+i.id}>
     <div className="aa-item-image"><ArenaItemArt category={category.id} item={i}/></div>
     <div className="aa-item-label"><span>{word(i,rtl)}</span><small className={'aa-rarity aa-'+i.collection}>{i.collection==='signature'?t.signature:t.standard}</small></div>
     {selection[category.id]===i.id&&<span className="aa-check" aria-label={t.selected}>✓</span>}
    </button>)}</div>
   </div>
  </div>
  <footer className="aa-foot"><span>{t.notice}</span><small>{t.price}</small></footer>
 </section>;
}
