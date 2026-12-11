// Call only after Identity Toolkit has validated this token and returned its account.
export function verifiedPlayer(identity,token){
  try{
    const claims=JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));
    if(claims.firebase?.sign_in_provider!=='custom')return false;
    return identity.localId.startsWith('pi:');
  }catch{return false;}
}

// Only call after Firebase authenticated the bearer token. Mobile community routes additionally bind its project, account and sign-in method.
export function nativeCommunityIdentity(token,uid,project){
  if(uid.startsWith('pi:'))return false;
  try{
    const claims=JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));
    return claims.sub===uid&&claims.aud===project&&claims.iss==='https://securetoken.google.com/'+project&&
      ['password','phone','google.com','facebook.com','apple.com'].includes(claims.firebase?.sign_in_provider);
  }catch{return false}
}
