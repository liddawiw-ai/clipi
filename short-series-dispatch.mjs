// Series access flags are produced only by the authenticated worker.
// Unknown or malformed series metadata fails closed rather than playing raw media.
export const seriesKind = row => {
  if(row?.kind==='viewer-zero-redirect')return 'redirect';
  if(row?.kind==='viewer-zero-founder')return row.ownerPlayback===true?'founder':'redirect';
  if(typeof row?.kind==='string'&&row.kind.startsWith('viewer-zero-'))return 'redirect';
  return 'ordinary';
};
export function dramaEpisodeUrl(row){
  const part=row?.seriesPart,episode=row?.seriesEpisode,slot=row?.seriesSlot;
  if(!Number.isInteger(part)||part<1||part>3||!Number.isInteger(episode)||episode<1||episode>20||
    !Number.isInteger(slot)||slot!==(part-1)*20+episode||slot<3)return null;
  const expected='https://dramazivo6856.pinet.com/?series=viewer-zero&episode=viewer-zero-'+part+'-'+episode;
  return row.redirectUrl===expected?expected:null;
}
export function protectedSeriesSource(endpoint,result,clip,token){
  // Only same-origin private series media grants scoped to this exact clip.
  if(!result||typeof result.playbackUrl!=='string'||typeof token!=='string'||!token||!(/^[0-9a-f-]{36}$/i.test(clip||'')))return null;
  try{
    const origin=new URL(endpoint),url=new URL(result.playbackUrl,origin);
    if(origin.protocol!=='https:'||url.origin!==origin.origin||url.username||url.password||url.hash||
      url.search||!url.pathname.startsWith('/shorts/series-private/'+clip+'/')||
      !/^[A-Za-z0-9_-]{16,256}$/.test(url.pathname.slice(('/shorts/series-private/'+clip+'/').length)))return null;
    return {uri:url.toString(),headers:{Authorization:'Bearer '+token}};
  }catch{return null;}
}

// Home opens on real content; a user who explicitly selected a redirect still sees it.
// Stable move of just one playable row, without dropping any promotion or changing cursors.
export const isPlayableLanding = row => !!row && seriesKind(row)!=='redirect' && !row.photoCount;
export function prioritizeSeriesLanding(rows, explicit=false){
  if(explicit||!rows?.length||seriesKind(rows[0])!=='redirect')return rows;
  let i=rows.findIndex(isPlayableLanding);
  if(i<0)i=rows.findIndex(row=>seriesKind(row)!=='redirect');
  return i>0?[rows[i],...rows.slice(0,i),...rows.slice(i+1)]:rows;
}
const continueCopy={
  ar:'تابع القصة على DramaZivo',en:'Continue the story on DramaZivo',
  'zh-Hans':'在 DramaZivo 继续观看故事','zh-Hant':'在 DramaZivo 繼續觀看故事',
  es:'Continúa la historia en DramaZivo',fr:'Continuez l’histoire sur DramaZivo',
  de:'Verfolge die Geschichte auf DramaZivo weiter',pt:'Continue a história no DramaZivo',
  it:'Continua la storia su DramaZivo',tr:'Hikâyeye DramaZivo’da devam et',
  ru:'Продолжить историю на DramaZivo',uk:'Продовжити історію на DramaZivo',
  pl:'Kontynuuj historię w DramaZivo',nl:'Volg het verhaal verder op DramaZivo',
  fa:'داستان را در DramaZivo دنبال کنید',ur:'DramaZivo پر کہانی جاری رکھیں',
  he:'המשך לצפות בסיפור ב-DramaZivo',hi:'DramaZivo पर कहानी जारी रखें',
  bn:'DramaZivo-তে গল্পটি দেখুন',ta:'DramaZivo இல் கதையைத் தொடருங்கள்',
  id:'Lanjutkan ceritanya di DramaZivo',ms:'Teruskan cerita di DramaZivo',
  fil:'Ipagpatuloy ang kuwento sa DramaZivo',vi:'Tiếp tục câu chuyện trên DramaZivo',
  th:'ติดตามเรื่องราวต่อบน DramaZivo',ja:'DramaZivoで物語の続きを見る',
  ko:'DramaZivo에서 이야기를 계속 시청하세요',sw:'Endelea na hadithi kwenye DramaZivo',
  el:'Συνέχισε την ιστορία στο DramaZivo',ro:'Continuă povestea pe DramaZivo'
};
export const seriesContinueLabel=locale=>continueCopy[locale]||continueCopy.en;
