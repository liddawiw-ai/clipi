// Call only after Identity Toolkit has validated this token and returned its account.
export async function verifiedPlayer(identity,token,hasPiLink){
  if(identity.emailVerified===true||identity.phoneNumber)return true;
  try{
    const claims=JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));
    if(claims.firebase?.sign_in_provider!=='custom')return false;
    return identity.localId.startsWith('pi:')||Boolean(await hasPiLink());
  }catch{return false;}
}
