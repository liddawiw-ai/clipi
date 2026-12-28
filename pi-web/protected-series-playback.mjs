// Browser <video> cannot attach Firebase credentials. A PiNet iframe may
// reject Strict cookies; a bounded authenticated fetch supports this owner.
// Never leak a grant/token to another origin or accept an untrusted media URL.
export function validateSeriesGrant(clip,path){
 return typeof clip==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(clip)&&
 typeof path==='string'&&path.startsWith('/shorts/series-private/'+clip+'/')&&
 /^[a-f0-9]{64}$/.test(path.slice(('/shorts/series-private/'+clip+'/').length));
}
export async function ownerSeriesBlob({endpoint,clip,path,getToken,signal,fetcher=fetch}){
 if(!validateSeriesGrant(clip,path))throw Error('Invalid playback grant');
 const url=new URL(path,endpoint);
 if(url.origin!==new URL(endpoint).origin)throw Error('Invalid media origin');
 const token=await getToken();
 if(!token||signal?.aborted)throw Error('Owner session inactive');
 const response=await fetcher(url.href,{method:'GET',headers:{Authorization:'Bearer '+token},credentials:'omit',cache:'no-store',redirect:'error',signal});
 const length=Number(response.headers.get('Content-Length'));
 // The series episodes are short. Never retain an unbounded or unverified body.
 if(response.status!==200||!/^video\/mp4(?:;|$)/i.test(response.headers.get('Content-Type')||'')||
    !Number.isSafeInteger(length)||length<=12||length>128*1024*1024){await response.body?.cancel().catch(()=>{});throw Error('Protected media unavailable')}
 const blob=await response.blob();
 if(signal?.aborted||blob.size!==length)throw Error('Incomplete protected media');
 return blob;
}
