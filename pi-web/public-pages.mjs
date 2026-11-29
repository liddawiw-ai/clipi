export const publicGames={
  ludo:{ar:'لودو',en:'Ludo',description:'العب لودو أونلاين مع لاعبين من كليبي وPi Browser، أو اختر عدد المقاعد وابدأ طاولة مع أصحابك.'},
  jackaroo:{ar:'جاكارو',en:'Jackaroo',description:'العب جاكارو لأربعة لاعبين. سجّل الدخول وابحث عن طاولة عالمية أو العب مع أصحابك.'},
  pool:{ar:'بلياردو',en:'Billiards',description:'العب البلياردو أونلاين ضد لاعب آخر. سجّل الدخول إلى نفس طاولات كليبي وPi Browser.'}
};
const origin='https://clipi-mainnet.liddawiw.workers.dev';
export function discoveryPage(template,kind){
  const game=publicGames[kind];
  const title=game?game.ar+' أونلاين · Clipi '+game.en:'كليبي | Clipi · ألعاب أونلاين ومقاطع';
  const description=game?.description||'اكتشف ألعاب كليبي ومقاطع الفيديو. العب لودو وجاكارو والبلياردو من متصفحك مع لاعبين حقيقيين داخل كليبي وPi Browser.';
  const path=game?'/play/'+kind:'/play';
  const nav=Object.entries(publicGames).map(([id,g])=>'<a href="/play/'+id+'">'+g.ar+' · '+g.en+'</a>').join(' ');
  return template.replace('<title>clipi · Games &amp; Clips</title>',
    '<title>'+title+'</title><meta name="description" content="'+description+'"><link rel="canonical" href="'+origin+path+'">')
    .replace('<div id="app"></div>','<div id="app"><main lang="ar" dir="rtl"><a class="brand" href="/play">clipi · كليبي</a><h1>'+title+'</h1><p>'+description+'</p><nav>'+nav+'</nav></main></div>');
}
export const sitemap='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+
  ['/play',...Object.keys(publicGames).map(kind=>'/play/'+kind)].map(path=>'<url><loc>'+origin+path+'</loc></url>').join('')+'</urlset>';
export const robots='User-agent: *\nAllow: /\nDisallow: /play-api/\nSitemap: '+origin+'/sitemap.xml\n';
