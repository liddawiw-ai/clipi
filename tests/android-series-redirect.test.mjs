import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {seriesKind,dramaEpisodeUrl,protectedSeriesSource} from '../short-series-dispatch.mjs';
const clip='1d3282d2-e8eb-417a-bb1c-6588fdb5b28a',endpoint='https://clipi-mainnet.liddawiw.workers.dev',link='https://dramazivo6856.pinet.com/?series=viewer-zero&episode=viewer-zero-1-4';
const locked={id:clip,kind:'viewer-zero-redirect',seriesSlot:4,seriesPart:1,seriesEpisode:4,redirectUrl:link,views:12};
test('only worker founder row and explicit ownerPlayback permits grant; ordinary admins cannot override',()=>{
 assert.equal(seriesKind({id:clip,owner:'admin',canDelete:true}),'ordinary');
 assert.equal(seriesKind({...locked,ownerPlayback:true}),'redirect');
 assert.equal(seriesKind({...locked,kind:'viewer-zero-founder'}),'redirect');
 assert.equal(seriesKind({...locked,kind:'viewer-zero-founder',ownerPlayback:true}),'founder');
 assert.equal(seriesKind({...locked,kind:'viewer-zero-future'}),'redirect');
});
test('redirect is exact official episode and rejects alternate origins, malformed slot, query and free episode',()=>{
 assert.equal(dramaEpisodeUrl(locked),link);
 for(const row of [{...locked,redirectUrl:'https://evil.example/?series=viewer-zero&episode=viewer-zero-1-4'},{...locked,seriesSlot:3},{...locked,redirectUrl:link+'&other=1'},{seriesSlot:2,seriesPart:1,seriesEpisode:2,redirectUrl:link.replace(/-4$/,'-2')}])assert.equal(dramaEpisodeUrl(row),null);
});
test('private founder media uses exact clip, server grant, HTTPS and bearer only',()=>{
 const path='/shorts/series-private/'+clip+'/0123456789abcdef0123456789abcdef';
 assert.deepEqual(protectedSeriesSource(endpoint,{playbackUrl:path},clip,'jwt'),{uri:endpoint+path,headers:{Authorization:'Bearer jwt'}});
 for(const url of ['/shorts/media/'+clip,'https://evil.example'+path,path+'?raw=true',path.replace(clip,'00000000-0000-0000-0000-000000000000')])assert.equal(protectedSeriesSource(endpoint,{playbackUrl:url},clip,'jwt'),null);
 assert.equal(protectedSeriesSource(endpoint,{playbackUrl:path},clip,''),null);
});
test('feed is split before native player, protected grant is never used by share/download; profile omits raw thumbnail',()=>{
 const home=readFileSync(new URL('../ShortVideoHome.js',import.meta.url),'utf8');
 const tile=readFileSync(new URL('../ProfileShorts.js',import.meta.url),'utf8');
 const media=readFileSync(new URL('../ShortMedia.js',import.meta.url),'utf8');
 const card=home.slice(home.indexOf('function SeriesRedirectCard'),home.indexOf('function SeriesFounderCard'));
 assert.match(card,/series-watch-external/);assert.match(card,/Linking.openURL\(url\)/);assert.doesNotMatch(card,/useWatchVisit|<Player|shortVideoUrl|shortStreamUrl/);
 assert.match(home,/if\(kind==='redirect'\)return <SeriesRedirectCard/);
 assert.match(home,/if\(kind==='founder'\)return <SeriesFounderCard/);
 assert.match(home,/seriesPlayback\|\|shortVideoUrl/);
 assert.match(home,/seriesPlayback\?\(dramaEpisodeUrl\(item\)/);
 assert.match(home,/!seriesPlayback&&downloadAllowed/);
 assert.match(tile,/if\(series\)return;\s*if\(clip.photoCount\)/);
 assert.match(media,/typeof props.source==='string'\?props.source:props.source\?\.uri/);
 assert.match(card,/knownViews\(item.views\)/);
});
