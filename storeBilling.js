import {ui as appText} from './interface-language.mjs';
import {Platform} from 'react-native';
let queue=Promise.resolve();
export function storeBilling({request,uid,productId,productIds,buy,isCurrentUser}){
 const run=async()=>{
  if(!isCurrentUser(uid))throw Error(appText('أعد فتح المتجر بحسابك الحالي'));
  const store=Platform.OS==='android'?'PLAY_STORE':'APP_STORE';
  const account=await request('/account-number',{op:'externalStoreAccount',store});
  const embedded=Platform.OS==='android'?process.env.EXPO_PUBLIC_RC_GOOGLE_KEY:process.env.EXPO_PUBLIC_RC_APPLE_KEY;
  const apiKey=account.publicKey||embedded, id=account.id;
  if(!apiKey||!id)throw Error(appText('لم يُفعّل الشراء من المتجر لهذا الإصدار بعد.'));
  if(!isCurrentUser(uid))throw Error(appText('أعد فتح المتجر بحسابك الحالي'));
  const {default:Purchases,PRODUCT_CATEGORY}=require('react-native-purchases');
  if(!await Purchases.isConfigured())Purchases.configure({apiKey,appUserID:id});
  else if(await Purchases.getAppUserID()!==id)await Purchases.logIn(id);
  const products=await Purchases.getProducts(productIds??[productId],PRODUCT_CATEGORY.NON_SUBSCRIPTION);
  if(!isCurrentUser(uid))throw Error(appText('أعد فتح المتجر بحسابك الحالي'));
  if(productIds)return Object.fromEntries(products.map(product=>[product.identifier,product.priceString]));
  const product=products.find(item=>item.identifier===productId);
  if(!product){
    const error=Error(appText('الباقة غير متاحة لهذا الحساب في المتجر.'));
    if(Platform.OS==='android'){
      const storefront=await Purchases.getStorefront().catch(()=>null);
      if(!isCurrentUser(uid))throw Error(appText('أعد فتح المتجر بحسابك الحالي'));
      const country=storefront?.countryCode;
      error.playStoreDetails=productId+' · '+(/^[A-Z]{2}$/.test(country)?country:'—');
    }
    throw error;
  }
  if(buy)await Purchases.purchaseStoreProduct(product);
  return product.priceString;
 };
 const result=queue.then(run,run);queue=result.catch(()=>{});return result;
}
