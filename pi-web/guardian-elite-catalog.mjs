// Clipi Pi arcade catalog. Fictional arcade craft; no real-world aircraft specifications.
// Sale prices are integer micro-Pi; this catalog never grants ownership.
const families=[
 ['aurora','Aurora','أورورا','#71f6e1','#a7f8ff',43,18,0],
 ['comet','Comet','المذنب','#ff9273','#ffdf98',28,26,1],
 ['eclipse','Eclipse','الكسوف','#a18bff','#cfbcff',52,12,2],
 ['tide','Tide','المدّ','#66a6ff','#c1dfff',48,30,3],
 ['zephyr','Zephyr','النسيم','#bcfb9b','#dfffcc',56,17,4],
 ['nova','Nova','نوفا','#fdd365','#fff0b9',34,22,5],
 ['onyx','Onyx','العقيق','#b2bcd4','#f7eaff',38,27,6],
 ['halo','Halo','الهالة','#ee82dc','#ffe1f6',54,24,7],
 ['solstice','Solstice','الانقلاب','#ffac4e','#fff1ce',31,19,8],
 ['mist','Mist','الضباب','#94c5cf','#eafaff',60,30,9],
 ['zenith','Zenith','الذروة','#83b6ff','#f0fbff',40,12,10],
 ['prism','Prism','المنشور','#ec8c79','#d8b6ff',45,26,11]
];
const tiers=[
 ['Scout','الكشّاف'],['Dash','البرق'],['Drift','الانسياب'],['Bloom','الازدهار'],
 ['Pulse','النبض'],['Crown','التاج'],['Glide','التحليق'],['Arc','القوس'],
 ['Spectra','الأطياف'],['Apex','القمة']
];
const roles=[
 ['Agile','رشاقة'],['Shielded','درع'],['Reserve','احتياط'],['Recovery','استعادة'],['Balanced','متوازنة'],['Glider','انسيابية']
];
export const PLANE_PRICE_UNIT=1_000_000;
export const hubPlanes=Object.freeze(families.flatMap(([id,en,ar,color,core,span,nose,shape],fi)=>tiers.map(([te,ta],ti)=>{
 const pricePi=1+Math.floor((ti*12+fi)*19/119);
 const role=(fi+ti*5)%roles.length;
 const agility=32+((fi*17+ti*11)%58),shield=33+((fi*11+ti*19)%57),recovery=31+((fi*23+ti*7)%59),endurance=34+((fi*7+ti*13)%56);
 const hull={span:span+ti*0.8,nose:nose+Math.floor(ti/2)*2,shape,variant:ti,accent:color,core};
 return Object.freeze({id:'hub-'+id+'-'+String(ti+1).padStart(2,'0'),en:en+' '+te,ar:ar+' '+ta,level:ti+1,pricePi,price:pricePi*PLANE_PRICE_UNIT,role:roles[role][0],roleAr:roles[role][1],agility,shield,recovery,endurance,hull:Object.freeze(hull)});
})));
export const byPlaneId=id=>hubPlanes.find(p=>p.id===id)??null;
export const gameModifiers=plane=>Object.freeze({
 // Values are bounded gameplay-only animation multipliers, not aircraft engineering.
 movement:0.85+plane.agility/250,
 resilience:0.82+plane.shield/220,
 recovery:0.85+plane.recovery/300,
 stamina:0.85+plane.endurance/250
});
export function planeSvg(p){
 const {span,nose,shape,variant,accent,core}=p.hull, y=12+(variant%4)*4,tail=75+variant%5*2;
 // Twelve distinct silhouettes and ten geometry variants.
 const paths=[
  `M50 4 L${50+nose/3} 35 L${50+span/2} ${y+30} L${50+span/3} 70 L59 ${tail} L50 91 L41 ${tail} L${50-span/3} 70 L${50-span/2} ${y+30} L${50-nose/3} 35Z`,
  `M50 5 Q${64+nose/4} 28 59 40 L${50+span/2} 60 L68 78 L50 92 L32 78 L${50-span/2} 60 L41 40 Q${36-nose/4} 28 50 5Z`,
  `M50 8 L65 29 L${50+span/2} 48 L${65+variant} 68 L56 81 L50 94 L44 81 L${35-variant} 68 L${50-span/2} 48 L35 29Z`,
  `M50 4 L62 30 L${50+span/2} 43 Q${50+span/2} 66 63 80 L50 92 L37 80 Q${50-span/2} 66 ${50-span/2} 43 L38 30Z`,
  `M50 5 L58 36 L${50+span/2} ${y+28} L${50+span/2} 69 L60 66 L50 91 L40 66 L${50-span/2} 69 L${50-span/2} ${y+28} L42 36Z`,
  `M50 7 L65 22 L61 43 L${50+span/2} 57 L66 66 L60 ${tail} L50 89 L40 ${tail} L34 66 L${50-span/2} 57 L39 43 L35 22Z`,
  `M50 3 L${60+variant} 27 L62 38 L${50+span/2} 54 L64 77 L54 76 L50 92 L46 76 L36 77 L${50-span/2} 54 L38 38 L${40-variant} 27Z`,
  `M50 4 Q${50+span/2} 21 ${50+span/2} 52 Q${50+span/2} ${70+variant} 58 85 L50 94 L42 85 Q${50-span/2} ${70+variant} ${50-span/2} 52 Q${50-span/2} 21 50 4Z`,
  `M50 4 L60 32 L${50+span/2} ${y+35} L70 69 L62 88 L50 81 L38 88 L30 69 L${50-span/2} ${y+35} L40 32Z`,
  `M50 5 L${50+span/2} 66 L65 60 L63 ${tail} L50 91 L37 ${tail} L35 60 L${50-span/2} 66Z`,
  `M50 3 L64 35 L${50+span/2} 35 L${50+span/2} 57 L62 68 L56 86 L50 96 L44 86 L38 68 L${50-span/2} 57 L${50-span/2} 35 L36 35Z`,
  `M50 4 L65 32 L${50+span/2} 45 L${50+span/2-variant/2} 66 L64 73 L50 93 L36 73 L${50-span/2+variant/2} 66 L${50-span/2} 45 L35 32Z`
 ];
 const id=p.id.replace(/[^a-z0-9-]/g,'');
 const rare=p.level>=8, trim=rare?'#ffcf73':p.level>=5?'#d2f4ff':accent;
 const outer=paths[shape], edge=`M50 6 L${50+nose*.30} 36 L${50+span*.50} ${45+shape%4*4} L${50+span*.31} 72 L61 78 L50 94 L39 78 L${50-span*.31} 72 L${50-span*.50} ${45+shape%4*4} L${50-nose*.30} 36Z`;
 const details=Array.from({length:4+variant%4},(_,i)=>{const y=37+i*6,x=28+(i%3)*3;return `<path d="M${x} ${y}L40 ${y+5} M${100-x} ${y}L60 ${y+5}" stroke="${i%2?trim:'#0a1426'}" stroke-opacity=".65" fill="none" stroke-width=".65"/><circle cx="${40+i%2*2}" cy="${y+3}" r=".55" fill="${core}"/><circle cx="${60-i%2*2}" cy="${y+3}" r=".55" fill="${core}"/>`}).join('');
 const accentPanels=Array.from({length:2+variant%3},(_,i)=>{const x=18+6*i,y=49+shape%5*2+i*4;return `<path d="M${x} ${y}L${x+5} ${y-2}L${x+14} ${y+12}L${x+7} ${y+13}Z M${100-x} ${y}L${95-x} ${y-2}L${86-x} ${y+12}L${93-x} ${y+13}Z" fill="url(#${id}-stripe)" stroke="#101f30" stroke-width=".5"/>`}).join('');
 const fins=shape%3===0?'M31 37 19 16 24 54 36 66Z M69 37 81 16 76 54 64 66Z':shape%3===1?'M35 53 17 67 36 74 41 63Z M65 53 83 67 64 74 59 63Z':'M40 63 27 92 42 84 46 76Z M60 63 73 92 58 84 54 76Z';
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" aria-hidden="true"><defs>
 <linearGradient id="${id}" x1="0" x2="1" y1="0" y2=".75"><stop stop-color="#e4eef7"/><stop offset=".13" stop-color="#304359"/><stop offset=".32" stop-color="${accent}"/><stop offset=".48" stop-color="#e9f0f6"/><stop offset=".52" stop-color="#70849d"/><stop offset=".78" stop-color="#1d2b3b"/><stop offset="1" stop-color="#a2aebc"/></linearGradient>
 <linearGradient id="${id}-body" x1="0" x2="1" y1="0" y2=".2"><stop stop-color="#142332"/><stop offset=".24" stop-color="#8193a8"/><stop offset=".43" stop-color="#eaf8ff"/><stop offset=".5" stop-color="#f9fcff"/><stop offset=".62" stop-color="#63788d"/><stop offset=".85" stop-color="#26384c"/><stop offset="1" stop-color="#0b1422"/></linearGradient>
 <linearGradient id="${id}-glass" x1="0" x2="1" y1="0" y2=".6"><stop stop-color="#e6faff"/><stop offset=".19" stop-color="${core}"/><stop offset=".42" stop-color="#335a76"/><stop offset=".73" stop-color="#0a2037"/><stop offset="1" stop-color="#060b18"/></linearGradient>
 <linearGradient id="${id}-stripe" x1="0" x2="1" y1="0" y2="1"><stop stop-color="${trim}"/><stop offset=".48" stop-color="${accent}"/><stop offset="1" stop-color="#172333"/></linearGradient>
 <linearGradient id="${id}-edge" x1="0" x2=".9" y1=".15" y2="1"><stop stop-color="#d4e9f6"/><stop offset=".42" stop-color="#2f4052"/><stop offset="1" stop-color="#0a111d"/></linearGradient>
 <clipPath id="${id}-clip"><path d="${outer}"/></clipPath></defs>
 <path d="${outer}" fill="#0b1524" stroke="#070d17" stroke-width="2.6" transform="translate(0 2)"/>
 <path d="${outer}" fill="url(#${id})" stroke="#dbebf5" stroke-width=".75" stroke-linejoin="round"/>
 <path d="${fins}" fill="url(#${id}-edge)" stroke="#9aafc6" stroke-width=".76" stroke-linejoin="round"/>
 <g clip-path="url(#${id}-clip)"><path d="${edge}" fill="#17283a" fill-opacity=".46" stroke="#e7f5ff" stroke-opacity=".6" stroke-width=".65"/>
 <path d="M50 6 L${50+nose*.38} 35 L${50+span*.45} 52 L${50+span*.27} 70 L57 58 L50 86 L43 58 L${50-span*.27} 70 L${50-span*.45} 52 L${50-nose*.38} 35Z" fill="url(#${id}-edge)" opacity=".75" stroke="#8195ab" stroke-width=".6"/>
 ${accentPanels}${details}
 <path d="M50 4 Q${56+variant*.25} 12 ${57+variant*.30} 34 L${61+variant*.25} 57 55 81 50 96 45 81 ${39-variant*.25} 57 ${43-variant*.30} 34 Q${44-variant*.25} 12 50 4Z" fill="url(#${id}-body)" stroke="#c9d9e6" stroke-width=".75"/>
 <path d="M50 14 Q57 18 58 34 Q56 41 50 44 Q44 41 42 34 Q43 18 50 14Z" fill="url(#${id}-glass)" stroke="#c6e7f7" stroke-width=".8"/>
 <path d="M48 18Q45 24 45 33" stroke="#e8fbff" stroke-width="1.15" opacity=".9" stroke-linecap="round" fill="none"/>
 <path d="M50 45L50 77M45 48L44 65M55 48L56 65" stroke="#21374e" stroke-width=".85" opacity=".85"/>
 <path d="M43 68L46 82 54 82 57 68 53 65 47 65Z" fill="#132537" stroke="#98b2c7" stroke-width=".8"/>
 <path d="M46 72v7M50 70v11M54 72v7" stroke="${trim}" stroke-linecap="round" stroke-width="1.2"/>
 <path d="M50 8L50 14M44 86L50 91 56 86" fill="none" stroke="${trim}" stroke-width="1.1"/>
 <path d="M33 45h6M61 45h6M29 64h7M64 64h7" stroke="${trim}" stroke-width="1.6" stroke-opacity=".85"/>
 </g><circle cx="50" cy="46" r="1.2" fill="${trim}" stroke="#f9ffff" stroke-width=".35"/></svg>`;

}

// Fictional arcade ratings only; the strongest craft face the highest enemy level.
export const attackRating=p=>Math.round(24+p.level*5+p.agility*.13+p.endurance*.07);
export function extremeRules(base,stage,plane){
 const tier=plane?.level??1, attack=plane?attackRating(plane):28;
 const pressure=Math.min(2.35,1.26+(tier-1)*.065+Math.min(stage-1,30)*.015);
 return {...base,waveDuration:Math.max(35,Math.min(90,base.waveDuration+Math.floor((tier-1)*1.8))),spawnInterval:Math.max(1.7,base.spawnInterval/pressure),enemySpeed:Math.min(320,Math.round(base.enemySpeed*pressure)),enemyHealth:Math.min(20,Math.max(2,Math.ceil(base.enemyHealth*pressure+attack/36))),bossHealth:Math.min(2700,Math.round(base.bossHealth*pressure*(1+attack/58))),bossSpeed:Math.min(235,Math.round(base.bossSpeed*pressure)),rockInterval:Math.max(1.8,base.rockInterval/pressure),rockSpeed:Math.min(220,Math.round(base.rockSpeed*pressure)),rockLimit:Math.min(7,base.rockLimit+Math.floor(tier/3)),pressure};
}
export const arcadePower=p=>1+(attackRating(p)-24)/42;
