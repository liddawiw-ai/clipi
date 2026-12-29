import {extendedPromotionLabels} from './extended-locales.mjs';
// Presentation only: these are public promotional cards, never playable media URLs.
export const isOrdinaryPlayable=item=>!!item&&!item.photoCount&&(!item.kind||item.kind==='video'||(item.kind==='viewer-zero'&&item.free===true&&!!item.sourceClip));
export const needsPlayableLead=items=>items.length>0&&items[0]?.kind!=='viewer-zero-founder'&&!items.some(isOrdinaryPlayable);
export function preferPlayableLead(items){
 if(!items.length||items[0]?.kind==='viewer-zero-founder'||isOrdinaryPlayable(items[0]))return items;
 const i=items.findIndex(isOrdinaryPlayable);
 return i>0?[items[i],...items.slice(0,i),...items.slice(i+1)]:items;
}
// Every current Clipi interface locale has an explicit destination label.
const cta={...extendedPromotionLabels,ar:'تابع القصة على DramaZivo',en:'Continue the story on DramaZivo',es:'Continúa la historia en DramaZivo',fr:'Continuez l’histoire sur DramaZivo',de:'Die Geschichte auf DramaZivo fortsetzen',pt:'Continue a história no DramaZivo',it:'Continua la storia su DramaZivo',tr:'Hikâyeye DramaZivo’da devam et',ru:'Продолжить историю в DramaZivo',uk:'Продовжити історію в DramaZivo',pl:'Kontynuuj historię w DramaZivo',nl:'Volg het verhaal verder op DramaZivo',fa:'ادامه داستان در DramaZivo',ur:'کہانی DramaZivo پر جاری رکھیں',he:'המשיכו את הסיפור ב־DramaZivo',hi:'कहानी DramaZivo पर जारी रखें',bn:'DramaZivo-তে গল্পটি চালিয়ে যান',ta:'கதையை DramaZivo-வில் தொடருங்கள்',id:'Lanjutkan cerita di DramaZivo',ms:'Teruskan cerita di DramaZivo',fil:'Ipagpatuloy ang kuwento sa DramaZivo',vi:'Tiếp tục câu chuyện trên DramaZivo',th:'ติดตามเรื่องราวต่อบน DramaZivo','zh-Hans':'在 DramaZivo 继续观看故事','zh-Hant':'在 DramaZivo 繼續觀看故事',ja:'DramaZivoで物語の続きを見る',ko:'DramaZivo에서 이야기 계속 보기',sw:'Endelea na hadithi kwenye DramaZivo',el:'Συνεχίστε την ιστορία στο DramaZivo',ro:'Continuă povestea pe DramaZivo'};
export const promotionCTA=locale=>cta[locale]||cta.en;
