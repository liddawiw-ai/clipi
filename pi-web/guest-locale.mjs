import {languages} from './languages.mjs';
const groups={
 ar:'AE BH DZ EG IQ JO KW LB LY MA MR OM PS QA SA SD SO SY TN YE',
 en:'AU GB IE NZ US JM TT BS BB BZ GY AG DM GD KN LC VC',
 es:'AR BO CL CO CR CU DO EC ES GT HN MX NI PA PE PR PY SV UY VE',
 fr:'FR BJ BF GA GN ML NE SN TG',
 de:'DE AT LI',pt:'BR PT AO MZ CV GW ST',it:'IT SM',tr:'TR',ru:'RU BY',uk:'UA',pl:'PL',nl:'NL',
 fa:'IR',ur:'PK',he:'IL',hi:'IN',bn:'BD',ta:'',id:'ID',ms:'MY BN',fil:'PH',vi:'VN',th:'TH',
 'zh-Hans':'CN','zh-Hant':'TW HK MO',ja:'JP',ko:'KR',sw:'TZ KE',el:'GR CY',ro:'RO MD',ps:'AF',ne:'NP',my:'MM',sv:'SE',fi:'FI',si:'LK'
};
const dominant=new Map(Object.entries(groups).flatMap(([lang,list])=>list.split(' ').filter(Boolean).map(country=>[country,lang])));
const multilingual={CA:['en','fr'],CH:['de','fr','it'],BE:['nl','fr','de'],SG:['en','zh-Hans','ms','ta'],IN:['hi','bn','ta','pa','ne','te','mr','gu','ml','en'],PK:['ur','ps','sd','pa','en'],AF:['ps','fa','ur','en'],NP:['ne','hi','en'],MM:['my','en'],SE:['sv','en'],FI:['fi','sv','en'],MY:['ms','en','zh-Hans','ta'],PH:['fil','en'],ZA:['en'],KE:['sw','en'],TZ:['sw','en'],LK:['si','ta','en'],MO:['zh-Hant','pt'],HK:['zh-Hant','en'],CY:['el','tr'],MA:['ar','fr'],DZ:['ar','fr'],TN:['ar','fr'],IL:['he','ar'],BY:['ru','en'],UA:['uk','ru'],NZ:['en'],AE:['ar','en'],QA:['ar','en'],SA:['ar','en'],BF:['fr'],CD:['fr','sw'],CM:['fr','en'],RW:['fr','en','sw'],BI:['fr','en','sw'],UG:['sw','en'],DJ:['ar','fr'],MG:['fr'],MU:['en','fr'],SC:['en','fr']};
export function supportedBrowserLocales(values=[]){
 const found=[];
 for(const raw of values){if(typeof raw!=='string')continue;const code=raw.toLowerCase();const primary=code.split('-')[0];
  if(primary==='pa'&&/(?:arab|pk)/.test(code)&&!/guru/.test(code))continue;
  if(primary==='sd'&&/deva/.test(code))continue;
  const normalized=primary==='zh'?(/(?:hant|tw|hk|mo)/.test(code)?'zh-Hant':'zh-Hans'):primary==='tl'?'fil':primary==='iw'?'he':primary;
  if(Object.hasOwn(languages,normalized)&&!found.includes(normalized))found.push(normalized);
 }
 return found;
}
export function chooseGuestLocale({saved,country,browser=[]}={}){
 if(Object.hasOwn(languages,saved))return saved;
 const hints=supportedBrowserLocales(browser),region=typeof country==='string'?country.toUpperCase():'';
 const choices=multilingual[region];
 if(choices)return hints.find(code=>choices.includes(code))||dominant.get(region)||choices[0];
 return dominant.get(region)||hints[0]||'en';
}
export function countryLocaleHint(request){const c=request.cf?.country;return typeof c==='string'&&/^[A-Z]{2}$/.test(c)&&c!=='XX'&&c!=='T1'?c:null;}
