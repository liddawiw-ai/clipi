export async function serveEntranceFilm(request,assets){
  const response=await assets.fetch(request);
  if(response.status!==200)return response;

  const headers=new Headers(response.headers);
  headers.set('Accept-Ranges','bytes');
  const fullResponse=()=>new Response(response.body,{status:200,headers});
  if(request.method!=='GET')return fullResponse();

  const range=/^bytes=(\d*)-(\d*)$/.exec(request.headers.get('Range')||'');
  if(!range||(!range[1]&&!range[2]))return fullResponse();
  const ifRange=request.headers.get('If-Range');
  if(ifRange&&ifRange!==headers.get('ETag')&&ifRange!==headers.get('Last-Modified'))return fullResponse();

  // Bundled entrance films are small. Serve byte ranges when the asset binding returns a whole file.
  const bytes=await response.arrayBuffer();
  const size=bytes.byteLength;
  const start=range[1]?Number(range[1]):Math.max(0,size-Number(range[2]));
  const end=range[1]&&range[2]?Math.min(size-1,Number(range[2])):size-1;
  if(start>=size||start>end){
    headers.set('Content-Range','bytes */'+size);
    headers.set('Content-Length','0');
    return new Response(null,{status:416,headers});
  }
  headers.set('Content-Range','bytes '+start+'-'+end+'/'+size);
  headers.set('Content-Length',String(end-start+1));
  return new Response(bytes.slice(start,end+1),{status:206,headers});
}
