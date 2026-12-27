// Server-owned declarative edit grammar. No untrusted file names, paths,
// commands, templates, external media URLs or raw FFmpeg filter expressions.
const finite=(n,min,max)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max;
const exact=(obj,keys)=>obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).length===keys.length&&keys.every(k=>Object.hasOwn(obj,k));
const list=(value,max)=>Array.isArray(value)&&value.length<=max;
const fonts=['sans','serif','bold'], filters=['normal','cinematic','warm','cool','mono','vivid'],effects=['none','vignette','fade'];
const stickers=['star','heart','sparkle','crown'], sounds=['whoosh','chime','impact'];
const rgb=x=>typeof x==='string'&&/^#[0-9a-f]{6}$/i.test(x);
const text=(x,max)=>typeof x==='string'&&x.length<=max&&!/[\u0000-\u0008\u000b-\u001f\u007f]/.test(x);
export const editDuration=m=>m.segments.reduce((n,x)=>n+(x.out-x.in)/x.speed,0);
export function validateEditProject(sources,m,size){
  if(!list(sources,8)||!sources.length||!sources.some(s=>s?.kind==='video')||
    sources.some(s=>!exact(s,['kind','size','duration'])||!['video','audio'].includes(s.kind)||!Number.isSafeInteger(s.size)||s.size<1||
      (s.duration!==null&&!finite(s.duration,.01,86400)))||
    !Number.isSafeInteger(size)||size!==sources.reduce((n,x)=>n+x.size,0)||
    !exact(m,['version','segments','overlays','audio','cover'])||m.version!==1||!list(m.segments,12)||!m.segments.length||
    !list(m.overlays,20)||!list(m.audio,8))return false;
  if(m.segments.some(s=>!exact(s,['source','in','out','speed','volume','filter','effect'])||!Number.isInteger(s.source)||sources[s.source]?.kind!=='video'||
    !finite(s.in,0,86400)||!finite(s.out,s.in+.05,86400)||(sources[s.source].duration!==null&&s.out>sources[s.source].duration+.1)||
    ![.5,.75,1,1.25,1.5,2].includes(s.speed)||!finite(s.volume,0,1)||!filters.includes(s.filter)||!effects.includes(s.effect)))return false;
  const duration=editDuration(m);if(!finite(duration,.05,180))return false;
  for(const o of m.overlays){
    const common=['kind','start','end','x','y','size'];
    if(o?.kind==='text'){
      if(!exact(o,[...common,'text','font','color'])||!text(o.text,160)||!o.text.trim()||!fonts.includes(o.font)||!rgb(o.color)||!finite(o.size,.025,.18))return false;
    }else if(o?.kind==='sticker'){
      if(!exact(o,[...common,'sticker'])||!stickers.includes(o.sticker)||!finite(o.size,.05,.4))return false;
    }else return false;
    if(!finite(o.start,0,duration)||!finite(o.end,o.start+.01,duration+.001)||!finite(o.x,0,1)||!finite(o.y,0,1))return false;
  }
  for(const a of m.audio){
    if(!finite(a?.at,0,duration)||!finite(a?.volume,0,1))return false;
    if(a.kind==='sfx'){
      if(!exact(a,['kind','effect','at','volume'])||!sounds.includes(a.effect))return false;
    }else if(a.kind==='source'){
      if(!exact(a,['kind','source','at','in','out','volume'])||!Number.isInteger(a.source)||sources[a.source]?.kind!=='audio'||
         !finite(a.in,0,86400)||!finite(a.out,a.in+.01,86400)||a.out-a.in>180||(sources[a.source].duration!==null&&a.out>sources[a.source].duration+.1))return false;
    }else return false;
  }
  const c=m.cover;
  return exact(c,['time','title','font','color','x','y','size'])&&finite(c.time,0,duration)&&text(c.title,100)&&fonts.includes(c.font)&&rgb(c.color)&&finite(c.x,0,1)&&finite(c.y,0,1)&&finite(c.size,.025,.18);
}
