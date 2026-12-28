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
