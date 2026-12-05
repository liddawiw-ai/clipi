const encoder=new TextEncoder();

export async function walletDeviceSecret(env) {
  if(env.CLIPI_WALLET_DEVICE_KEY)return env.CLIPI_WALLET_DEVICE_KEY;
  if(!env.PI_FIREBASE_SIGNER_KEY||!env.FIREBASE_PROJECT_ID)return null;
  // Use a separate HMAC key for wallet grants and challenges without exposing the Firebase credential.
  const key=await crypto.subtle.importKey('raw',encoder.encode(env.PI_FIREBASE_SIGNER_KEY),
    'HKDF',false,['deriveBits']);
  const material=await crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',
    salt:encoder.encode(env.FIREBASE_PROJECT_ID),info:encoder.encode('clipi-wallet-device-v1')},key,256);
  return Array.from(new Uint8Array(material),byte=>byte.toString(16).padStart(2,'0')).join('');
}
