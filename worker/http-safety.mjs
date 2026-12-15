export class RequestBodyTooLarge extends Error {
  constructor() {
    super('Request body too large');
  }
}

export async function boundedRequestText(request, maxBytes) {
  if (request.headers.has('Content-Length') && Number(request.headers.get('Content-Length')) > maxBytes) {
    throw new RequestBodyTooLarge();
  }
  if (!request.body) return '';
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  const parts = [];
  let size = 0;
  try {
    for (;;) {
      const {done, value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        void reader.cancel().catch(() => {});
        throw new RequestBodyTooLarge();
      }
      parts.push(decoder.decode(value, {stream: true}));
    }
    parts.push(decoder.decode());
    return parts.join('');
  } finally {
    reader.releaseLock();
  }
}

export function secureResponse(request, response) {
  const secured = new Response(response.body, response);
  const {headers} = secured;
  headers.set('X-Content-Type-Options', 'nosniff');
  if (!headers.has('Referrer-Policy')) headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (new URL(request.url).protocol === 'https:') {
    headers.set('Strict-Transport-Security', 'max-age=31536000');
  }
  if (headers.get('Content-Type')?.toLowerCase().startsWith('text/html')) {
    if (!headers.has('Permissions-Policy')) {
      headers.set('Permissions-Policy', 'usb=(), serial=(), hid=()');
    }
    if (!headers.has('Content-Security-Policy')) {
      headers.set('Content-Security-Policy', "object-src 'none'; base-uri 'self'");
    }
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    headers.set('Cache-Control', 'no-store');
  }
  return secured;
}

export async function readBoundedBytes(request,limit){
  if(Number(request.headers.get('Content-Length'))>limit)throw new RequestBodyTooLarge();
  if(!request.body)return new Uint8Array();
  const reader=request.body.getReader(), chunks=[];
  let size=0;
  try{
    for(;;){
      const {done,value}=await reader.read();
      if(done)break;
      size+=value.byteLength;
      if(size>limit){
        void reader.cancel().catch(()=>{});
        throw new RequestBodyTooLarge();
      }
      chunks.push(value);
    }
  }finally{reader.releaseLock();}
  const bytes=new Uint8Array(size);
  let offset=0;
  for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
  return bytes;
}
