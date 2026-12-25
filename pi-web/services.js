import {uiError,ui} from './interface-language.mjs';
import firebase from 'firebase/compat/app';
import 'firebase/compat/auth';
import 'firebase/compat/firestore';
import 'firebase/compat/functions';
import 'firebase/compat/app-check';
firebase.initializeApp({appId:typeof CLIPI_WEB_APP_ID==='string'?CLIPI_WEB_APP_ID:undefined,projectId:'clipi-f67c0',authDomain:'clipi-f67c0.firebaseapp.com',apiKey:'AIzaSyAjP8dTGO_XdWrtmNRZQS4fifNalGzI2wI'});
if(typeof CLIPI_WEB_APPCHECK_KEY==='string'&&CLIPI_WEB_APPCHECK_KEY&&typeof CLIPI_WEB_APP_ID==='string'&&CLIPI_WEB_APP_ID)
  firebase.appCheck().activate(CLIPI_WEB_APPCHECK_KEY,true);
export const auth=firebase.auth, firestore=firebase.firestore, functions=firebase.functions;
export const Alert={alert(title,message='',buttons){
  if(!buttons?.length){window.alert([title,message].filter(Boolean).join('\n'));return}
  const dialog=document.createElement('dialog');
  const label=document.createElement('p');label.textContent=[title,message].filter(Boolean).join('\n');dialog.append(label);
  for(const button of buttons){const el=document.createElement('button');el.textContent=button.text;el.onclick=()=>{dialog.close();button.onPress?.()};dialog.append(el)}
  dialog.onclose=()=>dialog.remove();document.body.append(dialog);dialog.showModal();
}};
let initialized=false;
export function piSdk(){
 if(!window.Pi)throw Error(ui("افتح الرابط داخل PI Browser وسجّل دخولك إلى PI."));
 if(!initialized){window.Pi.init({version:'2.0',sandbox:false});initialized=true}
 return window.Pi;
}
async function piRequest(session,body){
 const response=await fetch('/auth/pi',{method:'POST',
   headers:{Authorization:'Bearer '+session.accessToken,...(body?{'Content-Type':'application/json'}:{})},
   ...(body?{body:JSON.stringify(body)}:{})});
 const data=await response.json();
 if(!response.ok)throw Object.assign(Error(uiError(data.error,"تعذر تأكيد حساب PI")),{code:data.code});
 return data;
}
export async function piLogin(askBirthDate){
 const script=document.getElementById('clipi-pi-sdk');
 if(!window.Pi&&script?.dataset.status==='loading')await new Promise(resolve=>{
   const finish=()=>{
     clearTimeout(timer);
     script.removeEventListener('load',finish);
     script.removeEventListener('error',finish);
     resolve();
   };
   const timer=setTimeout(finish,6000);
   script.addEventListener('load',finish);
   script.addEventListener('error',finish);
 });
 const session=await piSdk().authenticate(['username'],()=>{});
 let data;
 try{data=await piRequest(session)}
 catch(error){
   if(error.code!=='AGE_REQUIRED'||!askBirthDate)throw error;
   const birthDate=await askBirthDate();
   if(!birthDate)return;
   data=await piRequest(session,{birthDate});
 }
 // Keep the SDK-managed refresh session on this origin across app relaunches.
 // A browser that blocks persistent storage may still sign in for this visit.
 try{await auth().setPersistence(firebase.auth.Auth.Persistence.LOCAL)}
 catch(error){console.warn('Pi persistent session storage unavailable',error.code)}
 const {user}=await auth().signInWithCustomToken(data.token);
 if(data.username&&!user.displayName)await user.updateProfile({displayName:data.username});
 return {uid:user.uid,username:data.username};
}
