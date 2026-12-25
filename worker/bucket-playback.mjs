import {fastStartLayout, mediaSpans} from './mp4-fast-start.mjs';
import {playback, withKnownLength} from './video-storage.mjs';

// Metadata only. Every request still checks the published row and bucket object,
// including after a deletion. ETags keep versions of a key separate.
const layouts = new Map();
async function layoutFor(bucket, key, head) {
  const cacheKey = head.etag ? key + ':' + head.etag : null;
  if (cacheKey && layouts.has(cacheKey)) return layouts.get(cacheKey);
  let start = 0, window = new Uint8Array();
  const layout = await fastStartLayout(head.size, async (offset, length) => {
    if (offset < start || offset + length > start + window.length) {
      start = offset;
      const count = Math.min(head.size-offset, Math.max(length,16384));
      const object = await bucket.get(key, {range:{offset,length:count}});
      if (!object) throw Error('Missing video object');
      window = new Uint8Array(await new Response(object.body).arrayBuffer());
    }
    return window.subarray(offset-start,offset-start+length);
  });
  if (cacheKey) {
    if (layouts.size >= 8) layouts.delete(layouts.keys().next().value);
    layouts.set(cacheKey,layout);
  }
  return layout;
}

export async function bucketPlayback(request, bucket, key, head, spec) {
  const {status, headers, offset, length} = spec;
  if (request.method === 'HEAD') return new Response(null, {status,headers});
  const layout = offset+length <= 8 ? null : await layoutFor(bucket,key,head);
  if (!layout) {
    const options = status === 206 ? {range:{offset,length}} : {};
    const object = await bucket.get(key,options);
    if (!object) return null;
    return new Response(object.body,{status,headers});
  }
  const spans = mediaSpans(layout,head.size,offset,length);
  let reader = null, cancelled = false;
  const body = new ReadableStream({
    async pull(controller) {
      while (!cancelled) {
        if (reader) {
          const part = await reader.read();
          if (cancelled) return;
          if (!part.done) {controller.enqueue(part.value); return;}
          reader.releaseLock(); reader=null;
        }
        const span = spans.shift();
        if (!span) {controller.close(); return;}
        if (span.index) {
          controller.enqueue(span.index.subarray(span.offset,span.offset+span.length));
          return;
        }
        const object = await bucket.get(key,{range:{offset:span.offset,length:span.length}});
        if (!object) throw Error('Missing video object');
        reader = new Response(object.body).body.getReader();
        if (cancelled) await reader.cancel();
      }
    },
    cancel(reason) {cancelled=true;return reader?.cancel(reason);}
  });
  return new Response(withKnownLength(body,length), {status,headers});
}

// The private Pi encoder always writes H264/AAC MP4 with +faststart. Unlike
// untrusted legacy originals, a published pi-display object needs no virtual
// MP4 layout scan. R2 GET supplies total size alongside its (ranged) body.
// Preserve exact previous Range semantics, including HEAD and 416. Never
// cache media or skip the caller's current catalog visibility check.
function privateSpec(request,size) {
  const spec=playback(request,size);
  spec.headers.set('Cache-Control','private, no-store');
  return spec;
}
async function directWithHead(request,bucket,key) {
  const head=await bucket.head(key);
  if(!head)return null;
  const spec=privateSpec(request,head.size);
  if(spec instanceof Response)return spec;
  if(request.method==='HEAD')return new Response(null,{status:spec.status,headers:spec.headers});
  const options=spec.status===206?{range:{offset:spec.offset,length:spec.length}}:{};
  const object=await bucket.get(key,options);
  return object?new Response(object.body,{status:spec.status,headers:spec.headers}):null;
}
function immediateRange(value) {
  if(!value)return {};
  const m=/^bytes=(\d*)-(\d*)$/.exec(value);
  if(!m||!(m[1]||m[2]))return null;
  const start=m[1]?Number(m[1]):null,end=m[2]?Number(m[2]):null;
  if((start!==null&&!Number.isSafeInteger(start))||(end!==null&&!Number.isSafeInteger(end)))return null;
  if(start===null)return end>0?{range:{suffix:end}}:null;
  if(end===null)return {range:{offset:start}};
  const length=end-start+1;
  return Number.isSafeInteger(length)&&length>0?{range:{offset:start,length}}:null;
}
export async function progressiveBucketPlayback(request,bucket,key) {
  const options=immediateRange(request.headers.get('Range'));
  if(request.method==='HEAD'||options===null)return directWithHead(request,bucket,key);
  let object;
  try {object=await bucket.get(key,options);}
  catch(error){
    // A valid-looking but unsatisfiable R2 read raises code 10039. HEAD
    // retrieves the true size only on this uncommon error path.
    if(/\(10039\)\s*$/.test(String(error?.message)))return directWithHead(request,bucket,key);
    throw error;
  }
  if(!object)return null;
  const spec=privateSpec(request,object.size);
  if(spec instanceof Response){await object.body?.cancel?.();return spec;}
  // R2 reports the actual response range. Do not send mismatched bytes if
  // a storage adapter has interpreted a range differently.
  if(spec.status===206&&object.range&&
      (object.range.offset!==spec.offset||object.range.length!==spec.length)){
    await object.body?.cancel?.();
    return directWithHead(request,bucket,key);
  }
  return new Response(object.body,{status:spec.status,headers:spec.headers});
}
